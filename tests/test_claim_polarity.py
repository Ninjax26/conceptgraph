import unittest
from unittest.mock import patch

from app.services.answer_contract import has_unverified_detail
from app.services.claim_polarity import contradicts_citations
from app.services.synthesis_service import GenerationResult, SynthesisService
from scripts.evaluate_claim_polarity import cases


class ClaimPolarityTests(unittest.IsolatedAsyncioTestCase):
    async def test_generated_claims_use_existing_fallback_without_retry(self):
        service = SynthesisService()
        for kind, source, claim, flagged in cases():
            with self.subTest(kind=kind, claim=claim):
                answer = claim + " [Source 1]"
                result = GenerationResult(answer, "groq", False, None)
                with patch.object(service, "_generate_with_metadata", return_value=result) as generate:
                    response = await service.synthesize_with_metadata(
                        "What does the document state?", [], [{"supporting_passage": source}]
                    )
                generate.assert_awaited_once()
                if flagged:
                    self.assertEqual(response.provider_used, "evidence_fallback")
                    self.assertIn(source, response.answer)
                else:
                    self.assertEqual(response.answer, answer)

    def test_negation_scope(self):
        for claim, passage in [
            ("The client can write.", "The server cannot write."),
            ("The client can write.", "The client cannot read."),
            ("The client can write.", "The client cannot write unless authorized."),
            ("The client can write.", "The client cannot only write."),
            ("The client can write.", "Can the client not write?"),
            ("TLS comes before HTTPS.", "HTTP comes before TLS."),
            ("The client can write.", "The client cannot write to the archive."),
        ]:
            with self.subTest(claim=claim, passage=passage):
                self.assertFalse(contradicts_citations(claim, [passage]))

    def test_only_cited_passages_count_and_adjacent_conflicts_are_flagged(self):
        sources = [{"supporting_passage": "The cache can expire."},
                   {"supporting_passage": "The cache cannot expire."}]
        self.assertFalse(has_unverified_detail("The cache can expire [Source 1].", "Why?", sources))
        self.assertTrue(has_unverified_detail("The cache can expire [Source 1] [Source 2].", "Why?", sources))
        self.assertTrue(has_unverified_detail(
            "The cache can expire [Source 1]. **The cache can expire.** 【Source 2】", "Why?", sources
        ))

    def test_sentence_boundaries_and_contractions(self):
        self.assertTrue(contradicts_citations(
            "No, the lock doesn’t block reads.", ["The lock blocks reads. Writes wait."]
        ))
        self.assertTrue(contradicts_citations("The job retries.", ["The job does not retry."]))
