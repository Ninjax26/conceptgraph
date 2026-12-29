"""Right answers that used to be lost over their form, and one bad answer that used to block the next question."""
import asyncio
import unittest
from unittest.mock import patch

from app.core.config import settings
from app.core.exceptions import LLMProviderTruncatedResponseError, LLMProviderUnavailableError
from app.services.answer_contract import plain_numbers, repair_figure_citations, unverified_detail_reason
from app.services.cerebras_service import CerebrasService
from app.services.provider_failover import provider_circuit_breaker
from app.services.quantity_support import quantity_refusal
from app.services.synthesis_service import InvalidAnswerError, SynthesisService


class NumberStyleTests(unittest.TestCase):
    sources = [dict(supporting_passage="Orders of 21,000 flyers or more get 25 percent off. The shop has 1,50,000 rupees.")]

    def reason(self, answer):
        return unverified_detail_reason(plain_numbers(answer), "What is the discount?", self.sources)

    def test_the_same_number_in_another_style_is_not_an_invention(self):
        for answer in ("Orders of 21\u202f000 flyers get 25\u202f% off [Source 1].", "Orders of 21000 flyers get 25% off [Source 1].", "The shop has 150000 rupees [Source 1]."):
            self.assertIsNone(self.reason(answer), answer)

    def test_another_number_still_is(self):
        for answer in ("Orders of 21\u202f000 flyers get 20\u202f% off [Source 1].", "Orders of 22\u202f000 flyers get 25% off [Source 1].", "The shop has 15000 rupees [Source 1]."):
            self.assertIsNotNone(self.reason(answer), answer)

    def test_a_citation_is_moved_for_a_percentage_as_well(self):
        sources = [dict(supporting_passage="Flyers cost 12 cents."), dict(supporting_passage="Large orders get 25 percent off.")]
        fixed = repair_figure_citations("Large orders get 25% off [Source 1].", "What is the discount?", sources)
        self.assertEqual(fixed, "Large orders get 25% off [Source 1][Source 2].")


class WordFormTests(unittest.TestCase):
    def refused(self, question, passage):
        return quantity_refusal(question, [dict(supporting_passage=passage)]) is not None

    def test_a_question_finds_other_forms_of_its_words(self):
        self.assertFalse(self.refused("How much rent did the shop pay?", "The shop paid 24 euros in rent."))
        self.assertFalse(self.refused("How much does a member pay for losing a book?", "A member who loses a book pays 15 euros."))
        self.assertFalse(self.refused("How much does running the pump cost?", "The pump runs for 3 euros a day."))

    def test_other_words_are_still_missing(self):
        self.assertTrue(self.refused("How much does a member pay for closing a book?", "A member who loses a book pays 15 euros."))
        self.assertTrue(self.refused("How much did the shop earn from books?", "The shop paid 24 euros for books."))


class FailoverTests(unittest.TestCase):
    good = "The plan covers quality standards. [Source 1]"
    args = ("What does the plan cover?", [], [{"document_name": "plan.pdf", "supporting_passage": "The plan covers quality standards."}])

    def setUp(self):
        provider_circuit_breaker.clear()
        self.addCleanup(provider_circuit_breaker.clear)

    def ask(self, service, groq, gemini, cerebras):
        with patch.object(settings, "groq_api_key", "test"), patch.object(settings, "gemini_api_key", "test"), \
             patch("app.services.synthesis_service.cerebras_service") as backup, \
             patch.object(service, "_synthesize_with_groq", side_effect=groq), patch.object(service, "_synthesize_with_gemini", side_effect=gemini):
            backup.configured, backup.complete.side_effect = True, cerebras
            return asyncio.run(service._synthesize_with_failover_metadata(*self.args)).provider_used

    def test_one_bad_answer_does_not_block_the_next_question(self):
        service = SynthesisService()
        self.assertEqual(self.ask(service, [""], [""], [self.good]), "cerebras")
        self.assertTrue(provider_circuit_breaker.is_available("groq") and provider_circuit_breaker.is_available("gemini"))
        self.assertEqual(self.ask(service, [self.good], [], []), "groq")

    def test_a_provider_that_is_down_is_skipped_and_the_third_one_is_tried(self):
        self.assertEqual(self.ask(SynthesisService(), [LLMProviderUnavailableError("down")], [LLMProviderUnavailableError("down")], [self.good]), "cerebras")
        self.assertFalse(provider_circuit_breaker.is_available("groq") or provider_circuit_breaker.is_available("gemini"))

    def test_an_answer_that_was_cut_off_is_not_shown(self):
        for answer in ("The shortfall is (10 - 4 = [Source 1]", "The plan covers standards and [Source 1]"):
            with self.assertRaisesRegex(InvalidAnswerError, "unfinished"):
                SynthesisService._validate_answer(answer, *self.args[::2])
        for answer in ("The plan covers quality standards (all of them). [Source 1]", "This is what the plan is [Source 1]"):
            SynthesisService._validate_answer(answer, *self.args[::2])

    def test_cerebras_says_when_it_ran_out_of_room(self):
        class Client:
            def post(self, *_, **__):
                return type("Response", (), dict(status_code=200, headers={}, json=lambda _: {"choices": [{"finish_reason": "length", "message": {"content": "The plan"}}]}))()
        with patch.object(type(settings), "cerebras_api_key_value", "test"):
            self.assertEqual(CerebrasService(Client()).complete([{"role": "user", "content": "x"}]), "The plan")
            with self.assertRaises(LLMProviderTruncatedResponseError):
                CerebrasService(Client()).complete([{"role": "user", "content": "x"}], require_complete=True)


if __name__ == "__main__":
    unittest.main()
