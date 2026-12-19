"""Per-question round trips that don't change between questions are cached or overlapped."""

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from app.services.rag_service import RetrievalService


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

    def test_missing_collection_is_never_cached(self):
        client = SimpleNamespace(collection_exists=Mock(side_effect=[False, False, True]))
        service = RetrievalService(graph_driver=SimpleNamespace(), vector_client=client)
        self.assertFalse(service._collection_exists())
        self.assertFalse(service._collection_exists())
        self.assertTrue(service._collection_exists())


class IdentifierOverlapTests(unittest.IsolatedAsyncioTestCase):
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


if __name__ == "__main__":
    unittest.main()
