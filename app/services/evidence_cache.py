"""Bounded, process-local storage for successful retrievals only."""
import hashlib
import json
import time
from collections import OrderedDict

from app.core.config import settings
from app.services.course_service import ReadyCourseContext


def scope_key(context, question, mode):
    if not isinstance(context, ReadyCourseContext) or not context.documents:
        return None
    versions = []
    for doc in context.documents:
        if not doc.task_id or not doc.updated_at:
            return None
        versions.append((doc.upload_id, doc.task_id, str(doc.updated_at), doc.content_hash,
                         doc.graph_status, doc.graph_node_count, doc.graph_edge_count, doc.processed_chunk_count))
    scope = (context.course.id, context.graph_course_ids, versions, question, mode,
             settings.graph_projection_fencing_enabled, settings.retrieval_candidate_limit,
             settings.retrieval_graph_query_expansion,
             settings.embedding_model_name, settings.rerank_model_name)
    return hashlib.sha256(json.dumps(scope).encode()).digest()


class EvidenceCache:
    # Access is synchronous on the API event loop. Store immutable copies so a
    # caller can update its own timings without changing another response.
    def __init__(self, ttl=60, capacity=32):
        self.ttl = ttl
        self.capacity = capacity
        self.entries = OrderedDict()

    def get(self, key):
        if key is None:
            return None
        now = time.monotonic()
        while self.entries and next(iter(self.entries.values()))[0] <= now:
            self.entries.popitem(last=False)
        entry = self.entries.get(key)
        return json.loads(entry[1]) if entry else None

    def put(self, key, context, result, sources, confidence, profile):
        if (key is None or not sources or confidence.get("level") not in ("high", "medium", "low")
                or any(k.endswith("_failed") for k in profile)):
            return
        meta = result["graph_metadata"]
        if (meta.get("fallback_reason") or meta.get("projection_missing")
                or meta.get("candidates", {}).get("fallback_reason")):
            return
        if not all(s.get("document_id") in context.document_ids and s.get("supporting_passage")
                   and s.get("page_number") for s in sources):
            return
        clean = {k: v for k, v in meta.items() if k not in ("timings", "evidence_cache_hit")}
        if "candidates" in clean:
            clean["candidates"] = {k: v for k, v in clean["candidates"].items() if k != "timings"}
        try:
            data = json.dumps([{"graph_context": result["graph_context"], "graph_metadata": clean},
                               sources, confidence], allow_nan=False).encode()
        except (ValueError, TypeError):
            return
        if len(data) <= 256 * 1024:
            self.entries[key] = (time.monotonic() + self.ttl, data)
            self.entries.move_to_end(key)
            while len(self.entries) > self.capacity:
                self.entries.popitem(last=False)


evidence_cache = EvidenceCache()
