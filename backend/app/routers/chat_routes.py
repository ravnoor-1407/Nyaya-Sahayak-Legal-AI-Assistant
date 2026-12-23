# chat_routes.py
# This file deals with "AI legal chat, semantic law search, bare acts browser, helplines, legal-aid states, feedback, eval summary, and dashboard stats routes"

import json
import time
from collections import Counter
from typing import Any, Iterable, cast

from fastapi import APIRouter, Header, Request
from pydantic import BaseModel

from .. import rag
from ..auth import db, user_from_header
from ..core import (
    CHUNKS,
    CLF,
    EVAL_PATH,
    HELPLINES,
    LEGAL_AID_STATES,
    check_rate_limit,
    detect_query_lang,
)
from ..observability import capture_exception
from ..safety import check_blocked, danger_note, scrub, self_harm  # type: ignore[reportUnknownVariableType]

router = APIRouter()


class ChatIn(BaseModel):
    question: str
    lang: str = "en"
    history: list[dict[str, str]] = []
    follow_up: str | None = None


class FeedbackIn(BaseModel):
    up: bool


def _log(
    user: dict[str, Any] | None,
    q: str,
    topic: str,
    lang: str,
    answered: bool,
    acts: Iterable[str] = (),
) -> None:
    """Persist PII-scrubbed query and citation telemetry for signed-in users only."""
    if not user:
        return
    now = time.time()
    with db() as c:
        c.execute(
            "INSERT INTO queries(ts,q,topic,lang,answered,user_id) "
            "VALUES(?,?,?,?,?,?)",
            (now, cast(str, scrub(q)), topic, lang, int(answered), user["id"]),
        )
        for a in acts:
            c.execute(
                "INSERT INTO cites(ts,act,user_id) VALUES(?,?,?)",
                (now, a, user["id"]),
            )


@router.post("/api/chat")
def chat(body: ChatIn, request: Request, authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Answer a citizen's legal question with safety filtering, PII scrubbing, hybrid RAG, and citation auditing."""
    check_rate_limit(request, "chat", max_hits=30, window_s=60)
    user: Any = user_from_header(authorization)
    q = body.question.strip()[:1000]
    requested_lang = body.lang if body.lang in rag.LANGS else "en"
    lang = detect_query_lang(q, fallback=requested_lang)
    if not q:
        return {"answer": "Please type a question.", "sources": [], "answered": False, "lang": lang}

    blocked = check_blocked(q, lang)
    if blocked:
        _log(user, q, "blocked", lang, False)
        return {"answer": blocked, "sources": [], "answered": False, "topic": "blocked", "lang": lang}

    support = self_harm(q, lang)
    if support:
        _log(user, q, "support", lang, False)
        return {"answer": support, "sources": [], "answered": False, "topic": "support", "lang": lang}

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
        capture_exception(e, {"route": "/api/chat", "lang": lang})
        return {
            "answer": "The AI service is busy. Please try again.",
            "sources": [],
            "answered": False,
            "lang": lang,
        }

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
    return {
        "answer": text,
        "sources": sources,
        "answered": ok,
        "topic": topic,
        "lang": lang,
        "grounding_audit": audit,
    }


@router.get("/api/search")
def search(
    q: str,
    act: str | None = None,
    category: str | None = None,
    limit: int = 12,
    k: int | None = None,
) -> list[dict[str, Any]]:
    """Run keyword and hybrid semantic search across all indexed statutes and precedents."""
    if k:
        limit = max(1, min(k, 30))
    ql = q.strip().lower()
    out: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str]] = set()

    def add(c: dict[str, Any], score: float) -> None:
        """Append a deduplicated search hit matching optional act and category filters."""
        key = (c["act"], c["section"], c["text"][:40])
        if key in seen:
            return
        if act and c["act"] != act:
            return
        if category and c["category"] != category:
            return
        seen.add(key)
        out.append({**c, "text": c["text"][:700], "score": score})

    for c in CHUNKS:
        if ql == c["section"].lower() or ql in c["title"].lower():
            add(c, 1.0)
    retrieved = cast(list[dict[str, Any]], rag.retrieve(q, k=max(limit, 12)))  # type: ignore[reportUnknownMemberType]
    for h in retrieved:
        add(h, round(1 - h["distance"], 3))
    return out[:limit]


@router.get("/api/acts")
def acts() -> list[dict[str, Any]]:
    """Return summary metadata and section counts for every indexed Act and precedent collection."""
    d: dict[str, dict[str, Any]] = {}
    for c in CHUNKS:
        a = d.setdefault(c["act"], {
            "act": c["act"],
            "category": c["category"],
            "year": c["year"],
            "url": c.get("source_url", ""),
            "count": 0,
        })
        a["count"] += 1
    return list(d.values())


@router.get("/api/acts/sections")
def act_sections(act: str) -> list[dict[str, str]]:
    """Return ordered statutory sections (up to 12,000 chars each) for a selected Act."""
    return [
        {"section": c["section"], "unit": c["unit"], "title": c["title"], "text": c["text"][:12000]}
        for c in CHUNKS
        if c["act"] == act
    ]


@router.get("/api/helplines")
def helplines() -> Any:
    """Serve verified Indian legal and emergency helpline directory data."""
    return HELPLINES


@router.get("/api/legal-aid/states")
def legal_aid_states() -> Any:
    """Serve state-wise SLSA income ceilings and legal aid portal links."""
    return LEGAL_AID_STATES


@router.post("/api/feedback")
def feedback(f: FeedbackIn, authorization: str | None = Header(default=None)) -> dict[str, bool]:
    """Record thumbs-up or thumbs-down feedback for signed-in users."""
    user: Any = user_from_header(authorization)
    if user:
        with db() as c:
            c.execute(
                "INSERT INTO feedback(ts,up,user_id) VALUES(?,?,?)",
                (time.time(), int(f.up), user["id"]),
            )
    return {"ok": True}


@router.get("/api/eval")
def eval_results() -> Any:
    """Expose the latest machine-readable retrieval evaluation summary generated by evaluate.py."""
    if EVAL_PATH.exists():
        try:
            return json.loads(EVAL_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


@router.get("/api/stats")
def stats(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Return corpus statistics and, when signed in, the user's personal query and citation metrics."""
    user: Any = user_from_header(authorization)
    real_acts = {c["act"] for c in CHUNKS if c["act"] != "IPC to BNS Mapping"}
    out: dict[str, Any] = {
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
            "SELECT q,topic,lang,answered FROM queries WHERE user_id=? ORDER BY ts DESC",
            (uid,),
        ).fetchall()
        fb = c.execute(
            "SELECT up, COUNT(*) FROM feedback WHERE user_id=? GROUP BY up",
            (uid,),
        ).fetchall()
        act_rows = c.execute(
            "SELECT act, COUNT(*) FROM cites WHERE user_id=? GROUP BY act ORDER BY COUNT(*) DESC LIMIT 8",
            (uid,),
        ).fetchall()
    fbd = {int(u): n for u, n in fb}
    out.update({
        "total": len(rows),
        "answered": sum(r[3] for r in rows),
        "by_topic": [{"name": k, "value": v} for k, v in Counter(r[1] for r in rows).most_common()],
        "by_lang": [{"name": k, "value": v} for k, v in Counter(r[2] for r in rows).most_common()],
        "by_act": [{"name": a, "value": n} for a, n in act_rows],
        "feedback": {"up": fbd.get(1, 0), "down": fbd.get(0, 0)},
        "recent": [{"q": r[0], "topic": r[1], "lang": r[2]} for r in rows[:8]],
    })
    return out
