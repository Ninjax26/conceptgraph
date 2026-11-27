import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from app.services.citation_service import prepare_evidence
from app.services.graph_evidence import (
    MAX_PREREQUISITE_CONCEPTS,
    prerequisite_sources,
    score_graph_prerequisites,
    wants_prerequisites,
)
from app.services.rag_service import RetrievalService


def _node(node_id, name, chunk="c-1", extra=()):
    return {"id": node_id, "name": name, "source_chunk_id": chunk, "source_chunk_ids": list(extra)}


def _chunk(chunk_id, text, page, *, score=0.6, rerank=None, prerequisite=None, upload="u-1"):
    chunk = {
        "id": f"point-{chunk_id}",
        "score": score,
        "text": text,
        "metadata": {"chunk_id": chunk_id, "upload_id": upload, "document_name": "ml.pdf",
                     "page_number": page, "section_heading": "Lesson"},
    }
    if rerank is not None:
        chunk["rerank_score"] = rerank
    if prerequisite is not None:
        chunk["graph_prerequisite"] = prerequisite
    return chunk


class PrerequisiteIntentTests(unittest.TestCase):
    def test_detects_prerequisite_questions(self):
        for question in (
            "What should I study before backpropagation?",
            "Summarise every prerequisite for schema design.",
            "What foundational topic comes two steps earlier?",
            "What do I need to know ahead of routing?",
        ):
            with self.subTest(question=question):
                self.assertTrue(wants_prerequisites(question))

    def test_ordinary_questions_are_unchanged(self):
        for question in (
            "What does the learning rate control?",
            "What does first normal form require?",
            "Which fields are required in an HTTP request?",
        ):
            with self.subTest(question=question):
                self.assertFalse(wants_prerequisites(question))


class PrerequisiteSourceTests(unittest.TestCase):
    def test_collects_one_and_two_hop_nodes_with_their_chunks(self):
        concepts = [{
            "concept": _node("bp", "Backpropagation"),
            "one_hop_prerequisites": [_node("gd", "Gradient Descent", "c-gd", ["c-gd", "c-gd2"])],
            "two_hop_prerequisites": [_node("d", "Derivatives", "c-d")],
        }]
        self.assertEqual(prerequisite_sources(concepts), [
            {"name": "Gradient Descent", "hop": 1, "chunk_ids": ["c-gd", "c-gd2"]},
            {"name": "Derivatives", "hop": 2, "chunk_ids": ["c-d"]},
        ])

    def test_keeps_the_shortest_hop_and_skips_nodes_without_provenance(self):
        concepts = [
            {"two_hop_prerequisites": [_node("x", "X", "c-x")]},
            {"one_hop_prerequisites": [_node("x", "X", "c-x"), {"id": "y", "name": "Y"}]},
        ]
        self.assertEqual(prerequisite_sources(concepts), [{"name": "X", "hop": 1, "chunk_ids": ["c-x"]}])

    def test_only_expands_anchors_the_question_names(self):
        concepts = [
            {"concept": _node("cdn", "Content Delivery Networks"),
             "one_hop_prerequisites": [_node("r", "Routing", "c-r")]},
            {"concept": _node("norm", "Normalization"),  # matched only via a description word
             "one_hop_prerequisites": [_node("k", "Primary and Foreign Keys", "c-k")]},
        ]
        question = "What do I need to understand before content delivery networks?"
        self.assertEqual([item["name"] for item in prerequisite_sources(concepts, question)], ["Routing"])

    def test_bounds_the_number_of_concepts(self):
        nodes = [_node(f"n{i}", f"Concept {i}", f"c-{i}") for i in range(10)]
        self.assertEqual(len(prerequisite_sources([{"one_hop_prerequisites": nodes}])),
                         MAX_PREREQUISITE_CONCEPTS)


class ScoreGraphPrerequisiteTests(unittest.TestCase):
    def test_scores_each_passage_against_its_own_concept(self):
        gd = _chunk("c-gd", "Gradient descent moves parameters...", 3,
                    prerequisite={"name": "Gradient Descent", "hop": 1})
        der = _chunk("c-d", "A derivative measures...", 2, prerequisite={"name": "Derivatives", "hop": 2})
        reranker = SimpleNamespace(rerank=AsyncMock(side_effect=lambda q, chunks: [dict(c, rerank_score=4.0) for c in chunks]))

        scored = asyncio.run(score_graph_prerequisites(reranker, "What comes before backpropagation?", [gd, der]))

        self.assertEqual([call.args[0] for call in reranker.rerank.await_args_list], ["Gradient Descent", "Derivatives"])
        self.assertTrue(all(chunk["supporting_evidence"] is True for chunk in scored))
        self.assertEqual(len(scored), 2)

    def test_ignores_non_prerequisite_questions(self):
        reranker = SimpleNamespace(rerank=AsyncMock())
        chunk = _chunk("c", "text", 1, prerequisite={"name": "X", "hop": 1})
        self.assertEqual(asyncio.run(score_graph_prerequisites(reranker, "What is X?", [chunk])), [])
        reranker.rerank.assert_not_awaited()

    def test_drops_hosted_supporting_windows_and_survives_failures(self):
        chunk = _chunk("c", "text", 1, prerequisite={"name": "X", "hop": 1})
        reranker = SimpleNamespace(rerank=AsyncMock(return_value=[
            dict(chunk, rerank_score=2.0), dict(chunk, rerank_score=9.0, supporting_evidence=True),
        ]))
        scored = asyncio.run(score_graph_prerequisites(reranker, "What comes before Y?", [chunk]))
        self.assertEqual([c["rerank_score"] for c in scored], [2.0])

        failing = SimpleNamespace(rerank=AsyncMock(side_effect=RuntimeError("provider down")))
        self.assertEqual(asyncio.run(score_graph_prerequisites(failing, "What comes before Y?", [chunk])), [])


class EvidenceAdmissionTests(unittest.TestCase):
    question = "What should I study right before backpropagation?"

    def test_graph_prerequisite_is_cited_alongside_primary_evidence(self):
        primary = _chunk("c-bp", "Backpropagation passes an error signal backward...", 4, score=0.7, rerank=3.0)
        support = _chunk("c-gd", "Gradient descent moves parameters opposite to the loss increase.", 3,
                         score=0.1, rerank=5.0, prerequisite={"name": "Gradient Descent", "hop": 1})
        support["supporting_evidence"] = True

        sources, _ = prepare_evidence(self.question, [primary, support])

        self.assertEqual(sorted(source["page_number"] for source in sources), [3, 4])

    def test_graph_prerequisite_cannot_unlock_a_refusal(self):
        weak = _chunk("c-x", "Unrelated passage.", 6, score=0.05, rerank=-9.0)
        support = _chunk("c-gd", "Gradient descent moves parameters.", 3, score=0.1, rerank=5.0,
                         prerequisite={"name": "Gradient Descent", "hop": 1})
        support["supporting_evidence"] = True

        sources, confidence = prepare_evidence(self.question, [weak, support])

        self.assertEqual(sources, [])
        self.assertEqual(confidence["level"], "insufficient")

    def test_passage_that_does_not_teach_the_concept_is_rejected(self):
        primary = _chunk("c-bp", "Backpropagation passes an error signal backward...", 4, score=0.7, rerank=3.0)
        mislinked = _chunk("c-z", "Backups should be rehearsed.", 6, score=0.05, rerank=-8.0,
                           prerequisite={"name": "Gradient Descent", "hop": 1})
        mislinked["supporting_evidence"] = True

        sources, _ = prepare_evidence(self.question, [primary, mislinked])

        self.assertEqual([source["page_number"] for source in sources], [4])


class FetchPrerequisiteChunkTests(unittest.TestCase):
    def test_fetches_by_chunk_identity_within_course_scope(self):
        point = SimpleNamespace(id="p1", score=None, payload={"chunk_id": "c-gd", "upload_id": "u-1", "text": "GD"})
        vector_client = MagicMock()
        vector_client.scroll.return_value = ([point], None)
        service = RetrievalService(graph_driver=MagicMock(), vector_client=vector_client)

        chunks = service.fetch_prerequisite_chunks(
            [{"name": "Gradient Descent", "hop": 1, "chunk_ids": ["c-gd"]}], ["u-1"],
        )

        self.assertEqual(chunks[0]["graph_prerequisite"], {"name": "Gradient Descent", "hop": 1})
        conditions = vector_client.scroll.call_args.kwargs["scroll_filter"].must
        keys = {getattr(condition, "key", None) for condition in conditions}
        self.assertIn("chunk_id", keys)
        self.assertIn("upload_id", keys)

    def test_no_prerequisites_means_no_lookup(self):
        vector_client = MagicMock()
        service = RetrievalService(graph_driver=MagicMock(), vector_client=vector_client)
        self.assertEqual(service.fetch_prerequisite_chunks([], ["u-1"]), [])
        vector_client.scroll.assert_not_called()


if __name__ == "__main__":
    unittest.main()
