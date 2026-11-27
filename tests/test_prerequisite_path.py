"""Questions about the prerequisite page itself (graph-dependent false refusals)."""

import asyncio
import unittest

from app.services.graph_evidence import (
    resolve_clause,
    split_prerequisite_question,
    states_order,
    verified_prerequisite_evidence,
)

PATH_TEXT = ("Study this module in order. Begin with Primary and Foreign Keys, continue with Normalization, "
             "and finish with Schema Design. Primary and Foreign Keys is a prerequisite for Normalization.")
KEYS_TEXT = ("A primary key uniquely identifies each row in a table. A foreign key is a column whose values must "
             "match a primary key in another table, so a row can only reference rows that exist.")


def _chunk(chunk_id, text, page, *, score=0.3, prerequisite=None):
    chunk = {"id": chunk_id, "score": score, "text": text,
             "metadata": {"chunk_id": chunk_id, "upload_id": "u-1", "document_name": "db.pdf",
                          "page_number": page, "section_heading": "Lesson"}}
    if prerequisite:
        chunk["graph_prerequisite"] = prerequisite
    return chunk


class FakeReranker:
    """Scores a passage high only for queries listed for it."""

    def __init__(self, good):
        self.good, self.queries = good, []

    async def rerank(self, query, chunks):
        self.queries.append(query)
        return [{**chunk, "rerank_score": 4.0 if (query, chunk["id"]) in self.good else -6.0} for chunk in chunks]


CONCEPTS = [{
    "concept": {"id": "norm", "name": "Normalization"},
    "one_hop_prerequisites": [{"id": "keys", "name": "Primary and Foreign Keys"}],
    "two_hop_prerequisites": [],
}]
KEYS = _chunk("keys", KEYS_TEXT, 2, prerequisite={"name": "Primary and Foreign Keys", "hop": 1})
PATH = _chunk("path", PATH_TEXT, 1)
QUESTION = "What must I learn before normalization, and what does it say about the rows a table can reference?"
SUB = "what does Primary and Foreign Keys say about the rows a table can reference?"


def run(reranker, question=QUESTION, candidates=(PATH,), prerequisites=(KEYS,), concepts=CONCEPTS):
    return asyncio.run(verified_prerequisite_evidence(reranker, question, list(prerequisites), concepts, list(candidates)))


class ParsingTests(unittest.TestCase):
    def test_splits_request_clause_and_hop(self):
        self.assertEqual(split_prerequisite_question(QUESTION),
                         ("What must I learn before normalization", "what does it say about the rows a table can reference?", 1))
        self.assertEqual(split_prerequisite_question(
            "What is the foundational topic two steps before backpropagation, and what does it measure?")[2], 2)
        self.assertIsNone(split_prerequisite_question("What should I study before osmosis?"))
        self.assertIsNone(split_prerequisite_question("What is diffusion, and how fast is it?"))

    def test_resolves_the_pronoun_to_the_prerequisite(self):
        self.assertEqual(resolve_clause("what does it measure?", "Derivatives"), "what does Derivatives measure?")
        self.assertEqual(resolve_clause("what shifts the whole curve?", "Supply and Demand"),
                         "Supply and Demand: what shifts the whole curve?")

    def test_order_must_be_stated_in_the_right_direction(self):
        self.assertIsNotNone(states_order(PATH_TEXT, "Primary and Foreign Keys", "Normalization"))
        self.assertIsNone(states_order(PATH_TEXT, "Normalization", "Primary and Foreign Keys"))
        self.assertIsNone(states_order("Normalization and Primary and Foreign Keys are both covered.",
                                       "Primary and Foreign Keys", "Normalization"))

    def test_course_sequence_accepts_articles_before_concept_names(self):
        sequence = "Begin with the Cell Membrane, continue with Diffusion, and then study Osmosis."
        self.assertEqual(states_order(sequence, "Cell Membrane", "Diffusion"), sequence)
        self.assertEqual(states_order(sequence, "Diffusion", "Osmosis"), sequence)
        self.assertIsNone(states_order(sequence, "Cell Membrane", "Osmosis"))

    def test_order_cues_in_negated_or_unrelated_statements_are_not_evidence(self):
        for text in (
            "Primary and Foreign Keys is not a prerequisite for Normalization.",
            "Primary and Foreign Keys comes after the prerequisite Normalization.",
            "Is Primary and Foreign Keys a prerequisite for Normalization?",
            "Primary and Foreign Keys is a prerequisite for Normalization only in the older course.",
            "Primary and Foreign Keys is a prerequisite for Normalization, and that claim is incorrect.",
            "Primary and Foreign Keys and the prerequisite Normalization are separate lessons.",
        ):
            with self.subTest(text=text):
                self.assertIsNone(states_order(text, "Primary and Foreign Keys", "Normalization"))
                self.assertIsNone(run(
                    FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")}),
                    candidates=(_chunk("path", text, 1),),
                ))

    def test_order_citation_quotes_the_verifying_sentence(self):
        sentence = "Primary and Foreign Keys is a prerequisite for Normalization."
        path = {**_chunk("path", f"{sentence} {'More text. ' * 100}", 1), "rerank_passage": "More text."}
        sources, _ = run(
            FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")}),
            candidates=(path,),
        )
        self.assertEqual(sources[0]["supporting_passage"], sentence)


class AdmissionTests(unittest.TestCase):
    def test_admits_prerequisite_page_with_the_stated_path(self):
        reranker = FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")})
        sources, confidence = run(reranker)
        self.assertEqual([source["page_number"] for source in sources], [1, 2])
        self.assertIn("prerequisite for Normalization", sources[0]["supporting_passage"])
        self.assertEqual(confidence["basis"], "verified_prerequisite_path")
        self.assertTrue(all(source["metadata"]["prerequisite_path_verified"] for source in sources))

    def test_graph_edge_without_a_stated_path_is_not_enough(self):
        reranker = FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")})
        self.assertIsNone(run(reranker, candidates=()))

    def test_page_must_teach_the_prerequisite_concept(self):
        self.assertIsNone(run(FakeReranker({(SUB, "keys")})))

    def test_clause_relevance_cannot_be_borrowed_from_a_different_page(self):
        other = _chunk("other", KEYS_TEXT, 4, prerequisite=KEYS["graph_prerequisite"])
        reranker = FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "other")})
        self.assertIsNone(run(reranker, prerequisites=(KEYS, other)))

    def test_clause_terms_must_appear_even_when_the_reranker_accepts(self):
        question = "What must I learn before normalization, and what voltage does it require?"
        reranker = FakeReranker({("Primary and Foreign Keys", "keys"),
                                 ("what voltage does Primary and Foreign Keys require?", "keys")})
        self.assertIsNone(run(reranker, question=question))

    def test_content_free_clause_is_checked_against_the_concept_name(self):
        question = "What must I learn before normalization, and what does it cover?"
        reranker = FakeReranker({("Primary and Foreign Keys", "keys")})
        sources, _ = run(reranker, question=question)
        self.assertEqual(sources[-1]["page_number"], 2)

    def test_question_must_name_the_anchor(self):
        question = "What must I learn before schema design, and what does it say about the rows a table can reference?"
        self.assertIsNone(run(FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")}), question=question))

    def test_two_hop_needs_both_edges_stated(self):
        concepts = [{"concept": {"name": "Schema Design"},
                     "one_hop_prerequisites": [{"name": "Normalization"}],
                     "two_hop_prerequisites": [{"name": "Primary and Foreign Keys"}]}]
        keys = _chunk("keys", KEYS_TEXT, 2, prerequisite={"name": "Primary and Foreign Keys", "hop": 2})
        question = "What is two steps before schema design, and what does it say about the rows a table can reference?"
        reranker = FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")})
        self.assertIsNotNone(run(reranker, question=question, prerequisites=(keys,), concepts=concepts))
        half = _chunk("half", "Begin with Primary and Foreign Keys, continue with Normalization.", 1)
        self.assertIsNone(run(reranker, question=question, candidates=(half,), prerequisites=(keys,), concepts=concepts))

    def test_failures_are_optional(self):
        class Broken:
            async def rerank(self, *_):
                raise RuntimeError("down")
        self.assertIsNone(run(Broken()))


class EndpointTests(unittest.TestCase):
    """The /query endpoint uses the same admission after a primary refusal."""

    def _call(self, reranker):
        from types import SimpleNamespace
        from unittest.mock import AsyncMock, patch

        from app.api.endpoints import query as endpoint

        retrieval = SimpleNamespace(retrieve=AsyncMock(return_value={
            "chunks": [PATH, _chunk("norm", "Normalization stores each fact once.", 3)],
            "graph_prerequisite_chunks": [KEYS], "graph_context": CONCEPTS,
            "graph_cypher": "", "graph_metadata": {},
        }))
        synthesis = SimpleNamespace(synthesize_with_metadata=AsyncMock(return_value=SimpleNamespace(
            answer="Primary and Foreign Keys [Source 1][Source 2].", provider_used="evidence_fallback",
            failover_used=False, failover_reason=None)))
        request = endpoint.QueryRequest(course_id="c-1", question=QUESTION, retrieval_mode="one_hop")
        with patch.object(endpoint, "CourseService") as courses, \
                patch.object(endpoint, "get_rerank_service", return_value=reranker), \
                patch.object(endpoint, "get_synthesis_service", return_value=synthesis):
            courses.return_value.get_ready_context = AsyncMock(return_value=SimpleNamespace())
            return asyncio.run(endpoint.query_conceptgraph(request, retrieval, db=None))

    def test_verified_prerequisite_answer(self):
        response = self._call(FakeReranker({("Primary and Foreign Keys", "keys"), (SUB, "keys")})).model_dump()
        self.assertEqual([source["page_number"] for source in response["sources"]], [1, 2])
        self.assertIn(response["confidence"]["level"], {"high", "medium", "low"})

    def test_unverified_prerequisite_is_still_refused(self):
        response = self._call(FakeReranker({(SUB, "keys")})).model_dump()
        self.assertEqual(response["sources"], [])
        self.assertEqual(response["generation_metadata"]["provider_used"], "not_attempted")


class HopAndClauseTests(unittest.TestCase):
    def test_requested_hop(self):
        from app.services.graph_evidence import requested_hop
        self.assertEqual(requested_hop("What comes immediately before osmosis?"), 1)
        self.assertEqual(requested_hop("Which lesson comes directly before price elasticity?"), 1)
        self.assertEqual(requested_hop("What is two steps before backpropagation?"), 2)
        self.assertIsNone(requested_hop("Summarise every prerequisite I need before price elasticity."))

    def test_immediate_question_scores_only_one_hop_pages(self):
        from app.services.graph_evidence import score_graph_prerequisites
        one = _chunk("one", "Routers forward packets.", 3, prerequisite={"name": "Routing", "hop": 1})
        two = _chunk("two", "Every host has an address.", 2, prerequisite={"name": "IP Addressing", "hop": 2})
        reranker = FakeReranker(set())
        scored = asyncio.run(score_graph_prerequisites(reranker, "What comes immediately before CDNs?", [one, two]))
        self.assertEqual([chunk["id"] for chunk in scored], ["one"])
        scored = asyncio.run(score_graph_prerequisites(reranker, "Summarise every prerequisite before CDNs.", [one, two]))
        self.assertEqual(sorted(chunk["id"] for chunk in scored), ["one", "two"])

    def test_concept_check_sees_the_heading_but_cites_the_text(self):
        from app.services.graph_evidence import rerank_by_concept
        chunk = _chunk("r", "Routers forward packets one hop at a time.", 3)
        chunk["metadata"]["section_heading"] = "Routing"
        seen = []

        class Recorder:
            async def rerank(self, query, chunks):
                seen.extend(item["text"] for item in chunks)
                return [{**item, "rerank_score": 2.0} for item in chunks]
        ranked = asyncio.run(rerank_by_concept(Recorder(), "Routing", [chunk]))
        self.assertEqual(seen, ["Routing. Routers forward packets one hop at a time."])
        self.assertEqual(ranked[0]["text"], chunk["text"])
        self.assertEqual(ranked[0]["rerank_score"], 2.0)

    def test_clause_attribute_must_appear_in_a_cited_passage(self):
        from app.services.graph_evidence import prerequisite_clause_refusal
        sources = [{"supporting_passage": "Reaction Rate is a prerequisite for Chemical Equilibrium."},
                   {"supporting_passage": "The rate increases with temperature and concentration."}]
        self.assertIn("pressure", prerequisite_clause_refusal(
            "What do I need immediately before chemical equilibrium, and what pressure does that lesson specify?", sources))
        self.assertIsNone(prerequisite_clause_refusal(
            "What do I need immediately before chemical equilibrium, and what does that topic explain?", sources))
        self.assertIsNone(prerequisite_clause_refusal(
            "What should I study right before chemical equilibrium, and what is that lesson's main idea?", sources))
        self.assertIsNone(prerequisite_clause_refusal("What is chemical equilibrium?", sources))


if __name__ == "__main__":
    unittest.main()
