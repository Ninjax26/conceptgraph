"""Choosing which concepts a question is about (graph anchors)."""

import json
from pathlib import Path
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from app.services.concept_matching import select_anchors, stems
from app.services.rag_service import RetrievalService

NAMES = ["Learning Path", "Gradient Descent", "Primary and Foreign Keys", "Routing", "Content Delivery Networks",
         "Reaction Rate", "Interest Rates", "Chemical Equilibrium", "Equilibrium Price", "Cell Membrane",
         "HTTP", "HTTP Caching", "HTTPS", "Rate Limits", "Supply and Demand", "Catalysts", "Diffusion"]
CONCEPTS = [(name.lower().replace(" ", "-"), name) for name in NAMES]


def anchors(question):
    return [anchor.name for anchor in select_anchors(question, CONCEPTS)]


class StemTests(unittest.TestCase):
    def test_inflections_meet_and_acronyms_stay_whole(self):
        for left, right in [("rate", "rates"), ("router", "routing"), ("cache", "caching"), ("retry", "retries"),
                            ("addresses", "addressing"), ("networks", "network")]:
            self.assertEqual(stems(left), stems(right), (left, right))
        self.assertEqual(stems("HTTPS TLS"), ["https", "tls"])
        self.assertNotEqual(stems("HTTPS"), stems("HTTP"))


class AnchorSelectionTests(unittest.TestCase):
    def test_acronyms_in_lowercase_and_mixed_case(self):
        for wording in ("What is https?", "How does Https work?", "TLS before https?"):
            self.assertEqual(anchors(wording), ["HTTPS"])
        self.assertEqual(anchors("What is http?"), ["HTTP"])
        self.assertFalse(select_anchors("Explain https", [("h", "HTTP")]))

    def test_explicit_comparison_keeps_an_independent_mention(self):
        for question in ("HTTP caching compared with HTTP", "Compare HTTP and HTTP caching"):
            self.assertEqual(anchors(question), ["HTTP Caching", "HTTP"])
        self.assertEqual(anchors("HTTP caching vs HTTP caching"), ["HTTP Caching"])
        names = [("s", "Supply"), ("sd", "Supply and Demand")]
        self.assertEqual([a.name for a in select_anchors("Supply and demand", names)], ["Supply and Demand"])

    def test_partial_match_needs_different_words(self):
        self.assertFalse(select_anchors("What is rate?", [("r", "Rate and Rate Changes")]))

    def test_all_labelled_anchor_fixtures(self):
        root = Path(__file__).resolve().parents[1] / "evaluation"
        for suffix, course in (("cmp", "course"), ("frozen", "course-frozen-v1")):
            docs = json.loads((root / f"{course}.json").read_text())["documents"]
            names = [(p["title"], p["title"]) for doc in docs for p in doc["pages"]]
            cases = json.loads((root / f"questions-anchor-holdout-{suffix}-v1.json").read_text())["questions"]
            self.assertEqual(len(cases), 7)
            for case in cases:
                with self.subTest(question=case["id"]):
                    matches = [item.name for item in select_anchors(case["question"], names)]
                    self.assertCountEqual(matches, case["expected_anchors"])

    def test_shared_words_do_not_match_the_other_concept(self):
        self.assertEqual(anchors("How does a central bank raising interest rates affect borrowing?"), ["Interest Rates"])
        self.assertEqual(anchors("Besides temperature, what increases the rate of a chemical reaction?"), ["Reaction Rate"])
        self.assertEqual(anchors("How do rate limits treat expensive operations?"), ["Rate Limits"])

    def test_longer_name_absorbs_a_shorter_one_inside_it(self):
        self.assertEqual(anchors("What does an ETag let HTTP caching avoid?"), ["HTTP Caching"])
        self.assertEqual(anchors("What should I learn before HTTPS?"), ["HTTPS"])

    def test_descriptions_and_generic_words_never_anchor(self):
        self.assertEqual(anchors("Who won the 2018 FIFA World Cup?"), [])
        self.assertEqual(anchors("What does the learning rate control in gradient descent?"), ["Gradient Descent"])
        self.assertEqual(anchors("Why does a red blood cell placed in pure water swell?"), [])

    def test_partial_match_needs_two_distinctive_words(self):
        self.assertEqual(anchors("What guarantee does a foreign key provide?"), ["Primary and Foreign Keys"])
        self.assertEqual(anchors("How does a router choose which table entry to use?"), ["Routing"])

    def test_several_named_concepts_are_all_kept(self):
        self.assertEqual(set(anchors("How do diffusion and reaction rate each respond to temperature?")),
                         {"Diffusion", "Reaction Rate"})


class AnchoredRetrievalTests(unittest.IsolatedAsyncioTestCase):
    def _service(self, names, records):
        calls = []

        class Result:
            def __init__(self, rows):
                self.rows = rows

            def __aiter__(self):
                async def gen():
                    for row in self.rows:
                        yield row
                return gen()

        async def run(cypher, parameters=None, **kwargs):
            calls.append((cypher, parameters or kwargs))
            if "RETURN DISTINCT concept.id AS id" in cypher:
                return Result([{"id": concept_id, "name": name} for concept_id, name in names])
            return Result(records)
        session = AsyncMock()
        session.__aenter__.return_value = session
        session.run = run
        service = RetrievalService(graph_driver=SimpleNamespace(session=Mock(return_value=session)), vector_client=SimpleNamespace())
        service._fetch_course_graph = AsyncMock(return_value=[])
        service._fetch_graph_totals = AsyncMock(return_value={"total_nodes": 2, "total_edges": 1})
        return service, calls

    def _context(self):
        document = SimpleNamespace(upload_id="u1", task_id="t1", graph_node_count=2, graph_edge_count=1, updated_at="x")
        return SimpleNamespace(document_ids=["u1"], graph_course_ids=["c"], graph_status="GRAPH_READY", documents=(document,))

    async def test_only_chosen_anchors_are_expanded(self):
        service, calls = self._service([("rr", "Reaction Rate"), ("ir", "Interest Rates")], [])
        await service.execute_graph_retrieval("What increases the reaction rate?", self._context())
        expansion = [parameters for cypher, parameters in calls if "$anchor_ids" in cypher]
        self.assertEqual(expansion[0]["anchor_ids"], ["rr"])

    async def test_name_cache_follows_document_and_task_scope(self):
        service, calls = self._service([("rr", "Reaction Rate")], [])
        context = self._context()
        await service.execute_graph_retrieval("Reaction Rate", context)
        context.documents[0].task_id = "rebuild"
        await service.execute_graph_retrieval("Reaction Rate", context)
        context.document_ids = ["u2"]
        context.documents[0].upload_id = "u2"
        await service.execute_graph_retrieval("Reaction Rate", context)
        names = [params for cypher, params in calls if "RETURN DISTINCT concept.id AS id" in cypher]
        self.assertEqual([p["document_ids"] for p in names], [["u1"], ["u1"], ["u2"]])
        self.assertTrue(all(p["course_ids"] == ["c"] for p in names))

    async def test_no_anchor_skips_expansion_and_names_are_cached(self):
        service, calls = self._service([("rr", "Reaction Rate")], [])
        for _ in range(3):
            result = await service.execute_graph_retrieval("Who won the World Cup?", self._context())
        self.assertFalse(any("$anchor_ids" in cypher for cypher, _ in calls))
        self.assertEqual(sum("RETURN DISTINCT concept.id AS id" in cypher for cypher, _ in calls), 1)
        self.assertEqual(result.metadata["filter_reason"], "course_graph_visualization_fallback")


if __name__ == "__main__":
    unittest.main()
