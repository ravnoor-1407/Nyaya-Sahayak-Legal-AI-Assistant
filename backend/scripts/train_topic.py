# train_topic.py
# This file deals with "Training and saving the lightweight TF-IDF + Logistic Regression legal domain/topic classifier (topic_clf.joblib) from processed statutory chunks"

import json
import time
from collections import Counter
from pathlib import Path
from typing import Any, cast

import joblib  # type: ignore[reportMissingTypeStubs]
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
CHUNKS_PATH = DATA_DIR / "processed" / "chunks.jsonl"
MODEL_PATH = DATA_DIR / "topic_clf.joblib"


def load_chunks(path: Path = CHUNKS_PATH) -> tuple[list[str], list[str]]:
    """Load preprocessed statutory chunks and build (feature_text, category) training arrays."""
    with path.open("r", encoding="utf-8") as handle:
        rows: list[dict[str, Any]] = [json.loads(line) for line in handle if line.strip()]
    texts = [f"{r.get('act', '')} {r.get('title', '')} {r.get('text', '')}" for r in rows]
    labels = [str(r["category"]) for r in rows]
    return texts, labels


def build_pipeline() -> Pipeline:
    """Create the TF-IDF bigram + balanced Logistic Regression classification pipeline."""
    return Pipeline(
        [
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True)),
            ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
        ]
    )


def train_and_evaluate(save_model: bool = True) -> dict[str, Any]:
    """Train the topic classifier on an 80/20 split, print evaluation metrics, and optionally save to disk."""
    X, y = load_chunks()
    counts = Counter(y)
    # Only stratify when every category has at least 2 examples so train_test_split cannot crash.
    stratify = y if min(counts.values()) >= 2 else None
    Xtr, Xte, ytr, yte = cast(
        tuple[list[str], list[str], list[str], list[str]],
        train_test_split(X, y, test_size=0.2, random_state=42, stratify=stratify),
    )

    clf = build_pipeline()
    t0 = time.time()
    clf.fit(Xtr, ytr)
    elapsed = time.time() - t0

    preds = cast(list[str], clf.predict(Xte))
    acc = float(accuracy_score(yte, preds))
    print(f"Total chunks: {len(X):,} | Categories ({len(counts)}): {sorted(counts.keys())}")
    print(f"Train: {len(Xtr):,} | Test: {len(Xte):,} | Time: {elapsed:.2f}s | Accuracy: {acc:.4f}\n")
    print(classification_report(yte, preds, digits=4, zero_division=0))

    if save_model:
        joblib.dump(clf, MODEL_PATH)  # type: ignore[reportUnknownMemberType]
        print(f"Model saved to {MODEL_PATH}")

    return {
        "total_chunks": len(X),
        "categories": dict(sorted(counts.items())),
        "train_size": len(Xtr),
        "test_size": len(Xte),
        "accuracy": round(acc, 4),
        "train_seconds": round(elapsed, 2),
    }


def main() -> None:
    """CLI entrypoint to retrain and persist backend/data/topic_clf.joblib."""
    train_and_evaluate(save_model=True)


if __name__ == "__main__":
    main()
