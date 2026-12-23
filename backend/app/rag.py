# rag.py
# This file deals with "Hybrid legal retrieval (dense embeddings + TF-IDF + IPC↔BNS concordance + section/title boosts), lexical out-of-scope guarding, and grounded answer orchestration"

import csv
import json
import os
import re
import urllib.request
from pathlib import Path
from typing import Any, Callable, cast

import chromadb
from dotenv import load_dotenv
from sklearn.feature_extraction.text import TfidfVectorizer

from . import llm as _llm
from .grounding import (
    FOLLOW_UP_PROMPTS,
    OFFICIAL_FILING_DIRECTORY,
    PROMPT,
    act_family as _act_family,  # noqa: F401
    audit_grounding,
    detect_follow_up_mode as _detect_follow_up_mode,
    find_anchor_question as _find_anchor_question,
    is_generic_follow_up as _is_generic_follow_up,  # noqa: F401
)
from .languages import (
    LANGS,
    NOT_FOUND,
    USE_TRANSLATE,  # noqa: F401
    detect_script,
    to_english as _to_english_base,
)
from .safety import scrub

generate: Callable[[str], str] = cast(
    Callable[[str], str], cast(Any, _llm).generate)

load_dotenv()

_BASE_DIR = Path(__file__).resolve().parent.parent
_DATA_DIR = _BASE_DIR / "data"

EMBED = os.getenv("EMBED_MODEL", "intfloat/multilingual-e5-base")
CHROMA_PATH = os.getenv("CHROMA_PATH", str(_DATA_DIR / "chroma"))
col = chromadb.PersistentClient(path=CHROMA_PATH).get_collection("laws")
MAX_DIST = float(os.getenv("MAX_DIST", "0.21"))
MIN_LEX_SIM = float(os.getenv("MIN_LEX_SIM", "0.145"))

_local_model: Any = None
_local_failed: bool = False
_hf_disabled: bool = False


def to_english(text: str) -> str:
    """Translate non-ASCII legal queries to English using the active LLM generator."""
    return _to_english_base(text, generate_fn=generate)


def _get_local_model() -> Any:
    """Lazily load the local SentenceTransformer model when memory permits and no prior load failed."""
    global _local_model, _local_failed
    if os.getenv("RENDER") or os.getenv("LOW_MEM") or _local_failed:
        return None
    if _local_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            _local_model = SentenceTransformer(EMBED)
        except Exception as e:
            _local_failed = True
            print(f"[RAG] Could not load local model: {e}")
            return None
    return _local_model


def _get_query_embedding(query_text: str) -> list[float] | None:
    """Generate a normalized query embedding, preferring hosted HF inference with circuit breakers."""
    global _hf_disabled
    hf_token = os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_API_KEY")
    if hf_token and not _hf_disabled:
        endpoints = [
            f"https://router.huggingface.co/hf-inference/models/{EMBED}",
            f"https://api-inference.huggingface.co/models/{EMBED}",
        ]
        for url in endpoints:
            try:
                payload = json.dumps({
                    "inputs": ["query: " + query_text],
                    "options": {"wait_for_model": True},
                }).encode("utf-8")
                req = urllib.request.Request(
                    url,
                    data=payload,
                    headers={
                        "Authorization": f"Bearer {hf_token.strip()}",
                        "Content-Type": "application/json",
                        "User-Agent": "NyayaSahayak-App",
                    },
                )
                with urllib.request.urlopen(req, timeout=12) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    vec = data[0] if isinstance(data[0], list) else data
                    norm = sum(x * x for x in vec) ** 0.5 or 1.0
                    return [x / norm for x in vec]
            except Exception as e:
                print(f"[RAG] HF Inference endpoint ({url}) failed: {e}")
                if "402" in str(e) or "401" in str(e) or "403" in str(e):
                    _hf_disabled = True
                    print("[RAG] Disabling HF Inference endpoint for this session; using fallback.")
                    break

    local = _get_local_model()
    if local is not None:
        try:
            return local.encode(["query: " + query_text], normalize_embeddings=True).tolist()[0]
        except Exception as e:
            print(f"[RAG] Local model encode failed: {e}")
            return None
    return None


def __getattr__(name: str) -> Any:
    """Expose lazy `rag.model` attribute access for backwards compatibility."""
    if name == "model":
        return _get_local_model()
    raise AttributeError(f"module '{__name__}' has no attribute '{name}'")


# Switches used for ablation experiments ("0" disables a signal)
USE_KEYWORD = os.getenv("USE_KEYWORD", "1") == "1"
USE_SECTION = os.getenv("USE_SECTION", "1") == "1"
USE_TITLE = os.getenv("USE_TITLE", "1") == "1"
USE_MAPPING = os.getenv("USE_MAPPING", "1") == "1"

BNS_ACT = "Bharatiya Nyaya Sanhita, 2023"

Chunk = dict[str, Any]

with open(_DATA_DIR / "processed" / "chunks.jsonl", encoding="utf-8") as _cf:
    CHUNKS: list[Chunk] = [json.loads(line) for line in _cf if line.strip()]

INDEX: dict[tuple[str, str], list[int]] = {}
for i, c in enumerate(CHUNKS):
    INDEX.setdefault((c["act"], c["section"]), []).append(i)

TFIDF = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True)
MATRIX: Any = cast(Any, TFIDF).fit_transform(
    [c["act"] + " " + c["unit"] + " " + c["section"] + " " + c["title"] + " " + c["text"]
     for c in CHUNKS]
)

SEC_RE = re.compile(
    r"(section|sec\.?|धारा|ਧਾਰਾ|article|अनुच्छेद|ਅਨੁਛੇਦ)\s*(\d{1,3}[A-Za-z]?)",
    re.I,
)
ARTICLE_WORDS = {"article", "अनुच्छेद", "ਅਨੁਛੇਦ"}

ACT_HINTS = [
    ("Constitution of India", r"\barticle\b|constitution|fundamental right|संविधान|अनुच्छेद|ਸੰਵਿਧਾਨ|ਅਨੁਛੇਦ"),
    ("IPC to BNS", r"\bipc\b|indian penal code|आईपीसी"),
    ("Bharatiya Nagarik", r"\bbnss\b|nagarik suraksha|बीएनएसएस"),
    ("Bharatiya Sakshya", r"\bbsa\b|sakshya|बीएसए|admissib.*electronic|electronic record.*(admissib|evidence)"),
    ("Information Technology", r"\bit act\b|information technology|cyber|hacking"),
    ("Consumer Protection", r"consumer protection|उपभोक्ता संरक्षण|e-commerce|consumer commission|deficiency in service"),
    ("Negotiable Instruments", r"cheque|check bounce|dishonour|138 ni|negotiable instruments|चेक बाउंस|ਚੈੱਕ ਬਾਊਂਸ"),
    ("Protection of Women from Domestic", r"domestic violence|pwdva|dv act|घरेलू हिंसा|ਘਰੇਲੂ ਹਿੰਸਾ|protection officer|shared household"),
    ("Right to Information", r"\brti\b|right to information|public information officer|pio|सूचना का अधिकार|ਸੂਚਨਾ ਦਾ ਅਧਿਕਾਰ"),
    ("Indian Contract", r"\bcontract\b|agreement|breach of contract|security deposit|indemnity|guarantee|अनुबंध|ਇਕਰਾਰਨਾਮਾ"),
    ("Code of Civil Procedure", r"\bcpc\b|civil procedure|injunction|stay order|written statement|summons in civil|दीवानी"),
    ("Motor Vehicles", r"motor vehicle|\bmv act\b|traffic challan|driving licence|traffic fine|hit and run|mact|चालान"),
    ("Legal Services Authorities", r"legal aid|nalsa|dlsa|lok adalat|free lawyer|sec 12|विधिक सेवा"),
    ("Sexual Harassment of Women", r"\bposh\b|sexual harassment at workplace|internal complaints committee|\bicc\b|कार्यस्थल"),
    ("Protection of Children from Sexual", r"\bpocso\b|child sexual|पॉक्सो|ਪੋਕਸੋ"),
    ("Hindu Marriage", r"hindu marriage|divorce|restitution of conjugal rights|nullity of marriage|हिन्दू विवाह"),
    ("Transfer of Property", r"transfer of property|lease agreement|mortgage|sale deed|gift deed|संपत्ति हस्तांतरण"),
    ("Supreme Court Landmark Precedent", r"arnesh kumar|lalita kumari|satender kumar antil|dk basu|d\.k\. basu|puttaswamy|selvi|rajnesh v neha|dashrath rupsingh|precedent|supreme court ruling"),
    ("Bharatiya Nyaya", r"\bbns\b|nyaya sanhita|बीएनएस|ਬੀਐਨਐਸ"),
]


def act_hint(texts: list[str]) -> str:
    """Identify which statute prefix a query targets so section-number boosts stay scoped accurately."""
    for prefix, pat in ACT_HINTS:
        if any(re.search(pat, t, re.I) for t in texts):
            return prefix
    return "Bharatiya Nyaya"


STOP = set("""a an the of for in on to by with without and or is are be do
does did what which who how when where why can i my me we you your it its
this that under any about tell explain say says define meaning
punishment punishable penalty penalties charge charges law laws act
section sections article articles india indian constitution
bns bnss bsa ipc code""".split())


def _stem(w: str) -> str:
    """Apply lightweight plural stripping so singular/plural legal terms match section titles."""
    if len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
        return w[:-1]
    return w


def tokens(text: str) -> set[str]:
    """Tokenize text into normalized lowercase content stems for title matching."""
    out: set[str] = set()
    for w in re.findall(r"[a-z]+", text.lower()):
        if w not in STOP and len(w) > 1:
            out.add(_stem(w))
    return out


TITLE_TOKS = [tokens(c["title"]) for c in CHUNKS]


def title_scores(q_en: str) -> dict[int, float]:
    """Score chunks based on lexical overlap between the query and statutory section headings."""
    content = tokens(q_en)
    out: dict[int, float] = {}
    if not content:
        return out
    for idx, tt in enumerate(TITLE_TOKS):
        if not tt:
            continue
        ov = len(content & tt)
        if ov == 0:
            continue
        if tt == content:
            out[idx] = 0.08
        elif tt <= content:
            out[idx] = 0.04
        else:
            frac = ov / len(content)
            if frac >= 0.5:
                out[idx] = 0.03 * frac if ov >= 2 else 0.015
    return out


# ---------- Bidirectional IPC <-> BNS Concordance Resolver ----------
_CONCORDANCE_MAP_FILE = _DATA_DIR / "raw" / "ipc_bns_map.csv"
IPC_TO_BNS: dict[str, dict[str, str]] = {}
BNS_TO_IPC: dict[str, dict[str, str]] = {}

if _CONCORDANCE_MAP_FILE.exists():
    try:
        with open(_CONCORDANCE_MAP_FILE, encoding="utf-8") as f:
            for r in csv.DictReader(f):
                ipc_sec = (r.get("IPC_Section") or "").strip()
                bns_sec = (r.get("BNS_Section") or "").strip()
                if ipc_sec:
                    clean_ipc = re.sub(r"[^\w]", "", ipc_sec).upper()
                    IPC_TO_BNS[clean_ipc] = r
                if bns_sec:
                    base_bns = re.sub(r"\(.*?\)", "", bns_sec).strip().upper()
                    clean_bns = re.sub(r"[^\w]", "", bns_sec).upper()
                    BNS_TO_IPC[clean_bns] = r
                    if base_bns and base_bns not in BNS_TO_IPC:
                        BNS_TO_IPC[base_bns] = r
    except Exception as ex:
        print(f"[RAG] Warning: Could not load concordance map: {ex}")


def resolve_concordance_expansions(q: str) -> tuple[list[str], list[str]]:
    """Detect IPC or BNS section mentions and expand retrieval to their cross-statute equivalents."""
    expanded_texts: list[str] = []
    extra_boost_sections: list[str] = []

    ipc_nums = re.findall(
        r"(?:ipc|indian penal code|आईपीसी)\s*(?:section|sec\.?|धारा|ਧਾਰਾ)?\s*(\d{1,3}[A-Za-z]?)", q, re.I
    )
    ipc_nums += re.findall(
        r"(\d{1,3}[A-Za-z]?)\s*(?:section|sec\.?|धारा|ਧਾਰਾ)?\s*(?:ipc|indian penal code|आईपीसी)", q, re.I
    )
    for n in set(ipc_nums):
        clean = n.upper()
        if clean in IPC_TO_BNS:
            row = IPC_TO_BNS[clean]
            bns_sec = row.get("BNS_Section", "").strip()
            bns_title = row.get("BNS_Title", "").strip()
            if bns_sec:
                expanded_texts.append(f"Bharatiya Nyaya Sanhita Section {bns_sec} {bns_title}")
                base_bns = re.sub(r"\(.*?\)", "", bns_sec).strip()
                extra_boost_sections.append(base_bns)
                extra_boost_sections.append(bns_sec)

    bns_nums = re.findall(
        r"(?:bns|nyaya sanhita|बीएनएस|ਬੀਐਨਐਸ)\s*(?:section|sec\.?|धारा|ਧਾਰਾ)?\s*(\d{1,3}[A-Za-z]?)", q, re.I
    )
    bns_nums += re.findall(
        r"(\d{1,3}[A-Za-z]?)\s*(?:section|sec\.?|धारा|ਧਾਰਾ)?\s*(?:bns|nyaya sanhita|बीएनएस|ਬੀਐਨਐਸ)", q, re.I
    )
    for n in set(bns_nums):
        clean = n.upper()
        if clean in BNS_TO_IPC:
            row = BNS_TO_IPC[clean]
            ipc_sec = row.get("IPC_Section", "").strip()
            ipc_title = row.get("IPC_Title", "").strip()
            if ipc_sec:
                expanded_texts.append(f"Indian Penal Code IPC Section {ipc_sec} {ipc_title}")
                extra_boost_sections.append(ipc_sec)

    return expanded_texts, extra_boost_sections


def expand_mapping(c: Chunk) -> list[int]:
    """Return chunk indices of the BNS sections referenced inside an IPC-to-BNS mapping entry."""
    m = re.search(r"\(BNS\) Section (.+?)\.?$", c["text"])
    if not m:
        return []
    rest = re.sub(r"\([^)]*\)", "", m.group(1))
    out: list[int] = []
    for num in re.findall(r"\b\d{1,3}[A-Z]{0,2}\b", rest)[:2]:
        out += INDEX.get((BNS_ACT, num), [])[:1]
    return out


_LEGAL_SYNONYMS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(loot|looting|snatch|snatching|mugged|mugging)\b", re.I), "robbery"),
    (re.compile(r"\b(fraud|scam|scammed|swindle|con|cheated)\b", re.I), "cheating"),
    (re.compile(r"\b(fir|first information report|zero fir|police report)\b", re.I),
     "information in cognizable cases BNSS Section 173"),
    (re.compile(r"\b(electronic|digital|whatsapp|chat|email|cctv|audio|video)\b.*\badmissib|\badmissib.*\b(electronic|digital|whatsapp|chat|email|cctv|audio|video)\b", re.I),
     "admissibility of electronic records BSA Section 63"),
    (re.compile(r"\b(fake news|defame|defamed|slander|libel)\b", re.I), "defamation"),
    (re.compile(r"\b(blackmail|threaten|threatened|intimidate)\b", re.I), "criminal intimidation extortion"),
]


def _expand_legal_synonyms(q_en: str) -> str:
    """Append canonical statutory terms for common everyday legal synonyms."""
    extras: list[str] = []
    for pat, repl in _LEGAL_SYNONYMS:
        if pat.search(q_en):
            extras.append(repl)
    return f"{q_en} {' '.join(extras)}".strip() if extras else q_en


def retrieve(question: str, k: int = 8) -> list[Chunk]:
    """Run hybrid RRF retrieval combining dense embeddings, TF-IDF, concordance, section, and title boosts."""
    n = 20
    q_en_raw = to_english(question)
    q_en = _expand_legal_synonyms(q_en_raw)
    queries: list[str] = [question] if q_en == question else [question, q_en]
    scores: dict[int, float] = {}
    dense_dist: dict[int, float] = {}

    concordance_texts, extra_sections = resolve_concordance_expansions(question)
    for ext in concordance_texts:
        if ext not in queries:
            queries.append(ext)

    for qq in queries:
        try:
            q_emb = _get_query_embedding(qq)
            if q_emb is not None:
                r: Any = col.query(query_embeddings=[q_emb], n_results=n)
                for rank, (cid, d) in enumerate(zip(r["ids"][0], r["distances"][0])):
                    idx = int(cid[1:])
                    scores[idx] = scores.get(idx, 0) + 1 / (60 + rank)
                    dense_dist[idx] = min(d, dense_dist.get(idx, 9.0))
        except Exception as ex:
            print(f"[RAG] Dense query skipped: {ex}")

    if USE_KEYWORD:
        vectorizer: Any = TFIDF
        matrix: Any = MATRIX
        for q_lex in queries:
            query_matrix: Any = vectorizer.transform([q_lex])
            score_matrix: Any = matrix @ query_matrix.T
            sims: list[float] = cast(list[float], score_matrix.toarray().ravel().tolist())
            ranked_indices = sorted(range(len(sims)), key=lambda idx: sims[idx], reverse=True)[:n]
            for rank, idx in enumerate(ranked_indices):
                if sims[idx] > 0:
                    scores[idx] = scores.get(idx, 0) + 1 / (60 + rank)

    if USE_SECTION:
        prefix = act_hint(queries)
        target_sections = {s.upper() for s in extra_sections}
        for text in queries:
            for _word, num in SEC_RE.findall(text):
                target_sections.add(num.upper())

        for idx, c in enumerate(CHUNKS):
            c_sec = c["section"].upper()
            base_sec = re.sub(r"\(.*?\)", "", c_sec).strip()
            if c_sec in target_sections or base_sec in target_sections:
                if prefix in ("Bharatiya Nyaya", "IPC to BNS"):
                    ok = (c["act"].startswith(prefix) or c["act"] == "IPC to BNS Mapping" or c["act"] == BNS_ACT)
                else:
                    ok = c["act"].startswith(prefix)
                if ok:
                    scores[idx] = scores.get(idx, 0) + 1.2

    if USE_TITLE:
        for idx, s in title_scores(q_en).items():
            scores[idx] = scores.get(idx, 0) + s

    pool: list[int] = sorted(scores, key=lambda idx: scores[idx], reverse=True)[:k + 16]
    final: list[int] = []
    seen_sections: set[tuple[str, str]] = set()

    def push(i: int, allow_dup: bool = False) -> None:
        """Append chunk index `i` while deduplicating identical (act, section) pairs unless allowed."""
        if i in final:
            return
        sec_key = (CHUNKS[i]["act"], re.sub(r"\s+", " ", CHUNKS[i]["section"]).strip().upper())
        if not allow_dup and sec_key in seen_sections:
            return
        seen_sections.add(sec_key)
        final.append(i)

    for i in pool:
        if USE_MAPPING and CHUNKS[i]["act"] == "IPC to BNS Mapping":
            for j in expand_mapping(CHUNKS[i]):
                push(j)
        push(i)
        if len(final) >= k:
            break

    if len(final) < k:
        for i in pool:
            push(i, allow_dup=True)
            if len(final) >= k:
                break

    return [
        dict(CHUNKS[i], distance=dense_dist[i] if i in dense_dist else 1.0, has_dense=(i in dense_dist))
        for i in final[:k]
    ]


def label(h: Chunk) -> str:
    """Format a retrieved chunk into its human-readable statutory citation label."""
    return h["act"] + " " + h["unit"] + " " + h["section"]


def passes_lexical_guard(query: str) -> tuple[bool, float]:
    """Check whether a query is legally in-scope when dense embeddings are unavailable."""
    q_en_lex = _expand_legal_synonyms(to_english(query))
    has_explicit_ref = bool(SEC_RE.search(query) or SEC_RE.search(q_en_lex))
    qv = cast(Any, TFIDF).transform([q_en_lex])
    top_sim = float(max((cast(Any, MATRIX) @ qv.T).toarray().ravel(), default=0.0))
    return (has_explicit_ref or top_sim >= MIN_LEX_SIM), top_sim


def answer(
    question: str,
    lang: str = "en",
    history: list[dict[str, str]] | None = None,
    follow_up: str | None = None,
) -> tuple[str, list[dict[str, Any]], bool, dict[str, Any]]:
    """Retrieve supporting chunks, enforce scope guards, generate a grounded answer, and audit citations."""
    safe_q = scrub(question)
    if lang == "en":
        lang = detect_script(safe_q, fallback="en")

    fu_mode = _detect_follow_up_mode(safe_q, follow_up)
    anchor_q = _find_anchor_question(history)

    retrieval_q = safe_q
    if anchor_q and (fu_mode is not None or len(safe_q.split()) <= 12):
        retrieval_q = f"{anchor_q} {safe_q}" if fu_mode is None else anchor_q

    hits = retrieve(retrieval_q, k=6)
    has_dense = any(h.get("has_dense", False) for h in hits)
    empty_audit = {
        "total_citations": 0, "verified_citations": [], "unverified_citations": [],
        "grounding_score": 0.0, "is_hallucination_free": True,
    }
    if not hits:
        return NOT_FOUND.get(lang, NOT_FOUND["en"]), [], False, empty_audit
    if has_dense and min(h["distance"] for h in hits if h.get("has_dense")) > MAX_DIST and not fu_mode:
        return NOT_FOUND.get(lang, NOT_FOUND["en"]), [], False, empty_audit
    if not has_dense and not fu_mode:
        lex_ok, _ = passes_lexical_guard(retrieval_q)
        if not lex_ok:
            return NOT_FOUND.get(lang, NOT_FOUND["en"]), [], False, empty_audit

    context = "\n\n".join(
        "[" + label(h) + "] " + h["title"] + "\n" + h["text"][:1200]
        for h in hits
    )

    hist_block = ""
    if history:
        turns = []
        for m in history[-6:]:
            role = "User" if m.get("role") == "user" else "Assistant"
            txt = scrub(str(m.get("text", "")))[:600].strip()
            if txt:
                turns.append(f"{role}: {txt}")
        if turns:
            hist_block = "RECENT CONVERSATION:\n" + "\n".join(turns) + "\n\n"

    lang_name = LANGS.get(lang, "English")
    if fu_mode and fu_mode in FOLLOW_UP_PROMPTS:
        q_with_anchor = (
            f"{safe_q} (Original topic: {anchor_q})"
            if anchor_q and anchor_q.lower() not in safe_q.lower()
            else safe_q
        )
        prompt = FOLLOW_UP_PROMPTS[fu_mode].format(
            language=lang_name,
            context=context,
            directory=OFFICIAL_FILING_DIRECTORY,
            history=hist_block,
            question=q_with_anchor,
        )
    else:
        prompt = PROMPT.format(language=lang_name, context=context, question=hist_block + safe_q)

    text = generate(prompt)
    sources: list[dict[str, Any]] = [
        {
            "label": label(h), "act": h["act"], "section": h["section"],
            "unit": h["unit"], "title": h["title"],
            "snippet": h["text"][:500], "url": h.get("source_url", ""),
            "distance": round(h["distance"], 3),
        }
        for h in hits
    ]
    audit = audit_grounding(text, sources)
    return text, sources, True, audit
