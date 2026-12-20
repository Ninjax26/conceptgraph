"""Per-question round trips that don't change between questions are cached or overlapped."""

import asyncio
import threading
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from app.services.rag_service import RetrievalService, UnexpectedResponse


def _context(task="t1", nodes=3):
    document = SimpleNamespace(upload_id="u1", task_id=task, graph_node_count=nodes, graph_edge_count=2, updated_at="2026-12-01")
    return SimpleNamespace(document_ids=["u1"], graph_course_ids=["course"], graph_status="GRAPH_READY", documents=(document,))


def _service():
    session = AsyncMock()
    session.__aenter__.return_value = session
    result = AsyncMock()
    result.__aiter__.return_value = iter([])
    session.run.return_value = result
    service = RetrievalService(graph_driver=SimpleNamespace(session=Mock(return_value=session)), vector_client=SimpleNamespace())
    service._fetch_course_graph = AsyncMock(return_value=[])
    service._fetch_graph_totals = AsyncMock(return_value={"total_nodes": 3, "total_edges": 2})
    return service


class GraphReadCacheTests(unittest.IsolatedAsyncioTestCase):
    async def test_totals_and_course_graph_are_read_once_per_graph_version(self):
        service = _service()
        for _ in range(3):
            await service.execute_graph_retrieval("Question", _context())
        service._fetch_graph_totals.assert_awaited_once()
        service._fetch_course_graph.assert_awaited_once()

    async def test_a_changed_upload_invalidates_the_cached_reads(self):
        service = _service()
        await service.execute_graph_retrieval("Question", _context(task="t1"))
        await service.execute_graph_retrieval("Question", _context(task="t2"))
        await service.execute_graph_retrieval("Question", _context(task="t2", nodes=5))
        self.assertEqual(service._fetch_graph_totals.await_count, 3)


class CollectionCheckTests(unittest.TestCase):
    def test_existing_collection_is_confirmed_once_per_interval(self):
        client = SimpleNamespace(collection_exists=Mock(return_value=True))
        service = RetrievalService(graph_driver=SimpleNamespace(), vector_client=client)
        for _ in range(5):
            self.assertTrue(service._collection_exists())
        client.collection_exists.assert_called_once()

    def test_collection_disappearing_invalidates_both_search_paths(self):
        for method in ("query_points", "search"):
            with self.subTest(method=method):
                client = SimpleNamespace(collection_exists=Mock(side_effect=[True, False]))
                missing = UnexpectedResponse(404, "Not Found", b"Collection missing", {})
                setattr(client, method, Mock(side_effect=missing))
                service = RetrievalService(graph_driver=SimpleNamespace(), vector_client=client)
                service._embedding_model = Mock()
                self.assertEqual(service.search_qdrant("question", [], [], ["u1"]), [])
                self.assertFalse(service._collection_exists())
                self.assertEqual(client.collection_exists.call_count, 2)

    def test_missing_collection_is_never_cached(self):
        client = SimpleNamespace(collection_exists=Mock(side_effect=[False, False, True]))
        service = RetrievalService(graph_driver=SimpleNamespace(), vector_client=client)
        self.assertFalse(service._collection_exists())
        self.assertFalse(service._collection_exists())
        self.assertTrue(service._collection_exists())


class IdentifierOverlapTests(unittest.IsolatedAsyncioTestCase):
    @patch("app.services.rag_service.settings.retrieval_graph_query_expansion", True)
    async def test_graph_failure_reuses_completed_identifier_lookup(self):
        service = _service()
        finished = asyncio.Event()
        loop = asyncio.get_running_loop()
        lookup_result = ([], ["PMP-104"], None, 1.0)

        def lookup(*_):
            loop.call_soon_threadsafe(finished.set)
            return lookup_result

        async def graph(**_):
            await finished.wait()
            raise RuntimeError("graph unavailable")

        service.lookup_identifiers = Mock(side_effect=lookup)
        service.execute_graph_retrieval = graph
        service.search_qdrant = Mock(return_value=[])
        with self.assertLogs(level="WARNING"):
            result = await service.retrieve("What is PMP-104?", _context())
        service.lookup_identifiers.assert_called_once()
        self.assertEqual(service.search_qdrant.call_args.kwargs["identifier_lookup"], lookup_result)
        self.assertEqual(result["graph_metadata"]["fallback_reason"], "graph_unavailable")
        self.assertEqual(result["graph_metadata"]["retrieval_mode"], "vector_only")

    @patch("app.services.rag_service.settings.retrieval_graph_query_expansion", True)
    async def test_identifier_lookup_starts_before_graph_retrieval_finishes(self):
        events = []
        service = RetrievalService(graph_driver=SimpleNamespace(), vector_client=SimpleNamespace())

        def lookup(*_):
            events.append("identifier")
            return ([], [], None, 0.0)

        async def graph(**_):
            await asyncio.sleep(0.05)
            events.append("graph_done")
            return SimpleNamespace(concepts=[], one_hop_prerequisite_names=[], two_hop_prerequisite_names=[],
                                   cypher="", metadata={})
        service.lookup_identifiers = lookup
        service.execute_graph_retrieval = graph
        service.search_qdrant = Mock(return_value=[])
        await service.retrieve("What is PMP-104?", _context(), retrieval_mode="one_hop")
        self.assertEqual(events, ["identifier", "graph_done"])
        self.assertEqual(service.search_qdrant.call_args.kwargs["identifier_lookup"], ([], [], None, 0.0))


class ParallelSearchTests(unittest.IsolatedAsyncioTestCase):
    async def _run(self, expansion):
        events = []
        service = RetrievalService(graph_driver=SimpleNamespace(), vector_client=SimpleNamespace())

        def search(question, one_hop, two_hop, *args, **kwargs):
            events.append(("search", tuple(one_hop)))
            return []

        async def graph(**_):
            await asyncio.sleep(0.05)
            events.append(("graph_done", ()))
            return SimpleNamespace(concepts=[], one_hop_prerequisite_names=["Routing"], two_hop_prerequisite_names=[],
                                   cypher="", metadata={})
        service.lookup_identifiers = lambda *_: ([], [], None, 0.0)
        service.execute_graph_retrieval = graph
        service.search_qdrant = search
        with patch("app.services.rag_service.settings.retrieval_graph_query_expansion", expansion), \
             patch("app.services.rag_service.settings.embedding_provider", "local"):
            result = await service.retrieve("What is a CDN?", _context(), retrieval_mode="one_hop")
            timing = result["graph_metadata"]["timings"]
            self.assertGreaterEqual(timing["vector_ms"], timing["search_wall_ms"])
            self.assertEqual(timing["graph_vector_overlap_ms"] > 0, not expansion)
        return events

    async def test_without_expansion_search_overlaps_graph_and_uses_the_plain_question(self):
        self.assertEqual(await self._run(False), [("search", ()), ("graph_done", ())])

    async def test_with_expansion_search_waits_for_prerequisite_names(self):
        self.assertEqual(await self._run(True), [("graph_done", ()), ("search", ("Routing",))])

    @patch("app.services.rag_service.settings.retrieval_graph_query_expansion", False)
    @patch("app.services.rag_service.settings.embedding_provider", "qdrant_cloud")
    async def test_graph_timeout_reuses_reserved_scoped_search(self):
        service = _service()
        service.execute_graph_retrieval = AsyncMock(side_effect=TimeoutError())
        service.search_qdrant = Mock(return_value=[{"text": "scoped"}])
        with patch("app.services.rag_service.reserve_provider_request", new_callable=AsyncMock) as reserve, \
             patch("app.services.rag_service.settings.graph_projection_fencing_enabled", True), \
             self.assertLogs(level="WARNING"):
            result = await service.retrieve("HTTP", _context())
        reserve.assert_awaited_once()
        service.search_qdrant.assert_called_once()
        self.assertEqual(service.search_qdrant.call_args.kwargs["document_tasks"], {"u1": "t1"})
        self.assertEqual(result["chunks"], [{"text": "scoped"}])
        self.assertEqual(result["graph_metadata"]["fallback_reason"], "graph_timeout")

    @patch("app.services.rag_service.settings.retrieval_graph_query_expansion", False)
    @patch("app.services.rag_service.settings.embedding_provider", "local")
    async def test_cancelled_graph_wait_drains_inflight_search(self):
        service = _service()
        started = asyncio.Event()
        release = threading.Event()
        finished = threading.Event()
        loop = asyncio.get_running_loop()

        def search(*args, **kwargs):
            loop.call_soon_threadsafe(started.set)
            release.wait(3)
            finished.set()
            return []

        async def graph(**kwargs):
            await asyncio.Event().wait()

        service.search_qdrant = search
        service.execute_graph_retrieval = graph
        task = asyncio.create_task(service.retrieve("HTTP", _context()))
        try:
            await asyncio.wait_for(started.wait(), timeout=2)
            task.cancel()
            await asyncio.sleep(.01)
            self.assertFalse(task.done())
        finally:
            release.set()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertTrue(finished.is_set())


if __name__ == "__main__":
    unittest.main()


class GraphProfileTests(unittest.IsolatedAsyncioTestCase):
    async def test_graph_steps_are_timed_and_totals_use_their_own_session(self):
        from app.services.query_profile import profile_query
        opened = []

        class Result:
            def __init__(self, rows):
                self.rows = rows

            def __aiter__(self):
                async def gen():
                    for row in self.rows:
                        yield row
                return gen()

        class Session:
            async def __aenter__(self):
                opened.append(self)
                return self

            async def __aexit__(self, *exc):
                return False

            async def run(self, cypher, parameters=None, **kwargs):
                if "RETURN DISTINCT concept.id AS id" in cypher:
                    return Result([{"id": "r", "name": "Routing"}])
                return Result([])

        service = RetrievalService(graph_driver=SimpleNamespace(session=lambda *a, **k: Session()), vector_client=SimpleNamespace())
        service._fetch_graph_totals = AsyncMock(return_value={"total_nodes": 1, "total_edges": 0})
        with profile_query() as values:
            await service.execute_graph_retrieval("How does routing work?", _context())
        self.assertEqual(len(opened), 2)
        for key in ("graph_session_open_ms", "graph_concept_names_ms", "graph_expansion_ms", "graph_totals_ms"):
            self.assertIn(key, values)
        self.assertEqual(values["graph_names_miss"], 1)
        with profile_query() as values:
            await service.execute_graph_retrieval("How does routing work?", _context())
        self.assertNotIn("graph_names_miss", values)
        self.assertNotIn("graph_totals_miss", values)
