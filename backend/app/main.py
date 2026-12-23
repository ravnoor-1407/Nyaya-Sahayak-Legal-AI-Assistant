import json
import os
import re
import secrets
import time
from collections import Counter
from pathlib import Path
from typing import Any, Iterable, cast

import joblib  # type: ignore[reportMissingTypeStubs]
from fastapi import FastAPI, Header, HTTPException, Request, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from . import rag, llm
from .auth import db, router as auth_router, user_from_header
from .safety import check_blocked, self_harm, danger_note, scrub  # type: ignore[reportUnknownVariableType]

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))  # 10 MB
MAX_PDF_PAGES = 30
_RATE_BUCKETS: dict[str, list[float]] = {}


def _check_rate_limit(request: Request, scope: str, max_hits: int, window_s: int = 60) -> None:
    fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    ip = fwd or (request.client.host if request.client else "unknown")
    key = f"{scope}:{ip}"
    now = time.time()
    hits = [t for t in _RATE_BUCKETS.get(key, []) if now - t < window_s]
    if len(hits) >= max_hits:
        _RATE_BUCKETS[key] = hits
        raise HTTPException(status_code=429, detail="Too many requests. Please wait a moment and try again.")
    hits.append(now)
    _RATE_BUCKETS[key] = hits

APP_DIR = Path(__file__).resolve().parent
ROOT_DIR = APP_DIR.parent
DATA_DIR = ROOT_DIR / "data"
HELPLINES_PATH = APP_DIR / "data" / "helplines.json"
LEGAL_AID_STATES_PATH = APP_DIR / "data" / "legal_aid_states.json"


def _load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _load_jsonl(path: Path) -> list[dict[str, Any]]:
    with path.open("r", encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


# Resolve project files from the backend root so the API works from any working directory.
CHUNKS: list[dict[str, Any]] = _load_jsonl(DATA_DIR / "processed" / "chunks.jsonl")
HELPLINES: Any = _load_json(HELPLINES_PATH)
LEGAL_AID_STATES: Any = _load_json(LEGAL_AID_STATES_PATH) if LEGAL_AID_STATES_PATH.exists() else {"states": []}
EVAL_PATH = DATA_DIR / "eval_results.json"
CLF: Any = joblib.load(DATA_DIR / "topic_clf.joblib") if (DATA_DIR / "topic_clf.joblib").exists() else None

_DEFAULT_ORIGINS = [
    "https://nyaya-sahayak-legal-ai-assistant.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
]
_env_origins = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = [o.strip() for o in _env_origins.split(",") if o.strip()] or _DEFAULT_ORIGINS

app = FastAPI(title="Justice Department Assistant API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=[],
)
app.include_router(auth_router)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    print(f"[API ERROR] {request.method} {request.url.path}: {exc}")
    origin = request.headers.get("origin", "")
    headers: dict[str, str] = {}
    if origin in ALLOWED_ORIGINS:
        headers = {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
        }
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
        headers=headers,
    )


@app.get("/")
def root() -> dict[str, str]:
    return {
        "status": "online",
        "service": "NyayaSahayak Legal AI Assistant API",
        "version": "1.0.1",
        "docs": "/docs",
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}


class ChatIn(BaseModel):
    question: str
    lang: str = "en"
    history: list[dict[str, str]] = []
    follow_up: str | None = None


class FeedbackIn(BaseModel):
    up: bool


class DraftIn(BaseModel):
    doc_type: str = "fir"
    inputs: dict[str, Any] = {}
    lang: str = "en"


class AnalyzeDocIn(BaseModel):
    text: str
    doc_type: str | None = None
    lang: str = "en"


def _log(user: dict[str, Any] | None, q: str, topic: str, lang: str,
         answered: bool, acts: Iterable[str] = ()) -> None:
    # Only signed-in users are tracked. Phone, email and ID numbers are
    # removed from the question text before it is stored.
    if not user:
        return
    now = time.time()
    with db() as c:
        c.execute(
            "INSERT INTO queries(ts,q,topic,lang,answered,user_id) "
            "VALUES(?,?,?,?,?,?)",
            (now, cast(str, scrub(q)), topic, lang, int(answered), user["id"]))
        for a in acts:
            c.execute("INSERT INTO cites(ts,act,user_id) VALUES(?,?,?)",
                      (now, a, user["id"]))


_HINGLISH_HI = re.compile(
    r"\b(kya|kaise|karu|karun|kare|hoga|hai|hain|mera|meri|mere|mujhe|ne|nahi|"
    r"nahin|sakhta|sakte|zamanat|thana|chori|dhokha|giraftari|bachav|kanoon|"
    r"police\s+ne|fir\s+kaise|paisa|kiraya|makan\s+malik)\b",
    re.I,
)
_HINGLISH_PA = re.compile(
    r"\b(ki|kiven|karan|hona|tusi|mainu|menu|mera|sada|vich|nahi|nai|thana|"
    r"zamanat|paise|kirayedar|giraftar|kanoon\s+ki)\b",
    re.I,
)


def detect_query_lang(text: str, fallback: str = "en") -> str:
    """Auto-detect language from script (Devanagari -> hi/mr, Gurmukhi -> pa, Bengali -> bn) or Hinglish/Punglish markers."""
    hi_count = sum(1 for ch in text if "\u0900" <= ch <= "\u097f")
    pa_count = sum(1 for ch in text if "\u0a00" <= ch <= "\u0a7f")
    bn_count = sum(1 for ch in text if "\u0980" <= ch <= "\u09ff")
    if bn_count > 0 and bn_count >= hi_count and bn_count >= pa_count:
        return "bn"
    if hi_count > 0 or pa_count > 0:
        if hi_count >= pa_count:
            return "mr" if fallback == "mr" else "hi"
        return "pa"
    if fallback == "en":
        hi_hits = len(_HINGLISH_HI.findall(text))
        pa_hits = len(_HINGLISH_PA.findall(text))
        if hi_hits >= 2 and hi_hits >= pa_hits:
            return "hi"
        if pa_hits >= 2:
            return "pa"
    return fallback


@app.post("/api/chat")
def chat(body: ChatIn, request: Request, authorization: str | None = Header(default=None)) -> dict[str, Any]:
    _check_rate_limit(request, "chat", max_hits=30, window_s=60)
    user: Any = user_from_header(authorization)
    q = body.question.strip()[:1000]
    requested_lang = body.lang if body.lang in ("en", "hi", "pa", "mr", "bn") else "en"
    lang = detect_query_lang(q, fallback=requested_lang)
    if not q:
        return {"answer": "Please type a question.", "sources": [],
                "answered": False, "lang": lang}

    blocked = check_blocked(q, lang)
    if blocked:
        _log(user, q, "blocked", lang, False)
        return {"answer": blocked, "sources": [], "answered": False,
                "topic": "blocked", "lang": lang}

    support = self_harm(q, lang)
    if support:
        _log(user, q, "support", lang, False)
        return {"answer": support, "sources": [], "answered": False,
                "topic": "support", "lang": lang}

    # Scrub PII before sending question to external LLM/embedding providers
    q_safe = scrub(q)
    topic: str = cast(str, CLF.predict([q_safe])[0]) if CLF else "general"
    audit: dict[str, Any] = {}
    try:
        ans_tuple = rag.answer(
            q_safe,
            lang,
            history=body.history[-6:] if body.history else None,
            follow_up=body.follow_up,
        )
        if len(ans_tuple) >= 4:
            text, sources, ok, audit = ans_tuple[:4]
        else:
            text, sources, ok = ans_tuple[:3]
    except Exception as e:
        print(f"[CHAT ERROR] {e}")
        return {"answer": "The AI service is busy. Please try again.",
                "sources": [], "answered": False, "lang": lang}

    note = danger_note(q, lang)
    if note:
        text = note + "\n\n" + text

    acts = []
    if ok:
        for s in sources[:3]:
            a = s.get("act")
            if a and a not in acts:
                acts.append(a)
    _log(user, q, topic, lang, ok, acts)
    return {"answer": text, "sources": sources, "answered": ok,
            "topic": topic, "lang": lang, "grounding_audit": audit}


@app.get("/api/search")
def search(q: str, act: str | None = None, category: str | None = None,
           limit: int = 12, k: int | None = None) -> list[dict[str, Any]]:
    if k:
        limit = max(1, min(k, 30))
    ql = q.strip().lower()
    out: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str]] = set()

    def add(c: dict[str, Any], score: float) -> None:
        key = (c["act"], c["section"], c["text"][:40])
        if key in seen:
            return
        if act and c["act"] != act:
            return
        if category and c["category"] != category:
            return
        seen.add(key)
        out.append({**c, "text": c["text"][:700], "score": score})

    for c in CHUNKS:  # keyword / section-number match first
        if ql == c["section"].lower() or ql in c["title"].lower():
            add(c, 1.0)
    retrieved = cast(list[dict[str, Any]], rag.retrieve(q, k=max(limit, 12)))  # type: ignore[reportUnknownMemberType]
    for h in retrieved:  # then semantic matches
        add(h, round(1 - h["distance"], 3))
    return out[:limit]


@app.get("/api/acts")
def acts() -> list[dict[str, Any]]:
    d: dict[str, dict[str, Any]] = {}
    for c in CHUNKS:
        a = d.setdefault(c["act"], {
            "act": c["act"], "category": c["category"], "year": c["year"],
            "url": c.get("source_url", ""), "count": 0})
        a["count"] += 1
    return list(d.values())


@app.get("/api/acts/sections")
def act_sections(act: str) -> list[dict[str, str]]:
    return [{"section": c["section"], "unit": c["unit"],
             "title": c["title"], "text": c["text"][:12000]}
            for c in CHUNKS if c["act"] == act]


@app.get("/api/helplines")
def helplines() -> Any:
    return HELPLINES


@app.get("/api/legal-aid/states")
def legal_aid_states() -> Any:
    return LEGAL_AID_STATES


@app.post("/api/feedback")
def feedback(f: FeedbackIn, authorization: str | None = Header(default=None)) -> dict[str, bool]:
    user: Any = user_from_header(authorization)
    if user:
        with db() as c:
            c.execute("INSERT INTO feedback(ts,up,user_id) VALUES(?,?,?)",
                      (time.time(), int(f.up), user["id"]))
    return {"ok": True}


@app.get("/api/eval")
def eval_results() -> Any:
    # written by scripts/evaluate.py; empty until you run it
    if EVAL_PATH.exists():
        try:
            return json.loads(EVAL_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


@app.get("/api/stats")
def stats(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user: Any = user_from_header(authorization)
    real_acts = {c["act"] for c in CHUNKS if c["act"] != "IPC to BNS Mapping"}
    out = {
        "signed_in": bool(user),
        "total": 0,
        "answered": 0,
        "by_topic": [],
        "by_lang": [],
        "by_act": [],
        "feedback": {"up": 0, "down": 0},
        "recent": [],
        "corpus": {"sections": len(CHUNKS), "acts": len(real_acts)},
    }
    if not user:
        return out
    uid = user["id"]
    with db() as c:
        rows = c.execute(
            "SELECT q,topic,lang,answered FROM queries WHERE user_id=? "
            "ORDER BY ts DESC", (uid,)).fetchall()
        fb = c.execute(
            "SELECT up, COUNT(*) FROM feedback WHERE user_id=? GROUP BY up",
            (uid,)).fetchall()
        act_rows = c.execute(
            "SELECT act, COUNT(*) FROM cites WHERE user_id=? GROUP BY act "
            "ORDER BY COUNT(*) DESC LIMIT 8", (uid,)).fetchall()
    fbd = {int(u): n for u, n in fb}
    out.update({
        "total": len(rows),
        "answered": sum(r[3] for r in rows),
        "by_topic": [{"name": k, "value": v}
                     for k, v in Counter(r[1] for r in rows).most_common()],
        "by_lang": [{"name": k, "value": v}
                     for k, v in Counter(r[2] for r in rows).most_common()],
        "by_act": [{"name": a, "value": n} for a, n in act_rows],
        "feedback": {"up": fbd.get(1, 0), "down": fbd.get(0, 0)},
        "recent": [{"q": r[0], "topic": r[1], "lang": r[2]}
                   for r in rows[:8]],
    })
    return out


@app.post("/api/draft")
def draft_doc(body: DraftIn, request: Request) -> dict[str, Any]:
    """Generate legally grounded formal drafts: Zero-FIR, Legal Notices, Tenant Refund Notice."""
    _check_rate_limit(request, "draft", max_hits=15, window_s=60)
    dt = (body.doc_type or "fir").lower()
    inp = body.inputs or {}
    lang = body.lang if body.lang in ("en", "hi", "pa") else "en"

    c_name = inp.get("complainant_name") or inp.get("sender_name") or "Complainant"
    c_contact = inp.get("contact") or inp.get("phone") or "Provided on Record"
    c_addr = inp.get("address") or "Residing within Territorial Jurisdiction"
    op_name = inp.get("accused_name") or inp.get("opposite_party") or "Accused / Opposite Party"
    incident_dt = inp.get("date") or inp.get("incident_date") or time.strftime("%d/%m/%Y")
    cheque_dt = inp.get("cheque_date") or inp.get("date") or "[DATE OF CHEQUE]"
    incident_place = inp.get("location") or inp.get("place") or "Within Jurisdiction"
    desc = inp.get("description") or "Details of the legal grievance as stated herein."
    amount = inp.get("amount") or inp.get("cheque_amount") or "[AMOUNT]"
    chq_num = inp.get("cheque_number") or "[CHEQUE NO.]"
    bank = inp.get("bank_name") or "[BANK NAME]"
    police_stn = inp.get("police_station") or "Station House Officer, Concerned Police Station"
    is_company = bool(re.search(r"\b(pvt|private|ltd|limited|llp|m/s|company|corp|inc|enterprises|firm)\b", op_name, re.I))

    # Build prompt for generative LLM
    prompt = f"""You are a senior Indian legal drafting advocate. Generate a formal, professional legal draft under current Indian law.
DOCUMENT TYPE: {dt}
LANGUAGE: {lang}
INPUT DETAILS:
- Complainant / Sender: {c_name}
- Contact & Address: {c_contact}, {c_addr}
- Opposite Party / Accused / Police Station: {op_name} at {police_stn}
- Incident / Transaction Date & Place: {incident_dt} at {incident_place}
- Description & Facts: {desc}
- Financial / Property Value (if any): {amount} (Cheque No: {chq_num}, Bank: {bank})

REQUIREMENTS:
1. Use formal Indian legal court/advocate formatting (all capital headings, numbered paragraphs, verification clause, prayer).
2. Explicitly cite the modern 2023 statutes:
   - For Police Complaint / FIR: Cite Section 173 Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS) and relevant Bharatiya Nyaya Sanhita, 2023 (BNS) offences (e.g. Theft BNS 303, Cheating BNS 318, Simple Hurt BNS 115, Cyber Offences under IT Act 2000).
   - For Cheque Bounce: Cite Section 138 of Negotiable Instruments Act, 1881 with statutory 15-day demand.
   - For Consumer Notice: Cite Consumer Protection Act, 2019 for deficiency in service and unfair trade practice.
   - For Tenant Notice: Cite statutory tenancy rights and 15-day refund demand.
   - For RTI Application: Format under Section 6(1) of the Right to Information Act, 2005 addressed to the Public Information Officer (PIO), noting Rs. 10 fee (BPL exempt under Sec 7(5)) and 30-day statutory reply window (48 hours for life/liberty).
   - For SP Complaint (FIR Refusal): Cite Section 173(4) BNSS, 2023 addressed to the Superintendent of Police / DCP by Registered Post, enclosing the refused complaint copy.
   - For Bank / UPI Fraud Dispute: Cite RBI Customer Protection (Zero/Limited Liability) Circular for unauthorized electronic banking transactions, noting 1930 cybercrime ticket & cybercrime.gov.in reference.
   - For Sec 138 Reply Notice: Draft a respectful, denial-and-defence reply to a cheque dishonour legal notice preserving defences without admitting liability.
3. Write clean, complete, ready-to-print legal text in {lang} language."""

    try:
        draft_text = llm.generate(prompt)
        if draft_text and len(draft_text.strip()) > 100:
            return {"draft": draft_text.strip(), "doc_type": dt, "status": "generated", "lang": lang}
    except Exception as e:
        print(f"[DRAFT] LLM generation note: {e}")

    # Fallback template if LLM is offline or busy
    if dt == "cheque_notice":
        sec_ref = "Section 138 read with Section 141" if is_company else "Section 138"
        draft_text = f"""LEGAL DEMAND NOTICE
(UNDER {sec_ref.upper()} OF THE NEGOTIABLE INSTRUMENTS ACT, 1881)

REGISTERED A.D. / SPEED POST
Date: {time.strftime('%d/%m/%Y')}

TO,
{op_name}
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: STATUTORY DEMAND NOTICE UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881 FOR DISHONOUR OF CHEQUE NO. {chq_num} FOR RS. {amount}/- DRAWN ON {bank}.

Sir/Madam,

Under instructions from and on behalf of my client {c_name}, I hereby serve upon you the following statutory notice:

1. That in discharge of your legally enforceable debt and liability towards my client, you had issued Cheque bearing No. {chq_num} dated {cheque_dt} for a sum of Rs. {amount}/- drawn on {bank}.
2. That my client presented the said cheque for encashment through their bankers within the period of its validity.
3. That the said cheque was returned unpaid and dishonoured by your bankers with the return memo stating reason 'Funds Insufficient' / 'Payment Stopped' (attach exact return memo date: [RETURN MEMO DATE]).
4. That the said dishonour of cheque attracts criminal culpability under {sec_ref} of the Negotiable Instruments Act, 1881.
5. {desc}

NOW THEREFORE, I hereby call upon you to make the payment of the aforesaid cheque amount of Rs. {amount}/- to my client within 15 (FIFTEEN) DAYS from the date of receipt of this notice, failing which my client shall be constrained to initiate criminal proceedings against you in the Competent Court of Judicial Magistrate under Section 138 of the Negotiable Instruments Act, 1881, at your sole cost and peril.

Copy retained for legal record.

{c_name}
(Complainant / Payee)"""
    elif dt == "rti_application":
        draft_text = f"""APPLICATION FOR INFORMATION UNDER SECTION 6(1)
OF THE RIGHT TO INFORMATION ACT, 2005

Date: {time.strftime('%d/%m/%Y')}

TO,
THE PUBLIC INFORMATION OFFICER (PIO),
{op_name}
{incident_place}

1. FULL NAME OF APPLICANT: {c_name}
2. ADDRESS: {c_addr}
3. CONTACT (Phone / Email): {c_contact}

4. PARTICULARS OF INFORMATION SOUGHT:
   Period / Reference Date: {incident_dt}
   {desc}

   Please furnish certified copies of the relevant records, file notings, and action-taken reports (if applicable) under Section 2(j) of the RTI Act, 2005.

5. APPLICATION FEE:
   Enclosed application fee of Rs. 10/- via Postal Order / DD / Online Portal (or attach BPL Card copy for complete fee exemption under proviso to Section 7(5) of the RTI Act, 2005).

6. STATUTORY TIMELINE:
   Under Section 7(1) of the RTI Act, 2005, information is required to be furnished within 30 days of receipt (or 48 hours if it concerns life or liberty).

7. I hereby declare that I am a citizen of India.

Yours faithfully,

{c_name}
(Applicant)"""
    elif dt == "sp_complaint":
        draft_text = f"""APPLICATION UNDER SECTION 173(4) OF THE BHARATIYA NAGARIK SURAKSHA SANHITA, 2023 (BNSS)
(SENT BY REGISTERED POST A.D. / SPEED POST)

Date: {time.strftime('%d/%m/%Y')}

TO,
THE SUPERINTENDENT OF POLICE (SP) / DEPUTY COMMISSIONER OF POLICE (DCP),
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: REFUSAL BY SHO ({police_stn}) TO REGISTER FIR — REQUEST FOR DIRECTION UNDER SECTION 173(4) BNSS, 2023

Respected Sir/Madam,

1. That on {incident_dt}, a cognizable offence occurred at {incident_place} involving {op_name}.
2. Substance of Information / Facts: {desc}
3. That I approached the Officer-in-Charge of {police_stn} to register a First Information Report under Section 173(1) BNSS, 2023 (which is mandatory as affirmed by the Hon'ble Supreme Court in Lalita Kumari v. Govt. of U.P., (2014) 2 SCC 1). However, the concerned officer refused / failed to register the FIR.
4. A copy of my written complaint originally submitted to the police station is enclosed herewith.

PRAYER:
Under Section 173(4) of the BNSS, 2023, it is respectfully requested that you either investigate the matter personally or direct an officer subordinate to you to immediately register an FIR, initiate investigation, and furnish a free copy of the FIR to the Complainant.

Yours faithfully,

{c_name}
(Complainant)"""
    elif dt == "bank_fraud":
        draft_text = f"""FORMAL DISPUTE LETTER — UNAUTHORIZED ELECTRONIC / UPI TRANSACTION
(PURSUANT TO RBI CIRCULAR ON LIMITING LIABILITY OF CUSTOMERS)

Date: {time.strftime('%d/%m/%Y')}

TO,
THE BRANCH MANAGER / NODAL GRIEVANCE OFFICER,
{bank}
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: IMMEDIATE DISPUTE & REVERSAL REQUEST — UNAUTHORIZED TRANSACTION OF RS. {amount}/- (DATED {incident_dt})

Sir/Madam,

1. I maintain a bank account with your branch ({bank}). I hereby formally notify you of an unauthorized / fraudulent electronic transaction of Rs. {amount}/- debited on {incident_dt}.
2. Details (UTR / Reference No. / Mode / Incident Facts): {desc}
3. I have promptly reported this fraud to the National Cyber Crime Reporting Helpline (1930) / cybercrime.gov.in (attach Acknowledgment No.: [ACK NO.]) and requested immediate blocking/re-issuance of compromised credentials.
4. Under the Reserve Bank of India (RBI) circular on Customer Protection — Limiting Liability of Customers in Unauthorised Electronic Banking Transactions, prompt reporting within 3 working days entitles the customer to zero/limited liability pending investigation.

REQUESTED ACTION:
a) Register this formal dispute and furnish a written Complaint / SR Number;
b) Initiate immediate chargeback / lien / freeze coordination with the beneficiary bank and NPCI/I4C;
c) Grant provisional shadow reversal within 10 working days as per RBI norms.

Yours faithfully,

{c_name}"""
    elif dt == "cheque_reply":
        draft_text = f"""FORMAL REPLY TO STATUTORY LEGAL NOTICE
(UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881)

REGISTERED A.D. / SPEED POST — WITHOUT PREJUDICE
Date: {time.strftime('%d/%m/%Y')}

TO,
{op_name} (Noticee's Advocate / Payee)
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: REPLY TO YOUR LEGAL DEMAND NOTICE DATED {incident_dt} REGARDING CHEQUE NO. {chq_num} FOR RS. {amount}/- DRAWN ON {bank}

Sir/Madam,

In response to your legal notice referenced above, I hereby submit my formal reply without prejudice to all legal rights and defences:

1. Preliminary Denial: All allegations, claims, and assertions of criminal liability under Section 138 of the Negotiable Instruments Act, 1881 are denied as misconceived, exaggerated, and legally unsustainable unless specifically admitted herein.
2. Specific Facts & Defence: {desc}
3. That there exists no legally enforceable debt or liability of Rs. {amount}/- payable on the date of presentation of Cheque No. {chq_num} ({bank}) as required under Section 138 of the NI Act.
4. You are therefore requested to withdraw your unwarranted demand notice immediately. Should any proceeding be initiated despite this reply, the same shall be contested strictly in accordance with law at your sole risk and cost.

Copy retained for record.

Yours faithfully,

{c_name}"""
    elif dt in ("tenant_notice", "rent_notice", "security_deposit"):
        draft_text = f"""LEGAL DEMAND NOTICE FOR REFUND OF SECURITY DEPOSIT
(UNDER APPLICABLE CONTRACT & TENANCY LAWS)

REGISTERED A.D. / SPEED POST
Date: {time.strftime('%d/%m/%Y')}

TO,
{op_name} (Landlord / Owner)
{incident_place}

FROM,
{c_name} (Former Tenant)
{c_addr}
Contact: {c_contact}

SUBJECT: DEMAND NOTICE FOR REFUND OF REFUNDABLE SECURITY DEPOSIT OF RS. {amount}/-

Sir/Madam,

I, {c_name}, hereby serve upon you this formal legal demand notice:

1. That I occupied your rental premises situated at {incident_place} and peacefully vacated and handed over vacant possession on {incident_dt}, after clearing all agreed rent and utility dues.
2. That at the commencement of the tenancy, I paid an interest-free refundable security deposit of Rs. {amount}/- subject to refund upon handing over vacant possession.
3. Particulars & Facts: {desc}
4. That despite repeated requests and lawful surrender of keys/possession, you have unlawfully withheld the refundable security deposit of Rs. {amount}/- without furnishing itemized proof of legitimate deductions.
5. That retaining a refundable deposit without lawful justification constitutes breach of contract under the Indian Contract Act, 1872 and violates applicable state tenancy/rent control norms.

NOW THEREFORE, you are hereby called upon to refund the full sum of Rs. {amount}/- (or provide itemized repair bills with the undisputed balance) within 15 (FIFTEEN) DAYS of receipt of this notice, failing which I shall initiate appropriate proceedings before the competent Rent Authority / Civil Court / Consumer Forum (as applicable) for recovery of the deposit along with interest and legal costs.

Copy retained for record.

Yours faithfully,

{c_name}
(Former Tenant)"""
    elif dt in ("consumer_notice", "consumer"):
        draft_text = f"""LEGAL NOTICE FOR DEFICIENCY IN SERVICE & UNFAIR TRADE PRACTICE
(UNDER THE CONSUMER PROTECTION ACT, 2019)

Date: {time.strftime('%d/%m/%Y')}

TO,
{op_name}
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: NOTICE FOR DEFICIENCY IN SERVICE, DEFECTIVE PRODUCT, AND DAMAGES UNDER SECTIONS 2(11) & 35 OF THE CONSUMER PROTECTION ACT, 2019.

Sir/Madam,

1. That the Complainant had engaged your services / purchased goods from you on {incident_dt} for valuable consideration amounting to Rs. {amount}/-.
2. That upon receiving the said goods/services, the Complainant discovered severe deficiency, negligence, and non-compliance with statutory standards.
3. Particulars of Deficiency: {desc}
4. That despite repeated reminders and representations, you have failed and neglected to rectify the defect, provide replacement, or refund the consideration amount.
5. That your aforesaid acts constitute gross deficiency in service under Section 2(11) and Unfair Trade Practice under Section 2(47) of the Consumer Protection Act, 2019.

NOW THEREFORE, you are hereby called upon to:
a) Refund the sum of Rs. {amount}/- along with interest @ 18% p.a.;
b) Pay a sum of Rs. 25,000/- towards mental harassment and litigation expenses;
within 15 days of receipt of this notice, failing which a formal Consumer Complaint shall be instituted before the Competent District Consumer Disputes Redressal Commission under Section 35 of the Consumer Protection Act, 2019.

Yours faithfully,

{c_name}"""
    else:  # Default: Police Complaint / FIR under Section 173 BNSS
        draft_text = f"""FORMAL POLICE COMPLAINT / ZERO-FIR APPLICATION
(UNDER SECTION 173 OF THE BHARATIYA NAGARIK SURAKSHA SANHITA, 2023)

TO,
THE STATION HOUSE OFFICER (SHO),
{police_stn}
Date: {time.strftime('%d/%m/%Y')}

SUBJECT: COMPLAINT UNDER SECTION 173 BHARATIYA NAGARIK SURAKSHA SANHITA, 2023 (BNSS) FOR REGISTRATION OF FIR IN RESPECT OF COGNIZABLE OFFENCES COMMITTED UNDER THE BHARATIYA NYAYA SANHITA, 2023 (BNS).

1. COMPLAINANT DETAILS:
   - Full Name: {c_name}
   - Contact Number: {c_contact}
   - Permanent / Current Address: {c_addr}

2. INCIDENT DETAILS:
   - Date and Time of Incident: {incident_dt}
   - Exact Place of Occurrence: {incident_place}
   - Details of Suspect/Accused (if known): {op_name}

3. FACTS OF THE COMPLAINT:
   {desc}

4. OFFENCES COMMITTED:
   The acts committed by the accused persons disclose cognizable offences under the Bharatiya Nyaya Sanhita, 2023 (including Section 303 for theft, Section 318 for cheating/fraud, Section 115 for hurt, and Section 351 for criminal intimidation, as applicable).

5. PRAYER:
   In light of Section 173(1) of the Bharatiya Nagarik Suraksha Sanhita, 2023, it is mandatory for the police officer to register a First Information Report (FIR) upon receiving information disclosing a cognizable offence. It is therefore respectfully prayed that:
   a) A First Information Report (FIR) be registered forthwith;
   b) A free copy of the registered FIR be provided to the Complainant as mandated by Section 173(2) BNSS;
   c) Immediate investigation be launched and appropriate legal action be taken against the culprits.

VERIFICATION:
I, {c_name}, do hereby verify and declare that the contents of the above complaint are true and correct to the best of my personal knowledge and belief, and nothing material has been concealed therein.

Place: {incident_place}
Date: {time.strftime('%d/%m/%Y')}

____________________________
Signature / Thumb Impression of Complainant
({c_name})"""

    return {"draft": draft_text.strip(), "doc_type": dt, "status": "template_fallback", "lang": lang}


def _validate_legal_document(text: str, filename: str = "") -> tuple[bool, str]:
    """Verify if the uploaded or pasted content is a legitimate legal document (notice, summons, contract, etc.)."""
    text_clean = text.strip()
    combined = f"{filename} {text_clean}"
    if len(text_clean) < 35:
        return False, "The document text is too brief to constitute an official legal notice, court summons, or contract."

    # Explicit exclusion for academic papers, university assignments, curriculum, resumes
    is_academic_or_misc = bool(re.search(
        r"\b(university assignment|homework|class test|midterm exam|practical file|"
        r"course code|faculty supervisor|curriculum vitae|laboratory assignment|"
        r"semester\s+(?:i|ii|iii|iv|v|vi|vii|viii|\d)|syllabus|b\.tech|m\.tech|"
        r"roll\s*no\.?|uid\s*:\s*\d+|invention disclosure form|patent application title)\b",
        combined, re.I
    ))

    # Core legal instrument keywords
    has_legal_heading = bool(re.search(
        r"\b(notice of appearance|statutory legal notice|legal notice|demand notice|show cause notice|"
        r"eviction notice|summons to appear|summons to accused|warrant of arrest|bailable warrant|"
        r"court summons|lease agreement|tenancy agreement|rental agreement|indemnity bond|"
        r"power of attorney|affidavit|memorandum of understanding|consumer complaint|cheque dishonour notice|"
        r"first information report|zero fir|quashing petition|bail application)\b",
        combined, re.I
    ))

    has_procedural_terms = bool(re.search(
        r"\b(under instructions from our client|under instructions from my client|hereby call upon you to|"
        r"failing which legal proceedings|take notice that|whereas,? an inquiry|whereas,? an investigation|"
        r"directed to appear in person|in the court of|judicial magistrate|police station|station house officer|"
        r"investigating officer|return memo dated|dishonoured on presentation|forfeiture of.*deposit|"
        r"without prejudice to rights|hereby serve you with this notice)\b",
        text_clean, re.I
    ))

    has_statutory_and_roles = (
        bool(re.search(r"\b(section\s+\d+|sec\.?\s*\d+|article\s+\d+|bnss|bns|ipc|crpc|negotiable instruments act|consumer protection act|contract act)\b", text_clean, re.I))
        and bool(re.search(r"\b(complainant|accused|petitioner|respondent|plaintiff|defendant|opposite party|landlord|tenant|noticee|advocate|counsel|sub-inspector)\b", text_clean, re.I))
    )

    if is_academic_or_misc and not (has_legal_heading and has_procedural_terms):
        return False, "Academic paper, university assignment, or non-legal educational document detected."

    if not (has_legal_heading or has_procedural_terms or has_statutory_and_roles):
        return False, "No formal legal notice, police summons, court warrant, or agreement structure detected."

    return True, "Valid legal document."


def _perform_doc_analysis(text: str, lang: str = "en", filename: str = "") -> dict[str, Any]:
    """Helper to perform automated legal risk assessment and plain-language breakdown."""
    text_clean = text.strip()
    if not text_clean:
        return {"error": "Document text cannot be empty.", "analyzed": False}

    # Step 1: Validate that the document is a legitimate legal document
    is_legal, reason = _validate_legal_document(text_clean, filename)
    if not is_legal:
        return {
            "analyzed": False,
            "is_legal_document": False,
            "error": "NON_LEGAL_DOCUMENT",
            "error_title": "Non-Legal Document Detected",
            "reason": reason,
            "filename": filename,
            "lang": lang,
        }

    # Deterministic heuristics for baseline safety/danger classification
    is_benign = bool(re.search(r"\b(receipt|no objection certificate|noc|clearance|satisfaction|full and final|settlement agreement|consent)\b", text_clean, re.I))
    is_danger = bool(re.search(
        r"\b(warrant of arrest|summons to accused|notice of appearance|directed to appear|"
        r"police station|cheque bounce|dishonour of cheque|forfeiture of.*deposit|criminal complaint|"
        r"section\s+138|sec\.?\s*138|138\s+(?:of\s+the\s+)?(?:ni|negotiable)|35\(3\)|eviction notice)\b",
        text_clean, re.I
    ))

    # Scrub PII before sending document contents to external LLM
    scrubbed_text = scrub(text_clean[:4000])

    # LLM Prompt with structured output format
    prompt = f"""You are a senior Indian legal analyst assessing a document for an ordinary citizen.
Analyze the following formal legal document / notice / summons / agreement:
\"\"\"{scrubbed_text}\"\"\"

Respond strictly in the following format:
STATUS: [SAFE or DANGER]
RISK_LEVEL: [LOW, MEDIUM, HIGH, or CRITICAL]

### 1. Executive Summary (In Plain Words)
What is this document and why did the citizen receive it? (Explain simply without confusing legal jargon)

### 2. Automated Legal Risk Assessment
- Danger / Red Flags Detected: (Are there threats of arrest, financial forfeiture, court litigation, or criminal prosecution?)
- Critical Deadlines: (Exact number of days to respond, appearance dates, or specify if there is no deadline)
- Risk Severity: (Explain why this is safe or dangerous)

### 3. Key Statutory Safeguards & Citizen Rights
What rights protect the citizen under Indian law (e.g. Constitution Articles 21/22, BNSS Section 35, Consumer Protection Act, NI Act Section 138, etc.)?

### 4. Recommended Action Checklist
Clear, numbered step-by-step instructions on what the citizen should do right now.

Provide the text in {lang} language."""

    try:
        raw_output = llm.generate(prompt)
        if raw_output and len(raw_output.strip()) > 80:
            lines = raw_output.strip().splitlines()
            status_val = "DANGER" if is_danger else "SAFE"
            risk_val = "HIGH" if is_danger else "LOW"
            content_start_idx = 0

            for i, line in enumerate(lines[:6]):
                l_str = line.strip().upper()
                if l_str.startswith("STATUS:"):
                    status_val = "SAFE" if "SAFE" in l_str else "DANGER"
                    content_start_idx = max(content_start_idx, i + 1)
                elif l_str.startswith("RISK_LEVEL:") or l_str.startswith("RISK:"):
                    if "LOW" in l_str or "SAFE" in l_str:
                        risk_val = "LOW"
                    elif "CRITICAL" in l_str:
                        risk_val = "CRITICAL"
                    elif "MEDIUM" in l_str:
                        risk_val = "MEDIUM"
                    else:
                        risk_val = "HIGH"
                    content_start_idx = max(content_start_idx, i + 1)

            cleaned_markdown = "\n".join(lines[content_start_idx:]).strip()
            is_safe = (status_val == "SAFE" or risk_val == "LOW") and not is_danger

            return {
                "analyzed": True,
                "is_legal_document": True,
                "is_safe": is_safe,
                "risk_status": "safe" if is_safe else "danger",
                "risk_level": "LOW" if is_safe else risk_val,
                "extracted_text": text_clean[:2500],
                "analysis": cleaned_markdown or raw_output.strip(),
                "filename": filename,
                "lang": lang,
            }
    except Exception as e:
        print(f"[DOC ANALYZER] LLM error fallback: {e}")

    # Deterministic fallback (localized EN/HI/PA)
    has_138 = bool(re.search(r"section\s+138|sec\.?\s*138|138\s+(?:of\s+the\s+)?(?:ni|negotiable)|cheque.*dishonour|dishonour.*cheque", text_clean, re.I))
    has_bnss_notice = bool(re.search(r"notice of appearance|directed to appear|summons.*police|35\(3\)", text_clean, re.I))

    if is_benign and not is_danger:
        is_safe = True
        risk_level = "LOW"
        if lang == "hi":
            summary = "यह दस्तावेज़ एक सामान्य पावती, रसीद या अनापत्ति प्रमाणपत्र (NOC) प्रतीत होता है। इसमें किसी दंडात्मक खतरे का उल्लेख नहीं है।"
            risks = "- खतरा / रेड फ्लैग: कोई नहीं। गिरफ्तारी, मुकदमे या ज़ब्ती की कोई धमकी नहीं।\n- समय सीमा: कोई नहीं।\n- जोखिम स्तर: कम (सुरक्षित दस्तावेज़)।"
            rights = "सामान्य दीवानी कानून के तहत यह भुगतान या आपसी समझौते का वैध प्रमाण है।"
            steps = "1. नाम, राशि और तारीखों की जांच करें।\n2. डिजिटल और मूल प्रति सुरक्षित रखें।\n3. किसी आपातकालीन कानूनी कार्रवाई की आवश्यकता नहीं।"
        elif lang == "pa":
            summary = "ਇਹ ਦਸਤਾਵੇਜ਼ ਇੱਕ ਆਮ ਰਸੀਦ ਜਾਂ NOC ਜਾਪਦਾ ਹੈ। ਇਸ ਵਿੱਚ ਕੋਈ ਗ੍ਰਿਫ਼ਤਾਰੀ ਜਾਂ ਸਜ਼ਾ ਦੀ ਧਮਕੀ ਨਹੀਂ ਹੈ।"
            risks = "- ਖ਼ਤਰਾ / ਰੈੱਡ ਫਲੈਗ: ਕੋਈ ਨਹੀਂ।\n- ਸਮਾਂ ਸੀਮਾ: ਕੋਈ ਨਹੀਂ।\n- ਜੋਖਮ ਪੱਧਰ: ਘੱਟ (ਸੁਰੱਖਿਅਤ)।"
            rights = "ਇਹ ਭੁਗਤਾਨ ਜਾਂ ਆਪਸੀ ਸਮਝੌਤੇ ਦਾ ਕਾਨੂੰਨੀ ਸਬੂਤ ਹੈ।"
            steps = "1. ਨਾਮ, ਰਕਮ ਅਤੇ ਮਿਤੀ ਦੀ ਜਾਂਚ ਕਰੋ।\n2. ਅਸਲੀ ਅਤੇ ਡਿਜੀਟਲ ਕਾਪੀ ਸੁਰੱਖਿਅਤ ਰੱਖੋ।\n3. ਕਿਸੇ ਤੁਰੰਤ ਕਾਰਵਾਈ ਦੀ ਲੋੜ ਨਹੀਂ।"
        else:
            summary = "This document appears to be a standard acknowledgment, receipt, or no-objection certificate. It serves as legitimate proof of transaction or clearance without punitive threats."
            risks = "- Danger / Red Flags Detected: None. No threats of arrest, prosecution, or financial forfeiture found.\n- Critical Deadlines: None. No statutory limitation clock is ticking.\n- Risk Severity: LOW. This is an informational or receipt document."
            rights = "Standard civil law protections apply. You are entitled to keep this document as valid legal proof of payment or mutual agreement."
            steps = "1. Verify that all personal details (name, amount, dates) are accurate.\n2. Save a digital copy and file the original safely for future tax or legal records.\n3. No urgent legal action or court appearance required."
    elif has_138:
        is_safe = False
        risk_level = "CRITICAL"
        if lang == "hi":
            summary = "यह चेक बाउंस से संबंधित नेगोशिएबल इंस्ट्रूमेंट्स एक्ट, 1881 की धारा 138 के तहत वैधानिक कानूनी नोटिस है।"
            risks = "- खतरा / रेड फ्लैग: धारा 138 के तहत 2 साल तक की जेल या दोगुने जुर्माने का जोखिम।\n- समय सीमा: नोटिस मिलने की तारीख से 15 दिन में भुगतान आवश्यक; इसके बाद 30 दिनों में अदालत में केस हो सकता है।\n- जोखिम स्तर: अति गंभीर। इसे नज़रअंदाज़ न करें।"
            rights = "आप बैंक रिटर्न मेमो की जांच कर सकते हैं और कानूनी देयता न होने का बचाव (जैसे सुरक्षा चेक या धोखाधड़ी) रख सकते हैं।"
            steps = "1. नोटिस प्राप्ति की सही तारीख नोट करें (15 दिन वहीं से गिने जाते हैं)।\n2. 15 दिनों के भीतर वकील से औपचारिक उत्तर तैयार करवाएँ।\n3. यदि रकम वाजिब है तो भुगतान कर लिखित रसीद लें।"
        elif lang == "pa":
            summary = "ਇਹ ਚੈੱਕ ਬਾਊਂਸ ਬਾਰੇ NI ਐਕਟ ਦੀ ਧਾਰਾ 138 ਅਧੀਨ ਕਾਨੂੰਨੀ ਨੋਟਿਸ ਹੈ।"
            risks = "- ਖ਼ਤਰਾ / ਰੈੱਡ ਫਲੈਗ: 2 ਸਾਲ ਦੀ ਕੈਦ ਜਾਂ ਦੁੱਗਣੇ ਜੁਰਮਾਨੇ ਦਾ ਖ਼ਤਰਾ।\n- ਸਮਾਂ ਸੀਮਾ: ਨੋਟਿਸ ਮਿਲਣ ਤੋਂ 15 ਦਿਨਾਂ ਵਿੱਚ ਭੁਗਤਾਨ ਕਰਨਾ ਜ਼ਰੂਰੀ।\n- ਜੋਖਮ ਪੱਧਰ: ਬਹੁਤ ਗੰਭੀਰ।"
            rights = "ਤੁਸੀਂ ਬੈਂਕ ਰਿਟਰਨ ਮੈਮੋ ਦੀ ਜਾਂਚ ਕਰਕੇ ਕਾਨੂੰਨੀ ਬਚਾਓ ਕਰ ਸਕਦੇ ਹੋ।"
            steps = "1. ਨੋਟਿਸ ਮਿਲਣ ਦੀ ਮਿਤੀ ਨੋਟ ਕਰੋ।\n2. 15 ਦਿਨਾਂ ਅੰਦਰ ਵਕੀਲ ਨਾਲ ਜਵਾਬ ਤਿਆਰ ਕਰੋ।\n3. ਜੇ ਰਕਮ ਬਕਾਇਆ ਹੈ ਤਾਂ ਭੁਗਤਾਨ ਕਰਕੇ ਰਸੀਦ ਲਓ।"
        else:
            summary = "This document is a Statutory Legal Notice under Section 138 of the Negotiable Instruments Act, 1881 regarding dishonour of a cheque."
            risks = "- Danger / Red Flags Detected: Threat of criminal complaint under Section 138 NI Act with up to 2 years imprisonment or fine up to double the cheque amount.\n- Critical Deadlines: CRITICAL: 15-day statutory cure window from the date of receipt. Failure to pay permits criminal court filing within 30 days thereafter.\n- Risk Severity: CRITICAL DANGER. Do not ignore this document under any circumstances."
            rights = "You have the right to inspect bank return memos, verify if a legally enforceable debt actually existed, and raise defenses (e.g. stop payment for fraud or advance security cheque)."
            steps = "1. Immediately check the date this notice was received (day 1 of 15 starts then).\n2. Consult an advocate to prepare a formal reply within 15 days.\n3. If amount is legitimately due, pay and obtain a signed written receipt/acknowledgment."
    elif has_bnss_notice:
        is_safe = False
        risk_level = "HIGH"
        if lang == "hi":
            summary = "यह बीएनएसएस, 2023 की धारा 35(3) (पूर्व में धारा 41A CrPC) के तहत पुलिस द्वारा जारी उपस्थिति नोटिस है।"
            risks = "- खतरा / रेड फ्लैग: पुलिस जांच जारी है; अनुपस्थिति पर धारा 35(5) बीएनएसएस में मजिस्ट्रेट की अनुमति से गिरफ्तारी हो सकती है।\n- समय सीमा: नोटिस में दर्ज तारीख और समय।\n- जोखिम स्तर: उच्च खतरा।"
            rights = "धारा 35(3)/(4) बीएनएसएस के अनुसार सहयोग करने पर पुलिस लिखित कारण बिना गिरफ्तार नहीं कर सकती। अनुच्छेद 22(1) के तहत वकील का अधिकार है।"
            steps = "1. तारीख, समय और थाना नोट करें।\n2. नोटिस से बचें नहीं, सहयोग करें।\n3. उपस्थिति पर जांच अधिकारी से अपनी कॉपी पर हस्ताक्षर/रसीद लें।\n4. मुफ्त वकील के लिए 15100 पर कॉल करें।"
        elif lang == "pa":
            summary = "ਇਹ ਧਾਰਾ 35(3) ਬੀਐਨਐਸਐਸ, 2023 ਅਧੀਨ ਪੁਲਿਸ ਵੱਲੋਂ ਜਾਰੀ ਹਾਜ਼ਰੀ ਨੋਟਿਸ ਹੈ।"
            risks = "- ਖ਼ਤਰਾ / ਰੈੱਡ ਫਲੈਗ: ਗੈਰ-ਹਾਜ਼ਰੀ 'ਤੇ ਧਾਰਾ 35(5) ਅਧੀਨ ਗ੍ਰਿਫ਼ਤਾਰੀ ਹੋ ਸਕਦੀ ਹੈ।\n- ਸਮਾਂ ਸੀਮਾ: ਨੋਟਿਸ ਵਿੱਚ ਦਰਜ ਮਿਤੀ ਅਤੇ ਸਮਾਂ।\n- ਜੋਖਮ ਪੱਧਰ: ਉੱਚ ਖ਼ਤਰਾ।"
            rights = "ਸਹਿਯੋਗ ਕਰਨ 'ਤੇ ਪੁਲਿਸ ਬਿਨਾਂ ਲਿਖਤੀ ਕਾਰਨ ਗ੍ਰਿਫ਼ਤਾਰ ਨਹੀਂ ਕਰ ਸਕਦੀ। ਅਨੁਛੇਦ 22(1) ਅਧੀਨ ਵਕੀਲ ਦਾ ਅਧਿਕਾਰ ਹੈ।"
            steps = "1. ਮਿਤੀ, ਸਮਾਂ ਅਤੇ ਥਾਣਾ ਨੋਟ ਕਰੋ।\n2. ਨੋਟਿਸ ਤੋਂ ਨਾ ਭੱਜੋ।\n3. ਹਾਜ਼ਰੀ 'ਤੇ ਆਪਣੀ ਕਾਪੀ ਉੱਤੇ ਅਫ਼ਸਰ ਦੇ ਦਸਤਖਤ ਲਓ।\n4. ਮੁਫ਼ਤ ਵਕੀਲ ਲਈ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"
        else:
            summary = "This document is a formal Notice of Appearance issued by the Police under Section 35(3) of the Bharatiya Nagarik Suraksha Sanhita, 2023 (formerly Sec 41A CrPC)."
            risks = "- Danger / Red Flags Detected: Formal police investigation. Failure to appear can lead to arrest with prior Magistrate permission under Section 35(5) BNSS.\n- Critical Deadlines: Strict date and time of appearance mentioned in the notice.\n- Risk Severity: HIGH DANGER. Immediate legal attention required."
            rights = "Under Section 35(3) & 35(4) BNSS, as long as you comply with the notice and appear, police CANNOT arrest you without recorded reasons and Magistrate permission. You have the right to legal counsel under Article 22(1)."
            steps = "1. Note the exact date, time, and police station mentioned.\n2. Do NOT evade the notice. Cooperate in the inquiry.\n3. Take a copy of the notice and get your attendance marked/signed by the investigating officer.\n4. Call 15100 for free legal aid if you cannot afford an advocate."
    else:
        is_safe = True
        risk_level = "LOW"
        if lang == "hi":
            summary = "यह एक सामान्य कानूनी अनुबंध या पत्राचार प्रतीत होता है। कोई तत्काल गिरफ्तारी वारंट या आपातकालीन न्यायालय सीमा नहीं मिली।"
            risks = "- खतरा / रेड फ्लैग: कोई तत्काल पुलिस हिरासत या आपराधिक खतरा नहीं मिला।\n- समय सीमा: अनुबंध की नोटिस अवधि की समीक्षा करें।\n- जोखिम स्तर: कम / सामान्य।"
            rights = "सामान्य दीवानी व अनुबंध कानून के संरक्षण लागू होते हैं।"
            steps = "1. सभी शर्तों को ध्यान से पढ़ें।\n2. विवाद की स्थिति में NALSA हेल्पलाइन 15100 से संपर्क करें।\n3. किसी आपातकालीन कार्रवाई की आवश्यकता नहीं।"
        elif lang == "pa":
            summary = "ਇਹ ਇੱਕ ਆਮ ਕਾਨੂੰਨੀ ਇਕਰਾਰਨਾਮਾ ਜਾਂ ਚਿੱਠੀ ਜਾਪਦਾ ਹੈ। ਕੋਈ ਤੁਰੰਤ ਗ੍ਰਿਫ਼ਤਾਰੀ ਵਾਰੰਟ ਨਹੀਂ ਮਿਲਿਆ।"
            risks = "- ਖ਼ਤਰਾ: ਕੋਈ ਤੁਰੰਤ ਫੌਜਦਾਰੀ ਖ਼ਤਰਾ ਨਹੀਂ।\n- ਸਮਾਂ ਸੀਮਾ: ਇਕਰਾਰਨਾਮੇ ਦੀ ਮਿਆਦ ਜਾਂਚੋ।\n- ਜੋਖਮ ਪੱਧਰ: ਘੱਟ।"
            rights = "ਆਮ ਦੀਵਾਨੀ ਅਤੇ ਇਕਰਾਰਨਾਮਾ ਕਾਨੂੰਨ ਲਾਗੂ ਹਨ।"
            steps = "1. ਸਾਰੀਆਂ ਸ਼ਰਤਾਂ ਧਿਆਨ ਨਾਲ ਪੜ੍ਹੋ।\n2. ਵਿਵਾਦ ਹੋਣ 'ਤੇ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"
        else:
            summary = "This document represents standard legal agreement terms, settlement, or formal correspondence. No coercive arrest summons, criminal complaint, or emergency court deadline was detected."
            risks = "- Danger / Red Flags Detected: No imminent threat of police detention or criminal prosecution identified.\n- Critical Deadlines: Review any standard contractual notice periods.\n- Risk Severity: LOW / STANDARD."
            rights = "Standard civil rights, contract law, and constitutional protections apply."
            steps = "1. Review all terms carefully for your personal records.\n2. If this relates to an ongoing dispute, consult free legal aid at 15100.\n3. No emergency legal action required."

    fallback_analysis = f"""### 1. Executive Summary (In Plain Words)
{summary}

### 2. Automated Legal Risk Assessment
{risks}

### 3. Key Statutory Safeguards & Citizen Rights
{rights}

### 4. Recommended Action Checklist
{steps}"""

    return {
        "analyzed": True,
        "is_legal_document": True,
        "is_safe": is_safe,
        "risk_status": "safe" if is_safe else "danger",
        "risk_level": risk_level,
        "extracted_text": text_clean[:2500],
        "analysis": fallback_analysis,
        "filename": filename,
        "lang": lang,
    }


@app.post("/api/analyze-doc")
def analyze_document(body: AnalyzeDocIn, request: Request) -> dict[str, Any]:
    """Scan and summarize legal documents, contracts, summons, and notices with risk ratings."""
    _check_rate_limit(request, "analyze", max_hits=15, window_s=60)
    text = (body.text or "").strip()[:20000]
    lang = body.lang if body.lang in ("en", "hi", "pa") else "en"
    return _perform_doc_analysis(text, lang)


@app.post("/api/analyze-doc-file")
async def analyze_document_file(
    request: Request,
    file: UploadFile = File(...),
    lang: str = Form("en"),
) -> dict[str, Any]:
    """Extract text from uploaded legal file (.pdf, .docx, .txt, .jpg, .jpeg, .png, .webp) and analyze risks."""
    _check_rate_limit(request, "analyze_file", max_hits=10, window_s=60)
    filename = (file.filename or "").lower()
    content_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large. Maximum allowed size is 10 MB.")
    extracted_text = ""

    IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".jfif", ".bmp")
    is_image = (
        filename.endswith(IMAGE_EXTS)
        or bool(file.content_type and file.content_type.startswith("image/"))
    )

    if filename.endswith(".pdf"):
        import io
        import pypdf
        try:
            reader = pypdf.PdfReader(io.BytesIO(content_bytes))
            extracted_text = "\n".join([page.extract_text() or "" for page in reader.pages[:MAX_PDF_PAGES]])
        except Exception as e:
            return {"error": f"Failed to parse PDF document: {e}", "analyzed": False, "is_legal_document": False}
    elif filename.endswith(".docx"):
        import io
        import docx
        try:
            doc = docx.Document(io.BytesIO(content_bytes))
            extracted_text = "\n".join([p.text for p in doc.paragraphs if p.text])
        except Exception as e:
            return {"error": f"Failed to parse Word (.docx) document: {e}", "analyzed": False, "is_legal_document": False}
    elif is_image:
        # Multimodal Vision OCR using Google GenAI
        try:
            from google import genai
            from google.genai import types

            key = os.getenv("GEMINI_API_KEY")
            if not key:
                return {
                    "error": "Gemini API key is not configured for image OCR.",
                    "analyzed": False,
                    "is_legal_document": False,
                }

            mime_type = file.content_type or "image/jpeg"
            if filename.endswith(".png"):
                mime_type = "image/png"
            elif filename.endswith(".webp"):
                mime_type = "image/webp"
            elif filename.endswith((".jpg", ".jpeg")):
                mime_type = "image/jpeg"

            client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=45 * 1000))
            ocr_prompt = (
                "You are an expert Indian Legal OCR Assistant. "
                "Carefully transcribe all readable text from this legal document image, "
                "court summons, police appearance notice (Section 35 BNSS), FIR, demand notice, or legal agreement accurately. "
                "Preserve exact section numbers, party names, court dates, and official stamp/station details. "
                "If the image is completely non-legal (such as a personal selfie, scenery, random non-legal item, or cartoon), "
                "reply with exactly: NON_LEGAL_DOCUMENT_DETECTED"
            )
            part = types.Part.from_bytes(data=content_bytes, mime_type=mime_type)

            raw_text = ""
            models_to_try = ["gemini-3.5-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-flash-latest"]
            last_err = None
            for m in models_to_try:
                try:
                    resp = client.models.generate_content(
                        model=m,
                        contents=[ocr_prompt, part],
                    )
                    raw_text = (resp.text or "").strip()
                    if raw_text:
                        break
                except Exception as ex:
                    last_err = ex
                    continue

            if not raw_text and last_err:
                raise last_err

            if "NON_LEGAL_DOCUMENT_DETECTED" in raw_text:
                return {
                    "analyzed": False,
                    "is_legal_document": False,
                    "error": "NON_LEGAL_DOCUMENT",
                    "reason": "The captured photo or uploaded image does not appear to be an official legal notice, court document, summons, or contract.",
                }
            extracted_text = raw_text
        except Exception as e:
            return {"error": f"Failed to perform Vision OCR on image: {e}", "analyzed": False, "is_legal_document": False}
    else:
        # text / txt / markdown
        try:
            extracted_text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            extracted_text = content_bytes.decode("latin-1", errors="ignore")

    extracted_text = extracted_text.strip()
    if not extracted_text:
        return {"error": "Could not extract readable text from the uploaded file.", "analyzed": False, "is_legal_document": False}

    return _perform_doc_analysis(extracted_text, lang, filename=file.filename or "")


class ContactInquiry(BaseModel):
    name: str
    email: str
    phone: str = ""
    topic: str
    message: str


@app.post("/api/contact")
def submit_contact(req: ContactInquiry, request: Request) -> dict[str, Any]:
    _check_rate_limit(request, "contact", max_hits=10, window_s=60)
    name = req.name.strip()
    email = req.email.strip()
    msg = req.message.strip()
    phone = req.phone.strip()
    topic = req.topic.strip()

    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters.")
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$", email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(msg) < 10:
        raise HTTPException(status_code=400, detail="Message must be at least 10 characters.")

    ticket_id = f"NYA-{time.strftime('%Y')}-{secrets.token_hex(2).upper()}"
    now = time.time()
    try:
        conn = db()
        conn.execute(
            "INSERT INTO contact_inquiries (ticket_id, ts, name, email, phone, topic, message, status) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (ticket_id, now, name, email, phone, topic, msg, "received"),
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"[CONTACT DB ERROR] {e}")
        raise HTTPException(status_code=500, detail="Could not save inquiry. Please retry or email directly.")

    return {
        "ok": True,
        "ticket_id": ticket_id,
        "message": "Inquiry successfully registered with NyayaSahayak Grievance Desk.",
        "timestamp": now,
    }

