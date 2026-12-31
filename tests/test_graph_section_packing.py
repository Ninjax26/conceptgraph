"""Long documents share graph requests between sections; short ones do not."""
import asyncio
import json
import unittest
from unittest.mock import AsyncMock, Mock, patch

import httpx
from groq import BadRequestError

from app.schemas.extraction import ConceptNode, GraphExtractionResponse, concept_merge_key
from app.services.ingestion_service import IngestionService, settings
from app.services.parser_service import DocumentChunk


def sections(count, words=60, *, heading="Topic"):
    return [DocumentChunk(f"chunk-{n}", f"Lesson {n} " + " ".join(["explains one idea"] * (words // 3)), {
        "document_name": "paper.pdf", "section_heading": f"{heading} {n}", "page_number": n // 4 + 1, "upload_id": "u"})
        for n in range(count)]


def concepts(*chunk_ids):
    return GraphExtractionResponse(nodes=[
        ConceptNode(id=f"c_{key.replace('-', '_')}", name=f"Concept {key}", type="topic", source_chunk_id=key) for key in chunk_ids])


class PackingTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(settings, "graph_max_batches", 6))
        self.enterContext(patch.object(settings, "graph_batch_size", 4))
        self.batches = lambda chunks: IngestionService._graph_section_batches(chunks, batch_size=4)

    def run_graph(self, chunks, saved, *, cited=None):
        service = IngestionService(Mock(), Mock())
        requests = []

        async def answer(text):
            requests.append(text)
            keys = [part.split("|", 1)[0].strip() for part in text.split("[Source chunk ID: ")[1:]]
            return concepts(*(keys if cited is None else keys[:cited]))

        async def save(batch, extraction):
            saved[batch.batch_key] = extraction

        service.extract_graph_from_text = AsyncMock(side_effect=answer)
        result = asyncio.run(service.extract_graph_from_chunks(chunks, completed_batches=dict(saved), on_batch_completed=save))
        return result, requests

    def test_documents_within_the_budget_keep_one_request_per_section(self):
        batches = self.batches(sections(6))
        self.assertEqual(len(batches), 6)
        self.assertTrue(all(batch.batch_key.startswith("section:v2:") and not batch.packed_sections for batch in batches))

    def test_groups_are_no_larger_than_the_budget_requires(self):
        self.assertEqual([len(batch.chunks) for batch in self.batches(sections(12))], [2] * 6)
        self.assertEqual({len(batch.chunks) for batch in self.batches(sections(48, 12))}, {8})

    def test_every_section_is_kept_once_in_order_and_fits_the_request(self):
        chunks = sections(51, 90)
        batches = self.batches(chunks)
        self.assertEqual([chunk.id for batch in batches for chunk in batch.chunks], [chunk.id for chunk in chunks])
        for batch in batches:
            self.assertLessEqual(len(batch.batch_key), 80)
            self.assertLessEqual(len(batch.section_key), 512)
            context = "\n\n".join([IngestionService.PACKED_PROLOGUE, *map(IngestionService._format_graph_excerpt, batch.chunks)])
            # Nothing is cut off, because the group was sized to fit.
            self.assertEqual(IngestionService._graph_extraction_contexts(context)[0], context)

    def test_a_long_section_keeps_its_own_request(self):
        chunks = sections(9)
        chunks[4] = DocumentChunk("chunk-4", "long " * 1000, chunks[4].metadata)
        alone = next(batch for batch in self.batches(chunks) if any(chunk.id == "chunk-4" for chunk in batch.chunks))
        self.assertEqual(len(alone.chunks), 1)

    def test_back_matter_never_takes_a_request_from_a_long_document(self):
        chunks = sections(12)
        for n, name in ((10, "7. References"), (11, "Acknowledgements")):
            chunks[n] = DocumentChunk(f"chunk-{n}", chunks[n].text, {**chunks[n].metadata, "section_heading": name})
        kept = {chunk.id for batch in self.batches(chunks) for chunk in batch.chunks}
        self.assertEqual(kept, {f"chunk-{n}" for n in range(10)})
        self.assertEqual(len(self.batches(chunks[9:])), 3)  # A short document keeps everything.
        chunks[9] = DocumentChunk("chunk-9", "x", {**chunks[9].metadata, "section_heading": "References in Python"})
        self.assertIn("chunk-9", {chunk.id for batch in self.batches(chunks) for chunk in batch.chunks})

    def test_runs_resume_without_repeating_a_request(self):
        chunks, saved = sections(60, 90), {}
        total = len(self.batches(chunks))
        self.assertGreater(total, 6)
        first, requests = self.run_graph(chunks, saved)
        self.assertEqual(len(requests), 7)  # Six groups and the relationship pass.
        self.assertTrue(first.extraction_budget_applied)
        second, again = self.run_graph(chunks, saved)
        self.assertFalse(set(requests) & set(again))
        self.assertEqual((second.sections_processed, second.batches_skipped), (60, 0))
        third, nothing = self.run_graph(chunks, saved)
        self.assertEqual((nothing, third.sections_processed), ([], 60))

    def test_only_cited_sections_count_as_mapped(self):
        result, _ = self.run_graph(sections(12), {}, cited=1)
        self.assertEqual((result.sections_total, result.sections_processed), (12, 12))
        self.assertEqual((result.sections_succeeded, result.sections_empty), (6, 6))

    def test_relationship_pass_identity_is_rebuilt_from_saved_groups(self):
        chunks, saved = sections(12), {}
        self.run_graph(chunks, saved)
        recovery = [key for key in saved if key.startswith("global:")]
        self.assertEqual([IngestionService.recovery_checkpoint_batch(chunks, saved).batch_key], recovery)

    def test_short_excerpts_pass_on_their_unused_room(self):
        self.assertEqual(IngestionService._fair_shares([10, 900, 50, 900], 460), [10, 200, 50, 200])
        self.assertEqual(IngestionService._fair_shares([10, 20], 100), [10, 20])
        self.assertEqual(IngestionService._fair_shares([], 100), [])


class MergeTests(unittest.TestCase):
    def test_spelling_variants_are_one_concept(self):
        for first, second in (("Q-table", "q table"), ("State-value function", "state value functions"), ("Continuing tasks", "continuing task")):
            self.assertEqual(concept_merge_key(first), concept_merge_key(second))

    def test_different_concepts_stay_apart(self):
        for first, second in (("HTTP", "HTTPS"), ("http", "https"), ("use of http", "use of https"), ("GPT-2", "GPT-3"), ("x-1", "x1"),
                              ("market analysis", "market analysi"), ("cell mass", "cell mas"), ("Policy", "Policy gradient")):
            self.assertNotEqual(concept_merge_key(first), concept_merge_key(second), (first, second))


class RejectedGraphTests(unittest.TestCase):
    """Shapes seen in live answers on 31 December 2026."""

    @staticmethod
    def refused(nodes, edges, **changes):
        graph = {"nodes": [{"id": f"n{i}", "name": f"Name {i}", "type": "concept", "description": "", "source_chunk_id": "chunk-1"}
                           for i in range(nodes)],
                 "relationships": [dict(source_node_id=a, target_node_id=b, relation_type=kind) for a, b, kind in edges]}
        error = {"code": "json_validate_failed", "failed_generation": json.dumps(graph), **changes}
        return BadRequestError("rejected", response=httpx.Response(400, request=httpx.Request("POST", "https://x")), body={"error": error})

    def test_extra_concepts_and_unknown_relationships_are_dropped(self):
        graph = IngestionService._trim_rejected_graph(self.refused(9, [
            ("n0", "n1", "PART_OF"), ("n0", "n8", "PART_OF"), ("n1", "n2", "USES")]))
        self.assertEqual([node.id for node in graph.nodes], [f"n{i}" for i in range(8)])
        self.assertEqual([(edge.source_node_id, edge.target_node_id) for edge in graph.relationships], [("n0", "n1")])

    def test_unusable_answers_still_fail(self):
        for text in ("", '{"nodes":[{"id":"a"', '{"nodes":[],"relationships":[]}', '{"nodes":[{"id":"a"}],"relationships":[]}', "[]"):
            self.assertIsNone(IngestionService._trim_rejected_graph(self.refused(1, [], failed_generation=text)))

    def test_names_written_like_ids_become_words(self):
        def names(source):
            graph = GraphExtractionResponse(nodes=[ConceptNode(id="q_table", name="q_table", type="t", source_chunk_id="chunk-1")])
            return [node.name for node in IngestionService._validate_provider_graph(graph, f"[Source chunk ID: chunk-1]\n{source}").nodes]
        self.assertEqual(names("The Q-table stores values."), ["q table"])
        self.assertEqual(names("Call q_table to read it."), ["q_table"])


if __name__ == "__main__":
    unittest.main()
