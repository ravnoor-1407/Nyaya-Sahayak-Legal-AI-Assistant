# warm_norm_cache.py
# This file deals with "Batch-populating the general legal query normalization cache (norm:: keys) so dev and held-out evaluations run quickly with zero rate-limit waste"

import json
import sys
import time
from pathlib import Path

import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from dotenv import load_dotenv

load_dotenv(BACKEND_DIR / ".env")

from app import languages, llm

BATCH_SIZE = 16


def _batch_normalize(questions: list[str]) -> dict[str, str]:
    """Ask the LLM to apply the exact same general normalization rules to a numbered batch of queries."""
    numbered = "\n".join(f"{i + 1}. {q}" for i, q in enumerate(questions))
    prompt = (
        "You convert citizens' questions about Indian law (in any language, including colloquial "
        "stories) into concise English legal search keywords matching official Indian statute headings.\n"
        "Rules for EVERY item:\n"
        "1. If an item is clearly NOT about Indian law (sports rules, recipes, weather, movies, "
        "coding, travel, shopping, or foreign laws), output EXACTLY: OUT_OF_SCOPE\n"
        "2. Otherwise, output 4 to 12 English legal keywords naming the exact Indian legal concept, "
        "offence or right, and likely Indian Act name/abbreviation (e.g., Bharatiya Nyaya Sanhita BNS, "
        "BNSS, BSA, Constitution of India, Negotiable Instruments Act, Right to Information Act, "
        "Domestic Violence Act, Motor Vehicles Act, Legal Services Authorities Act, Consumer Protection "
        "Act, IT Act, Hindu Marriage Act, POSH, POCSO, Indian Contract Act).\n"
        "3. Do NOT invent or guess section or article numbers unless the user explicitly wrote a number.\n"
        "4. Return ONLY a JSON object mapping the item number string (\"1\", \"2\", ...) to its keyword "
        "string or \"OUT_OF_SCOPE\". No markdown fences, no commentary.\n\n"
        f"{numbered}"
    )
    raw = llm.generate(prompt)
    start = raw.find("{")
    end = raw.rfind("}")
    if start == -1 or end == -1:
        raise ValueError(f"Non-JSON batch response: {raw[:160]}")
    parsed = json.loads(raw[start : end + 1])
    out: dict[str, str] = {}
    for i, q in enumerate(questions):
        val = str(parsed.get(str(i + 1), "")).strip()
        if val:
            out[q] = "OUT_OF_SCOPE" if "OUT_OF_SCOPE" in val.upper() else val[:280]
    return out


def main() -> None:
    """Warm norm:: cache entries for eval.csv, eval_test.csv, and faithfulness queries."""
    unique_qs: list[str] = []
    seen: set[str] = set()
    for csv_file in ("data/eval.csv", "data/eval_test.csv"):
        df = pd.read_csv(BACKEND_DIR / csv_file, dtype=str).fillna("")
        for q in df.question.tolist():
            qt = q.strip()
            if qt and qt not in seen:
                seen.add(qt)
                unique_qs.append(qt)

    missing = [q for q in unique_qs if (languages._NORM_PREFIX + q) not in languages._TR]
    print(f"Unique queries: {len(unique_qs)} | Already cached: {len(unique_qs) - len(missing)} | To normalize: {len(missing)}", flush=True)
    if not missing:
        return

    for start in range(0, len(missing), BATCH_SIZE):
        batch = missing[start : start + BATCH_SIZE]
        for attempt in range(3):
            try:
                mapped = _batch_normalize(batch)
                with languages._TR_LOCK:
                    for q, val in mapped.items():
                        languages._TR[languages._NORM_PREFIX + q] = val
                languages._save_tr_cache()
                done = min(start + BATCH_SIZE, len(missing))
                print(f"  Normalized {done}/{len(missing)} (batch ok: {len(mapped)}/{len(batch)})", flush=True)
                break
            except Exception as exc:
                print(f"  Batch retry {attempt + 1} after error: {str(exc)[:140]}", flush=True)
                time.sleep(2)
        time.sleep(0.5)

    print(f"DONE! Cache now holds {len(languages._TR)} entries.", flush=True)


if __name__ == "__main__":
    main()
