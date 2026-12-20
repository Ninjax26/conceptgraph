import asyncio
import json
import unittest
from types import SimpleNamespace as NS
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import FastAPI, HTTPException
from groq import RateLimitError
from pydantic import SecretStr

from app.api.endpoints import public_demo, query
from app.core.config import settings
from app.services.course_service import CourseNotReadyError, ReadyCourseContext
from app.services.evidence_cache import EvidenceCache, scope_key
from app.services.query_profile import profile_query
from app.services.rerank_service import RerankService
from app.services.synthesis_service import GenerationResult, SynthesisService


def context():
    doc = NS(upload_id="doc", task_id="task", updated_at="one", content_hash="a",
             graph_status="GRAPH_READY", graph_node_count=1, graph_edge_count=0,
             processed_chunk_count=1, course_id="course")
    return ReadyCourseContext(NS(id="course", display_name="Course"), (doc,))


CONFIDENCE = dict(level="high", reason="fixture", score=.9, evidence_count=1)
SOURCES = [dict(document_id="doc", page_number=1, supporting_passage="Fact.")]
RESULT = dict(graph_metadata={"timings": {"old": 42}}, graph_context=[], chunks=[{}])


class DeliveryTests(unittest.IsolatedAsyncioTestCase):
    async def test_only_bundled_pdfs_can_be_read(self):
        app = FastAPI()
        app.include_router(public_demo.router)
        with patch.object(settings, "public_sample_course_id", "private-course"):
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
                sample = await client.get("/api/v1/public/sample")
                self.assertEqual(sample.json()["course_name"], "Computing Foundations")
                self.assertNotIn("private-course", sample.text)
                for doc in sample.json()["documents"]:
                    response = await client.get(doc["page_preview_url"], headers={"Range": "bytes=0-4"})
                    self.assertEqual(response.status_code, 206)
                    self.assertEqual(response.content, b"%PDF-")
                for upload_id in ("private-course", "other-upload", "web-foundations.pdf"):
                    r = await client.get(f"/api/v1/public/sample/uploads/{upload_id}/preview")
                    self.assertEqual(r.status_code, 404)

    async def test_cache_rechecks_ready_scope_and_never_caches_answers(self):
        ctx = context()
        request = query.QueryRequest(question="What?", course_id="course")
        generation = AsyncMock(side_effect=[GenerationResult(answer, "groq") for answer in ("first", "second", "third")])
        ready = AsyncMock(side_effect=[ctx, ctx, ctx, CourseNotReadyError("deleted")])
        selected = AsyncMock(return_value=(RESULT, SOURCES, CONFIDENCE))
        with patch.object(query, "evidence_cache", EvidenceCache()), \
             patch.object(query.CourseService, "get_ready_context", ready), \
             patch.object(query, "_select_evidence", selected), \
             patch.object(query, "get_synthesis_service", return_value=NS(synthesize_with_metadata=generation)):
            first = await query.query_conceptgraph(request, None, None)
            second = await query.query_conceptgraph(request, None, None)
            self.assertFalse(first.graph_metadata["evidence_cache_hit"])
            self.assertTrue(second.graph_metadata["evidence_cache_hit"])
            self.assertEqual(second.answer, "second")
            self.assertNotIn("old", second.graph_metadata["timings"])
            ctx.documents[0].task_id = "retry"
            third = await query.query_conceptgraph(request, None, None)
            self.assertFalse(third.graph_metadata["evidence_cache_hit"])
            with self.assertRaises(HTTPException) as error:
                await query.query_conceptgraph(request, None, None)
            self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(selected.await_count, 2)
        self.assertEqual(ready.await_count, 4)
        self.assertEqual(generation.await_count, 3)

    def test_scope_invalidation_and_expiry(self):
        ctx = context()
        key = scope_key(ctx, "q", "two_hop")
        with patch.object(settings, "retrieval_graph_query_expansion", not settings.retrieval_graph_query_expansion):
            self.assertNotEqual(key, scope_key(ctx, "q", "two_hop"))
        self.assertNotEqual(key, scope_key(ctx, "q", "one_hop"))
        self.assertNotEqual(key, scope_key(ctx, "Q", "two_hop"))
        ctx.course.id = "other"
        self.assertNotEqual(key, scope_key(ctx, "q", "two_hop"))
        ctx.course.id = "course"
        ctx.documents[0].updated_at = "corrected"
        self.assertNotEqual(key, scope_key(ctx, "q", "two_hop"))
        cache = EvidenceCache(ttl=0)
        cache.put(key, ctx, RESULT, SOURCES, CONFIDENCE, {})
        self.assertIsNone(cache.get(key))

    def test_refusals_degraded_and_out_of_scope_evidence_are_not_cached(self):
        ctx = context()
        cache = EvidenceCache()
        for meta, sources, profile in [
            ({}, [], {}), ({"projection_missing": True}, SOURCES, {}),
            ({"fallback_reason": "graph_timeout"}, SOURCES, {}),
            ({}, SOURCES, {"supporting_rerank_failed": 1}),
            ({"candidates": {"fallback_reason": "identifier_lookup_unavailable"}}, SOURCES, {}),
            ({}, [dict(SOURCES[0], document_id="stale")], {}),
        ]:
            cache.put(b"k", ctx, dict(RESULT, graph_metadata=meta), sources, CONFIDENCE, profile)
            self.assertIsNone(cache.get(b"k"))

    async def test_stream_and_json_match_after_validation(self):
        app = FastAPI()
        app.include_router(query.router)
        app.dependency_overrides[query.get_postgres_session] = lambda: None
        response = query.QueryResponse(
            answer="Fact [Source 1] and more [Source 1].", sources=SOURCES,
            graph_context=[], graph_metadata={}, confidence=CONFIDENCE,
            generation_metadata=dict(provider_used="groq"))
        with patch.object(query, "query_conceptgraph", AsyncMock(return_value=response)):
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
                data = {"question": "What?", "course_id": "course"}
                plain = await client.post("/api/v1/query", json=data)
                stream = await client.post("/api/v1/query", json=data, headers={"Accept": "application/x-ndjson"})
                events = [json.loads(line) for line in stream.text.splitlines()]
        self.assertEqual(events[0], {"stage": "resolving"})
        self.assertEqual(events[-1], {"done": True})
        self.assertEqual(dict(events[1]["result"], answer="".join(e.get("text", "") for e in events)), plain.json())

    async def test_disconnect_cancels_unfinished_work(self):
        cancelled = asyncio.Event()

        async def wait(req, retrieval, db, notify):
            try:
                notify("ranking")
                await asyncio.Event().wait()
            finally:
                cancelled.set()

        with patch.object(query, "query_conceptgraph", wait):
            stream = query.stream_query(None, None, None)
            await anext(stream)
            await anext(stream)
            await stream.aclose()
            self.assertTrue(cancelled.is_set())

    async def test_no_draft_or_success_on_error(self):
        with patch.object(query, "query_conceptgraph", AsyncMock(side_effect=HTTPException(409, "not ready"))):
            events = [json.loads(line) async for line in query.stream_query(None, None, None)]
        self.assertEqual(events, [{"stage": "resolving"}, {"error": "not ready", "status": 409}])

    async def test_lifespan_pool_and_attempts(self):
        service = RerankService()
        client = httpx.AsyncClient(transport=httpx.MockTransport(
            lambda request: httpx.Response(200, json={"results": [{"index": 0, "relevance_score": .9}]})))
        with patch("app.services.rerank_service.httpx.AsyncClient", return_value=client) as factory, \
             patch.object(settings, "cohere_api_key", SecretStr("fixture")), \
             patch.object(settings, "shared_provider_limits_enabled", False), \
             profile_query() as profile:
            async with service.connection_pool():
                for _ in range(2):
                    await service._score_with_cohere("TLS", [{"text": "TLS protects messages.", "metadata": {}}])
                    self.assertFalse(client.is_closed)
            factory.assert_called_once()
            self.assertTrue(client.is_closed)
            self.assertIsNone(service._client)
            self.assertEqual(profile["cohere_attempts"], 2)
            self.assertIn("cohere_budget_ms", profile)
            self.assertIn("cohere_call_ms", profile)

    async def test_vendor_throttling_records_only_numeric_hints(self):
        response = httpx.Response(429, request=httpx.Request("POST", "https://example.invalid"),
                                  headers={"retry-after": "8", "x-ratelimit-remaining-tokens": "0",
                                           "x-ratelimit-remaining-requests": "secret"})
        error = RateLimitError("throttled", response=response, body=None)
        with patch("app.services.synthesis_service.provider_circuit_breaker"), \
             patch.object(settings, "groq_api_key", "fixture"), \
             patch.object(settings, "gemini_api_key", "fixture"), \
             patch("app.services.synthesis_service.observe_provider_call", AsyncMock(side_effect=[error, "fallback"])), \
             patch.object(SynthesisService, "_prompt_character_count", return_value=1), profile_query() as profile:
            result = await SynthesisService()._synthesize_with_failover_metadata("q", [], SOURCES)
        self.assertTrue(result.failover_used)
        self.assertEqual(profile["groq_vendor_429"], 1)
        self.assertEqual(profile["groq_retry_after_ms"], 8000)
        self.assertEqual(profile["groq_remaining_tokens"], 0)
        self.assertNotIn("secret", str(profile))
