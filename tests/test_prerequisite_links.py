"""Learning order comes from the document's own sentences, never from a model alone."""
import asyncio
import json
import unittest
from unittest.mock import AsyncMock, Mock, patch

from app.core.exceptions import GraphStructureError, LLMProviderRateLimitError
from app.schemas.extraction import ConceptNode, ConceptRelationship, GraphExtractionResponse
from app.services.demo_retention_service import DemoRetentionService
from app.services.ingestion_service import IngestionService, settings
from app.services.parser_service import DocumentChunk
from app.services.prerequisite_links import MAX_BEFORE, MAX_SENTENCES, collect_evidence, read_links, request_text
from app.services.provider_failover import provider_circuit_breaker

TEXT = ("A gradient is a vector of slopes. Every gradient has a direction. "
        "Gradient descent is a method that follows the gradient downhill. "
        "Backpropagation computes what gradient descent needs. "
        "Unlike gradient descent, annealing accepts worse steps now and then.")


def nodes(*names):
    return [ConceptNode(id=f"n{i}", name=name, type="topic", source_chunk_id="chunk-1") for i, name in enumerate(names)]


NODES = nodes("Gradient", "Gradient Descent", "Backpropagation", "Annealing")


def answer(*pairs):
    return json.dumps({"pairs": [dict(sentence=number, explained=explained, relies_on=relies_on) for number, explained, relies_on in pairs]})


def names(links, source=NODES):
    by_id = {node.id: node.name for node in source}
    return [(by_id[link.source_node_id], by_id[link.target_node_id]) for link in links]


class EvidenceTests(unittest.TestCase):
    def test_only_sentences_naming_two_concepts_are_kept_and_comparisons_are_not(self):
        evidence = collect_evidence([TEXT], NODES)
        self.assertEqual([item.text.split()[0] for item in evidence], ["Gradient", "Backpropagation"])
        # "Gradient descent ... the gradient" names both; "gradient descent needs" names only the longer one.
        self.assertEqual([item.concepts for item in evidence], [(1, 0), (2, 1)])
        self.assertIn("1. Gradient descent is a method", request_text(evidence, NODES))

    def test_the_request_is_bounded_and_repeats_are_dropped(self):
        many = nodes(*(f"Idea{i} topic" for i in range(200)))
        text = " ".join(f"The idea{i} topic is built on the idea{i + 1} topic in every case." for i in range(199))
        self.assertEqual(len(collect_evidence([text, text], many)), MAX_SENTENCES)
        self.assertEqual(collect_evidence(["Nothing here names a concept twice over."], NODES), [])


class LinkTests(unittest.TestCase):
    def setUp(self):
        self.evidence = collect_evidence([TEXT], NODES)

    def links(self, *pairs, existing=()):
        return names(read_links(answer(*pairs), self.evidence, NODES, list(existing)))

    def test_order_follows_from_what_the_sentence_relies_on(self):
        self.assertEqual(self.links((1, "Gradient Descent", "Gradient"), (2, "backpropagation", "gradient descent")),
                         [("Gradient", "Gradient Descent"), ("Gradient Descent", "Backpropagation")])

    def test_a_model_cannot_add_concepts_sentences_or_pairs(self):
        self.assertEqual(self.links((1, "Backpropagation", "Gradient"), (9, "Gradient Descent", "Gradient"), (0, "Gradient Descent", "Gradient"),
                                    (1, "Gradient Descent", "Calculus"), (1, "Gradient", "Gradient")), [])
        for broken in ("", "[]", '{"pairs": 3}', '{"pairs": [{"sentence": 1}]}', '{"pairs": [{"sentence": 1, "explained": null, "relies_on": null}]}'):
            with self.assertRaises(GraphStructureError):
                read_links(broken, self.evidence, NODES, [])

    def test_the_document_order_overrules_a_backwards_link(self):
        self.assertEqual(self.links((1, "Gradient", "Gradient Descent")), [])

    def test_a_stated_order_may_differ_from_the_document_order(self):
        text = "Routing moves packets between networks. Routing tables change often. Addressing is a prerequisite for routing."
        both = nodes("Routing", "Addressing")
        evidence = collect_evidence([text], both)
        self.assertEqual(names(read_links(answer((1, "Routing", "Addressing")), evidence, both, []), both), [("Addressing", "Routing")])

    def test_no_cycles_and_no_repeats(self):
        known = ConceptRelationship(source_node_id="n2", target_node_id="n0", relation_type="PREREQUISITE_OF")
        # Backpropagation -> Gradient exists, so only one of these two fits without closing a circle.
        self.assertEqual(self.links((2, "Backpropagation", "Gradient Descent"), (1, "Gradient Descent", "Gradient"), existing=[known]),
                         [("Gradient", "Gradient Descent")])
        same = ConceptRelationship(source_node_id="n0", target_node_id="n1", relation_type="PREREQUISITE_OF")
        self.assertEqual(self.links((1, "Gradient Descent", "Gradient"), existing=[same]), [])

    def test_two_names_for_one_thing_are_not_an_order(self):
        both = nodes("Adenosine triphosphate", "ATP", "Glucose")
        evidence = collect_evidence(["Cells store energy as adenosine triphosphate (ATP) in every tissue."], both)
        self.assertEqual(read_links(answer((1, "Adenosine triphosphate", "ATP")), evidence, both, []), [])

    def test_a_concept_gets_only_a_few_prerequisites(self):
        parts = nodes(*(f"Part{i} theory" for i in range(6)), "Whole method")
        text = " ".join(f"The part{i} theory is a prerequisite for the whole method. The part{i} theory is needed first for the whole method."
                        for i in range(6))
        evidence = collect_evidence([text], parts)
        found = read_links(answer(*((number, "Whole method", parts[item.concepts[0]].name) for number, item in enumerate(evidence, 1))), evidence, parts, [])
        self.assertEqual(len(found), MAX_BEFORE)


class PassTests(unittest.TestCase):
    def setUp(self):
        provider_circuit_breaker.clear()
        self.addCleanup(provider_circuit_breaker.clear)
        for name, value in (("llm_provider", "groq"), ("groq_api_key", "x"), ("gemini_api_key", "x"), ("graph_global_linking_enabled", False)):
            self.enterContext(patch.object(settings, name, value))
        self.service = IngestionService(Mock(), Mock())
        self.service.extract_graph_from_text = AsyncMock(return_value=GraphExtractionResponse(
            nodes=nodes("Gradient", "Gradient Descent", "Backpropagation"),
            relationships=[ConceptRelationship(source_node_id="n2", target_node_id="n1", relation_type="APPLIES_TO")]))
        self.calls = []

    def run_pass(self, **providers):
        def call(name):
            def ask(request):
                self.calls.append(name)
                outcome = providers.get(name, answer((1, "Gradient Descent", "Gradient")))
                if isinstance(outcome, Exception):
                    raise outcome
                return outcome
            return ask
        for name in ("groq", "gemini", "cerebras"):
            setattr(self.service, f"_prerequisites_with_{name}", call(name))
        chunk = DocumentChunk("chunk-1", TEXT, {"document_name": "a.pdf", "section_heading": "Training", "page_number": 1, "upload_id": "u"})
        with patch("app.services.shared_provider_service.reserve_provider_request", AsyncMock()):
            return asyncio.run(self.service.extract_graph_from_chunks([chunk]))

    def test_one_request_adds_the_order(self):
        graph = self.run_pass()
        self.assertEqual(self.calls, ["gemini"])
        self.assertEqual((graph.prerequisites_added, [link.relation_type for link in graph.relationships]), (1, ["APPLIES_TO", "PREREQUISITE_OF"]))

    def test_the_second_provider_takes_over(self):
        self.assertEqual(self.run_pass(gemini=LLMProviderRateLimitError("quota")).prerequisites_added, 1)
        self.assertEqual(self.calls, ["gemini", "groq"])

    def test_no_failure_can_cost_the_map(self):
        for outcome in (LLMProviderRateLimitError("quota"), "not json", RuntimeError("bug")):
            provider_circuit_breaker.clear()
            graph = self.run_pass(gemini=outcome, groq=outcome)
            self.assertEqual((len(graph.nodes), len(graph.relationships), graph.prerequisites_added, graph.provider_limited), (3, 1, 0, False))

    def test_it_can_be_switched_off(self):
        with patch.object(settings, "graph_prerequisite_pass_enabled", False):
            self.run_pass()
        self.assertEqual(self.calls, [])


class KeepAwakeTests(unittest.TestCase):
    def test_the_marker_is_written_and_a_paused_database_does_not_stop_the_sweep(self):
        service = DemoRetentionService()
        session = AsyncMock()
        session.__aenter__.return_value = session
        service.ingestion_service = Mock(graph_driver=Mock(session=Mock(return_value=session)))
        asyncio.run(service.keep_graph_awake_once())
        query = session.run.await_args.args[0]
        self.assertIn("ServiceHeartbeat", query)
        self.assertNotIn(":Concept", query)

        async def exercise():
            service.keep_graph_awake_once = AsyncMock(side_effect=OSError("paused"))
            service.resume_pending_deletions_once = AsyncMock(side_effect=lambda: service._stop.set() or 0)
            for name in ("cleanup_once", "cleanup_deleted_graph_publications_once", "cleanup_deleted_vectors_once"):
                setattr(service, name, AsyncMock(return_value=0))
            with patch("app.services.demo_retention_service.AsyncSessionLocal", side_effect=OSError("no database")):
                await asyncio.wait_for(service._cleanup_loop(), timeout=5)
        asyncio.run(exercise())
        service.resume_pending_deletions_once.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
