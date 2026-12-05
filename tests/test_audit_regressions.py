import unittest

from app.services.answer_contract import has_unverified_detail
from app.services.graph_evidence import states_order
from app.services.quantity_support import missing_requested_quantity


class AuditRegressions(unittest.TestCase):
    def test_numeric_grounding(self):
        cases = [
            ("How often?", "Every 60 hours [Source 1].", ["Every 60 days."], True),
            ("Every 90 days?", "Yes, every 90 days [Source 1].", ["Every 60 days."], True),
            ("Ratings?", "A: 30 kPa [Source 1]. B: 20 kPa [Source 2].", ["A: 20 kPa.", "B: 30 kPa."], True),
            ("Flow?", "2.5 L/min [Source 1].", ["2.50 L/min"], False),
        ]
        for question, answer, passages, expected in cases:
            with self.subTest(answer=answer):
                sources = [{"supporting_passage": passage} for passage in passages]
                self.assertEqual(has_unverified_detail(answer, question, sources), expected)

    def test_order_direction(self):
        for sentence in ("TLS requires prior knowledge of HTTP.", "HTTP comes before TLS in this course."):
            self.assertEqual(states_order(sentence, "HTTP", "TLS"), sentence)
            self.assertIsNone(states_order(sentence, "TLS", "HTTP"))

    def test_postposed_count(self):
        question = "How many retries are allowed?"
        self.assertIsNone(missing_requested_quantity(question, ["Retries are limited to three."]))
        self.assertIsNotNone(missing_requested_quantity(question, ["Retries are limited to authenticated users."]))
