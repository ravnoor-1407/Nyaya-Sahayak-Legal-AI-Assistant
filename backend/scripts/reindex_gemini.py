# reindex_gemini.py
# This file deals with "Resumably re-indexing all processed statutory chunks into ChromaDB using Gemini gemini-embedding-001 (768-dim cosine)"

import json
import os
import sys
import time
from pathlib import Path

import chromadb
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")

from app.embeddings import GEMINI_EMBED_DIM, GEMINI_EMBED_MODEL, embed_gemini_batch

DATA_DIR = BACKEND_DIR / "data"
CHROMA_DIR = DATA_DIR / "chroma"
CHUNKS_FILE = DATA_DIR / "processed" / "chunks.jsonl"
COLLECTION_NAME = os.getenv("TARGET_COLLECTION", "laws_gemini")
BATCH_SIZE = int(os.getenv("EMBED_BATCH_SIZE", "90"))


def build_passage(chunk: dict) -> str:
    """Format a statutory chunk into a rich, token-efficient passage suitable for semantic indexing."""
    return (
        f"{chunk.get('act', '')} {chunk.get('unit', '')} {chunk.get('section', '')} "
        f"{chunk.get('title', '')}. {chunk.get('text', '')[:1200]}"
    )


def main() -> None:
    """Index all missing chunks from chunks.jsonl into the Gemini ChromaDB collection with resume support."""
    if not os.getenv("GEMINI_API_KEY", "").strip():
        raise SystemExit("ERROR: GEMINI_API_KEY not found in backend/.env")

    client = chromadb.PersistentClient(path=str(CHROMA_DIR))
    col = client.get_or_create_collection(
        COLLECTION_NAME,
        metadata={
            "hnsw:space": "cosine",
            "embedding_model": GEMINI_EMBED_MODEL,
            "embedding_dim": GEMINI_EMBED_DIM,
        },
    )

    with CHUNKS_FILE.open("r", encoding="utf-8") as handle:
        chunks = [json.loads(line) for line in handle if line.strip()]
    total = len(chunks)

    existing_ids: set[str] = set()
    try:
        existing_ids = set(col.get(include=[])["ids"])
    except Exception:
        pass

    missing = [i for i in range(total) if f"c{i}" not in existing_ids]
    print(f"Collection '{COLLECTION_NAME}': {len(existing_ids)}/{total} already indexed; {len(missing)} remaining.", flush=True)
    if not missing:
        print("All chunks are already indexed with Gemini embeddings.", flush=True)
        return

    t0 = time.time()
    for start in range(0, len(missing), BATCH_SIZE):
        batch_idx = missing[start : start + BATCH_SIZE]
        batch_chunks = [chunks[i] for i in batch_idx]
        passages = [build_passage(c) for c in batch_chunks]
        embs = embed_gemini_batch(passages, task_type="RETRIEVAL_DOCUMENT")
        col.add(
            ids=[f"c{i}" for i in batch_idx],
            documents=[c["text"] for c in batch_chunks],
            embeddings=embs,
            metadatas=[{k: v for k, v in c.items() if k != "text"} for c in batch_chunks],
        )
        done = len(existing_ids) + min(start + BATCH_SIZE, len(missing))
        elapsed = time.time() - t0
        print(f"  Indexed {done}/{total} ({100 * done / total:.1f}%) in {elapsed:.1f}s", flush=True)
        # Respect Google free-tier 100 items/min quota (override with EMBED_PACE_S=0.5 on paid tier).
        pace_s = float(os.getenv("EMBED_PACE_S", "61"))
        if done < total and pace_s > 0:
            time.sleep(pace_s)

    print(f"DONE! '{COLLECTION_NAME}' now holds {col.count()} {GEMINI_EMBED_DIM}-dim Gemini vectors.", flush=True)


if __name__ == "__main__":
    main()
