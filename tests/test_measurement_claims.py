import unittest
from unittest.mock import patch

from app.services.answer_contract import has_unverified_detail
from app.services.synthesis_service import GenerationResult, SynthesisService
from scripts.evaluate_measurement_claims import cases


QUESTION = "What are the pressure ratings of Pump A and Pump B?"
SOURCE = {"page_number": 1, "supporting_passage": "Pump A is rated at 20 kPa. Pump B is rated at 30 kPa."}


class MeasurementClaims(unittest.IsolatedAsyncioTestCase):
    async def test_synthesis_returns_excerpts_on_mismatch_or_omission(self):
        service = SynthesisService()
        for question, passages, answer, kind in cases():
            with self.subTest(question=question, answer=answer):
                sources = [{"supporting_passage": text} for text in passages]
                with patch.object(service, "_generate_with_metadata",
                                  return_value=GenerationResult(answer, "groq", False, None)) as generate:
                    result = await service.synthesize_with_metadata(question, [], sources)
                generate.assert_awaited_once()
                if kind == "valid":
                    self.assertEqual(result.answer, answer)
                else:
                    self.assertEqual(result.provider_used, "evidence_fallback")
                    self.assertIn(passages[0], result.answer)

    def test_respectively_preserves_order(self):
        for answer in ("The ratings are 20 and 30 kPa respectively for Pump A and Pump B [Source 1].",
                       "Pump A and Pump B are rated at 20 kPa and 30 kPa, respectively [Source 1]."):
            self.assertFalse(has_unverified_detail(answer, QUESTION, [SOURCE]))
            swapped = answer.replace("Pump A", "TEMP").replace("Pump B", "Pump A").replace("TEMP", "Pump B")
            self.assertTrue(has_unverified_detail(swapped, QUESTION, [SOURCE]))

    def test_shared_value_requires_both_subjects(self):
        claim = "Pump A and Pump B are both rated at 20 kPa [Source 1]."
        self.assertTrue(has_unverified_detail(claim, QUESTION, [SOURCE]))
        self.assertFalse(has_unverified_detail(claim, QUESTION, [
            {"supporting_passage": "Pump A: 20 kPa. Pump B: 20 kPa."}]))

    def test_wrong_subject_in_same_passage(self):
        answer = "Pump A is rated at **30 kPa** and Pump B at 20 kPa [Source 1]."
        self.assertTrue(has_unverified_detail(answer, QUESTION, [SOURCE]))
        self.assertFalse(has_unverified_detail(
            "Pump A is rated at 20 kPa and Pump B at 30 kPa [Source 1].", QUESTION, [SOURCE]))

    def test_wrong_citation_for_both_values(self):
        other = {"supporting_passage": "Pump A: 30 kPa. Pump B: 20 kPa."}
        self.assertTrue(has_unverified_detail(
            "Pump A: 30 kPa [Source 1]. Pump B: 20 kPa [Source 2].", QUESTION, [SOURCE, other]))

    def test_negated_source_and_unrelated_question(self):
        negative = {"supporting_passage": "Pump A is not rated at 20 kPa. Pump B: 30 kPa."}
        self.assertTrue(has_unverified_detail(
            "Pump A: 20 kPa. Pump B: 30 kPa [Source 1].", QUESTION, [negative]))
        self.assertFalse(has_unverified_detail(
            "A pressure change can affect both [Source 1].",
            "Why does pressure affect Pump A and Pump B?", [SOURCE]))
