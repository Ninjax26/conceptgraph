"""Correct-but-misplaced figure citations are repaired; invented figures still fall back."""

import asyncio
import unittest
from unittest.mock import AsyncMock, patch

from app.services.answer_contract import repair_figure_citations, unverified_detail_reason
from app.services.synthesis_service import GenerationResult, SynthesisService

SPEC = {"page_number": 1, "supporting_passage": "Equipment identifier PMP-104. The approved maximum operating pressure is 11.0 bar."}
INSPECT = {"page_number": 2, "supporting_passage": "Equipment identifier PMP-104. The required inspection interval is 60 days."}
READY = {"page_number": 6, "supporting_passage": "Readiness decides whether a service can accept useful traffic."}
CODES = {"page_number": 6, "supporting_passage": "HTTP 429 indicates too many requests and can include a Retry-After header."}
QUESTION = "What are PMP-104's approved pressure limit and inspection interval?"


class RepairTests(unittest.TestCase):
    def test_figure_stated_by_another_supplied_passage_gets_its_citation(self):
        # Shape of saved Groq answers qa09: the summary cites only Source 1.
        answer = "PMP-104 has a limit of 11.0 bar and is inspected every 60 days. [Source 1]\n\n- Interval: 60 days [Source 2]"
        self.assertEqual(unverified_detail_reason(answer, QUESTION, [SPEC, INSPECT]), "figure_not_in_citation")
        repaired = repair_figure_citations(answer, QUESTION, [SPEC, INSPECT])
        self.assertIn("[Source 1][Source 2, p. 2]", repaired)
        self.assertIsNone(unverified_detail_reason(repaired, QUESTION, [SPEC, INSPECT]))

    def test_invented_figure_is_left_for_the_check(self):
        answer = "Responses carry a status code (e.g., 200, 404). [Source 1]"
        self.assertEqual(repair_figure_citations(answer, "What is in a response?", [READY]), answer)

    def test_question_identifier_absent_from_evidence_is_not_excused(self):
        answer = "HTTP 999 means the server is warming up. [Source 1]"
        self.assertEqual(unverified_detail_reason(answer, "What does HTTP 999 mean?", [READY, CODES]), "figure_not_in_citation")
        self.assertEqual(repair_figure_citations(answer, "What does HTTP 999 mean?", [READY, CODES]), answer)

    def test_adjacent_labels_separated_by_no_break_space_form_one_group(self):
        answer = "Readiness differs from HTTP 429 rate limiting. [Source 1]\u202f[Source 2]"
        self.assertIsNone(unverified_detail_reason(answer, "How are readiness and HTTP 429 different?", [READY, CODES]))


class SynthesisTests(unittest.TestCase):
    def _run(self, answer, question, sources):
        service = SynthesisService()
        with patch.object(service, "_generate_with_metadata", AsyncMock(return_value=GenerationResult(answer, "groq"))):
            return asyncio.run(service.synthesize_with_metadata(question, [], sources))

    def test_repairable_answer_is_kept(self):
        result = self._run("PMP-104 is limited to 11.0 bar and inspected every 60 days. [Source 1]", QUESTION, [SPEC, INSPECT])
        self.assertEqual(result.provider_used, "groq")
        self.assertIn("[Source 2, p. 2]", result.answer)

    def test_unrepairable_answer_falls_back_with_a_reason_code(self):
        result = self._run("PMP-104 is limited to 15 bar. [Source 1]", QUESTION, [SPEC, INSPECT])
        self.assertEqual(result.provider_used, "evidence_fallback")
        self.assertTrue(result.failover_reason.startswith("unverified_detail:"))
        self.assertNotIn("15 bar", result.failover_reason)


if __name__ == "__main__":
    unittest.main()
