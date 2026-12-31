"""Same questions, same candidates: the full-size ranker against the 8-bit backup.

Retrieval is vector-only with local models. No hosted calls.

    python scripts/fetch_backup_ranker.py models/backup-ranker
    python scripts/evaluate_backup_ranker.py models/backup-ranker
"""

import sys, json, asyncio, os, tempfile, warnings

warnings.filterwarnings("ignore")
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
BACKUP = Path(sys.argv[1]).resolve()
os.chdir(ROOT)
from pathlib import Path
from types import SimpleNamespace
from app.core.config import settings

settings.embedding_provider = settings.rerank_provider = "local"
settings.embedding_model_name = "sentence-transformers/all-MiniLM-L6-v2"
from qdrant_client import QdrantClient
from sentence_transformers import SentenceTransformer, CrossEncoder
from app.services.parser_service import ParserService
from app.services.ingestion_service import IngestionService
from app.services.rag_service import RetrievalService
from app.services.rerank_service import RerankService
from app.services.citation_service import prepare_evidence
from app.services.backup_ranker import BackupRanker
from scripts.build_sample_course import build_course
from unittest.mock import Mock

emb = SentenceTransformer(settings.embedding_model_name, device="cpu")
full = RerankService()
full._model = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2", device="cpu")
small = RerankService()
small._model = BackupRanker(BACKUP)
SETS = [
    ("public/sample/course.json", "questions-multidoc.json"),
    ("public/sample/course.json", "questions-computing-holdout-v1.json"),
    ("evaluation/course-graph-dependent.json", "questions-graph-dependent.json"),
    ("evaluation/course-frozen-v1.json", "questions-frozen-v1.json"),
    ("evaluation/course-frozen-v1.json", "questions-frozen-holdout-v1.json"),
]
import time

CPU = []
_p = small._model.predict


def timed(pairs):
    c = time.process_time()
    o = _p(pairs)
    CPU.append((len(pairs), time.process_time() - c))
    return o


small._model.predict = timed


async def main():
    tot = dict(n=0, same=0, sup=0, f_ok=0, s_ok=0, uns=0, f_ref=0, s_ref=0)
    for course, qs in SETS:
        c = json.loads(Path(course).read_text())
        d = Path(tempfile.mkdtemp())
        pdf = Path("public/sample") if course.startswith("public") else d
        if pdf is d:
            build_course(Path(course), d, manifest=Path(course).name)
        v = QdrantClient(":memory:")
        ing = IngestionService(Mock(), v)
        r = RetrievalService(graph_driver=Mock(), vector_client=v)
        ing._embedding_model = r._embedding_model = emb
        ids = []
        for i, doc in enumerate(c["documents"]):
            P = ParserService(ocr_enabled=False)
            ids.append(f"u{i}")
            ing.upsert_chunks_to_qdrant(
                P.chunk_pages(P.extract_pages_from_bytes((pdf / doc["filename"]).read_bytes()), "c", f"u{i}", doc["filename"])
            )
        ctx = SimpleNamespace(document_ids=ids, graph_course_ids=["c"], graph_status="GRAPH_PARTIAL")
        for q in json.loads(Path("evaluation", qs).read_text())["questions"]:
            found = await r.retrieve(q["question"], ctx, retrieval_mode="vector_only")
            out = []
            for svc in (full, small):
                src, conf = prepare_evidence(q["question"], await svc.rerank(q["question"], found["chunks"]))
                out.append([(s["document_name"], s["page_number"]) for s in src])
            tot["n"] += 1
            same = set(out[0]) == set(out[1])
            tot["same"] += same
            refuse = (
                q.get("should_refuse")
                or q.get("unsupported")
                or not (q.get("expected_sources") or q.get("sources") or q.get("expected_pages"))
            )
            want = {
                (x.get("document") or x.get("document_name") or x.get("filename"), x.get("page") or x.get("page_number"))
                for x in (q.get("expected_sources") or q.get("sources") or q.get("expected_pages") or [])
                if isinstance(x, dict)
            }
            if refuse:
                tot["uns"] += 1
                tot["f_ref"] += not out[0]
                tot["s_ref"] += not out[1]
            else:
                tot["sup"] += 1
                tot["f_ok"] += want <= set(out[0])
                tot["s_ok"] += want <= set(out[1])
            if not same:
                print(qs, q["id"], "refuse" if refuse else sorted(want), "\n   full", out[0], "\n   8bit", out[1])
    print(tot)
    q = sorted(x[1] for x in CPU)
    print(
        "calls",
        len(q),
        "median pairs",
        sorted(x[0] for x in CPU)[len(q) // 2],
        "cpu s per call median",
        round(q[len(q) // 2], 3),
        "max",
        round(q[-1], 3),
    )


asyncio.run(main())
