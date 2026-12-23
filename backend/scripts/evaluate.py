# evaluate.py
# This file deals with "Running retrieval accuracy benchmarks (Hit@1, Hit@3, Hit@5, MRR, OOS refusal) with per-language breakdowns for dev and held-out datasets"

import argparse
import json
import os
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd

from app import rag

K = 5
SWITCHES = ("USE_KEYWORD", "USE_SECTION", "USE_TITLE", "USE_MAPPING", "USE_TRANSLATE")


def parse_args() -> argparse.Namespace:
    """Parse CLI flags selecting the evaluation CSV and optional output JSON destination."""
    parser = argparse.ArgumentParser(description="Evaluate NyayaSahayak RAG retrieval accuracy.")
    parser.add_argument(
        "--file",
        default="data/eval.csv",
        help="Path to evaluation CSV relative to backend/ (default: data/eval.csv).",
    )
    parser.add_argument(
        "--out",
        default="",
        help="Output JSON path (defaults to data/eval_results.json for eval.csv, else data/<stem>_results.json).",
    )
    parser.add_argument(
        "--no-save",
        action="store_true",
        help="Print metrics without writing a JSON results file.",
    )
    return parser.parse_args()


def _resolve_out_path(csv_path: str, explicit_out: str) -> Path:
    """Choose a safe output JSON path so held-out benchmarks do not overwrite the main Charter JSON."""
    if explicit_out:
        return Path(explicit_out)
    stem = Path(csv_path).stem
    if stem == "eval":
        return Path("data/eval_results.json")
    return Path(f"data/{stem}_results.json")


def evaluate_dataset(csv_path: str) -> dict[str, Any]:
    """Compute overall and per-language Hit@1/3/5, MRR, and out-of-scope refusal metrics."""
    with open("data/processed/chunks.jsonl", encoding="utf-8") as handle:
        chunks = [json.loads(line) for line in handle if line.strip()]
    have = {(c["act"], c["section"]) for c in chunks}

    df = pd.read_csv(csv_path, dtype=str, encoding="utf-8-sig").fillna("")
    ins = df[df.in_scope == "1"]
    out = df[df.in_scope == "0"]

    has_data = ins.apply(lambda r: (r.expected_act, r.expected_section) in have, axis=1)
    skipped = ins[~has_data]
    ins = ins[has_data]

    hit = {1: 0, 3: 0, 5: 0}
    rr = 0.0
    lang_stats: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"n": 0, "hit1": 0, "hit3": 0, "hit5": 0, "rr": 0.0, "oos_refused": 0, "oos_total": 0}
    )
    fails: list[tuple[str, str, str, int | None, list[str]]] = []

    for _, r in ins.iterrows():
        hits = rag.retrieve(r.question, k=K)
        rank = None
        for i, h in enumerate(hits):
            if h["act"] == r.expected_act and h["section"] == r.expected_section:
                rank = i + 1
                break
        st = lang_stats[r.lang]
        st["n"] += 1
        for k_val in hit:
            if rank and rank <= k_val:
                hit[k_val] += 1
                st[f"hit{k_val}"] += 1
        recip = (1.0 / rank) if rank else 0.0
        rr += recip
        st["rr"] += recip
        if not rank or rank > 3:
            got = [h["act"].split(",")[0] + " " + h["section"] for h in hits[:3]]
            fails.append((r.question, r.expected_act.split(",")[0], r.expected_section, rank, got))

    n = len(ins)
    if n == 0:
        raise SystemExit(f"No valid in-scope questions found in {csv_path}")

    refused = 0
    wrongly_answered: list[tuple[str, str, Any]] = []
    for _, r in out.iterrows():
        q = r.question
        lang = r.lang or "en"
        lang_stats[lang]["oos_total"] += 1
        hits = rag.retrieve(q, k=8)
        has_dense = any(h.get("has_dense", False) for h in hits)
        if not hits:
            refused += 1
            lang_stats[lang]["oos_refused"] += 1
        elif has_dense:
            best = min(h["distance"] for h in hits if h.get("has_dense"))
            if best > rag.MAX_DIST:
                refused += 1
                lang_stats[lang]["oos_refused"] += 1
            else:
                wrongly_answered.append((lang, q, round(best, 3)))
        else:
            lex_ok, top_sim = rag.passes_lexical_guard(q)
            if not lex_ok:
                refused += 1
                lang_stats[lang]["oos_refused"] += 1
            else:
                wrongly_answered.append((lang, q, f"lex={round(top_sim, 3)}"))

    by_lang_hit3: dict[str, float] = {}
    by_lang_detail: dict[str, dict[str, Any]] = {}
    for lang, st in sorted(lang_stats.items()):
        cnt = st["n"]
        by_lang_detail[lang] = {
            "n": cnt,
            "hit1": round(st["hit1"] / cnt, 4) if cnt else None,
            "hit3": round(st["hit3"] / cnt, 4) if cnt else None,
            "hit5": round(st["hit5"] / cnt, 4) if cnt else None,
            "mrr": round(st["rr"] / cnt, 4) if cnt else None,
            "oos_refused": st["oos_refused"],
            "oos_total": st["oos_total"],
        }
        if cnt:
            by_lang_hit3[lang] = round(st["hit3"] / cnt, 3)

    return {
        "dataset": csv_path,
        "n": n,
        "skipped": len(skipped),
        "hit1": round(hit[1] / n, 4),
        "hit3": round(hit[3] / n, 4),
        "hit5": round(hit[5] / n, 4),
        "mrr": round(rr / n, 4),
        "refused": refused,
        "out_total": len(out),
        "max_dist": rag.MAX_DIST,
        "min_lex_sim": rag.MIN_LEX_SIM,
        "by_lang": by_lang_hit3,
        "by_lang_detail": by_lang_detail,
        "date": datetime.now().strftime("%Y-%m-%d"),
        "_fails": fails,
        "_wrongly_answered": wrongly_answered,
    }


def main() -> None:
    """Execute evaluation CLI, print human-readable report, and save JSON summary if requested."""
    args = parse_args()
    result = evaluate_dataset(args.file)
    fails = result.pop("_fails")
    wrongly_answered = result.pop("_wrongly_answered")

    print(f"\n========== RESULTS ({args.file}) ==========")
    print("In-scope questions evaluated:", result["n"])
    print("Skipped (expected section missing from data):", result["skipped"])
    print(f"Hit@1: {100 * result['hit1']:.1f}%")
    print(f"Hit@3: {100 * result['hit3']:.1f}%")
    print(f"Hit@5: {100 * result['hit5']:.1f}%")
    print(f"MRR:   {result['mrr']:.4f}")

    print("\nPer-language breakdown:")
    print(f"  {'lang':<6}{'n':>4}{'Hit@1':>9}{'Hit@3':>9}{'Hit@5':>9}{'MRR':>9}  {'OOS'}")
    for lang, d in result["by_lang_detail"].items():
        if d["n"]:
            print(
                f"  {lang:<6}{d['n']:>4}"
                f"{100 * d['hit1']:>8.1f}%"
                f"{100 * d['hit3']:>8.1f}%"
                f"{100 * d['hit5']:>8.1f}%"
                f"{d['mrr']:>9.4f}  {d['oos_refused']}/{d['oos_total']}"
            )
        else:
            print(f"  {lang:<6}{0:>4}       -        -        -        -  {d['oos_refused']}/{d['oos_total']}")

    print(f"\nOut-of-scope refused: {result['refused']}/{result['out_total']}  (MAX_DIST={result['max_dist']}, MIN_LEX_SIM={result['min_lex_sim']})")
    for lang, q, d in wrongly_answered[:20]:
        print(f"  [{lang}] answered but should refuse: {q} | score={d}")

    print(f"\n========== FAILURES NOT IN TOP 3 ({len(fails)}) ==========")
    for q, act, sec, rank, got in fails[:30]:
        print(f"- {q}\n    expected {act} {sec} | rank {rank} | got {got}")

    full_system = all(os.getenv(s, "1") == "1" for s in SWITCHES)
    if full_system and not args.no_save:
        out_path = _resolve_out_path(args.file, args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("w", encoding="utf-8") as handle:
            json.dump(result, handle, indent=2, ensure_ascii=False)
        print(f"\nSaved {out_path}")
    elif not full_system:
        print("\nAblation run: results NOT saved.")


if __name__ == "__main__":
    main()
