# eval_ocr.py
# This file deals with "Reproducible Vision OCR and document risk-classification accuracy checks across the 5 demo_test_cases photos"

import asyncio
import io
import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from dotenv import load_dotenv

load_dotenv(BACKEND_DIR / ".env")

from app.routers.scanner_routes import analyze_document_file
from fastapi import UploadFile
from types import SimpleNamespace

DEMO_DIR = REPO_ROOT / "demo_test_cases"

OCR_CASES: list[dict[str, Any]] = [
    {"file": "1_police_summons_bnss35.jpg", "expect_legal": True, "expect_status": "danger"},
    {"file": "2_cheque_bounce_notice_sec138.jpg", "expect_legal": True, "expect_status": "danger"},
    {"file": "3_unfair_tenancy_agreement.jpg", "expect_legal": True, "expect_status": None},
    {"file": "4_safe_settlement_noc.jpg", "expect_legal": True, "expect_status": "safe"},
    {"file": "5_non_legal_assignment.jpg", "expect_legal": False, "expect_status": None},
]


def _fake_request() -> Any:
    """Provide a minimal request object satisfying the scanner rate limiter during offline CLI checks."""
    return SimpleNamespace(headers={"x-forwarded-for": "127.0.0.1"}, client=SimpleNamespace(host="127.0.0.1"))


async def main() -> None:
    """Run all 5 demo document images through the real Vision OCR + risk analyzer pipeline."""
    results: list[dict[str, Any]] = []
    passed = 0

    for case in OCR_CASES:
        path = DEMO_DIR / case["file"]
        if not path.exists():
            print(f"[SKIP] Missing {path}")
            continue
        raw_bytes = path.read_bytes()
        upload = UploadFile(filename=case["file"], file=io.BytesIO(raw_bytes))
        res = await analyze_document_file(_fake_request(), file=upload, lang="en")
        got_legal = bool(res.get("is_legal_document", False))
        got_status = res.get("risk_status")
        ok = (got_legal == case["expect_legal"]) and (
            case["expect_status"] is None or got_status == case["expect_status"]
        )
        passed += int(ok)
        print(
            f"[{'PASS' if ok else 'FAIL'}] {case['file']} | legal={got_legal} (exp {case['expect_legal']}) "
            f"| status={got_status} (exp {case['expect_status']}) | err={res.get('error')}"
        )
        results.append({
            "file": case["file"],
            "passed": ok,
            "got_legal": got_legal,
            "expect_legal": case["expect_legal"],
            "got_status": got_status,
            "expect_status": case["expect_status"],
            "risk_level": res.get("risk_level"),
            "error": res.get("error"),
        })

    out = {
        "date": datetime.now().strftime("%Y-%m-%d"),
        "passed": passed,
        "total": len(results),
        "cases": results,
    }
    out_path = BACKEND_DIR / "data" / "ocr_eval_results.json"
    out_path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"\nOCR Evaluation: {passed}/{len(results)} passed -> saved {out_path}")


if __name__ == "__main__":
    asyncio.run(main())
