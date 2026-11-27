import unittest

from app.services.citation_service import prepare_evidence
from app.services.quantity_support import missing_requested_quantity, quantity_request, specific_terms

MITOCHONDRIA = ("Mitochondria produce most of the ATP in eukaryotic cells through aerobic respiration, which requires "
                "oxygen. A commonly cited estimate is about 30 to 32 ATP per glucose molecule in eukaryotic cells, "
                "although the exact figure varies with cellular conditions.")
PUMP = ("Active transport moves substances against their concentration gradient and therefore requires energy, "
        "usually from ATP. The sodium-potassium pump moves three sodium ions out of the cell and two potassium "
        "ions into the cell during each cycle.")
CDN = ("A content delivery network keeps cached copies of static assets such as images and scripts on edge servers "
       "placed close to users. Serving from a nearby edge lowers latency and reduces load on the origin server.")
INFLATION = "Many central banks announce an inflation target and adjust policy when inflation drifts away from it."


def chunk(text: str, page: int = 1, score: float = 0.8, rerank: float = 4.0) -> dict:
    return {"id": f"c{page}", "score": score, "rerank_score": rerank, "text": text,
            "metadata": {"upload_id": "u1", "document_name": "lesson.pdf", "page_number": page, "section_heading": "Lesson"}}


class QuantityRequestTests(unittest.TestCase):
    def test_detects_explicit_quantity_questions(self):
        self.assertEqual(quantity_request("How many ATP molecules does glycolysis alone produce?"), "count")
        self.assertEqual(quantity_request("What inflation target percentage does the course give?"), "value")
        self.assertEqual(quantity_request("At what temperature do catalysts stop working?"), "value")
        self.assertEqual(quantity_request("What is the ATP yield per glucose molecule in bacteria?"), "value")

    def test_ordinary_and_qualitative_questions_are_untouched(self):
        for question in ("Why does a red blood cell swell in pure water?",
                         "How long can a resolver reuse a cached DNS answer?",
                         "How often should the seal be inspected?",
                         "What does equilibrium mean for prices?"):
            with self.subTest(question=question):
                self.assertIsNone(quantity_request(question))

    def test_specific_terms_drop_question_scaffolding_and_generic_verbs(self):
        self.assertEqual(specific_terms("How many ATP molecules does glycolysis alone produce?"), ["atp", "molecules", "glycolysis"])


class MissingQuantityTests(unittest.TestCase):
    def test_related_figure_without_the_asked_qualifier_is_refused(self):
        # Development regressions: frozen f17 and f18.
        reason = missing_requested_quantity("How many ATP molecules does glycolysis alone produce?", [MITOCHONDRIA])
        self.assertIn("glycolysis", reason)
        reason = missing_requested_quantity("What is the ATP yield per glucose molecule in bacteria?", [MITOCHONDRIA])
        self.assertIn("bacteria", reason)

    def test_passage_without_any_number_is_refused(self):
        # Development regression: graph-dependent g21 (CDN edge-location count).
        reason = missing_requested_quantity("How many edge locations does the course's content delivery network operate?", [CDN])
        self.assertEqual(reason, "The cited passages don't state the requested number or value.")
        self.assertIsNotNone(missing_requested_quantity("What inflation target percentage does the course give?", [INFLATION]))

    def test_stated_quantities_are_supported(self):
        self.assertIsNone(missing_requested_quantity(
            "How many sodium and potassium ions does the sodium-potassium pump move in each cycle?", [PUMP]))
        self.assertIsNone(missing_requested_quantity(
            "How many ATP molecules does aerobic respiration yield per glucose in eukaryotic cells?", [MITOCHONDRIA]))
        self.assertIsNone(missing_requested_quantity("What percentage of tests passed?", ["Overall, 92% of tests passed."]))

    def test_count_must_be_bound_to_the_asked_noun(self):
        # Numbers elsewhere in the passage don't count ATP molecules.
        self.assertIsNotNone(missing_requested_quantity("How many ATP molecules does the pump use per cycle?", [PUMP]))

    def test_identifier_and_percent_marker_are_not_reported_quantities(self):
        self.assertIsNotNone(missing_requested_quantity(
            "What percentage of PMP-102 inspections passed?",
            ["PMP-102 inspections passed; percent is tracked in the inspection log."],
        ))
        self.assertIsNotNone(missing_requested_quantity(
            "How many days can pass between inspections of PMP-102?",
            ["The PMP-102 days between inspections are set by the maintenance team."],
        ))

    def test_verb_after_a_modal_is_not_required(self):
        # Development regression from the main benchmark (t01): "can pass" paraphrases "interval".
        passage = "Equipment identifier PMP-102. The required inspection interval is 45 days. Inspect the pump housing."
        self.assertIsNone(missing_requested_quantity("How many days can pass between required inspections of PMP-102?", [passage]))

    def test_any_one_cited_passage_can_answer(self):
        self.assertIsNone(missing_requested_quantity("How many potassium ions does the pump move per cycle?", [CDN, PUMP]))


class EvidenceIntegrationTests(unittest.TestCase):
    def test_prepare_evidence_refuses_missing_quantity_before_generation(self):
        sources, confidence = prepare_evidence("How many ATP molecules does glycolysis alone produce?", [chunk(MITOCHONDRIA)])
        self.assertEqual(sources, [])
        self.assertEqual(confidence["level"], "insufficient")
        self.assertIn("glycolysis", confidence["reason"])

    def test_prepare_evidence_keeps_supported_quantity_and_ordinary_questions(self):
        sources, _ = prepare_evidence("How many potassium ions does the sodium-potassium pump move per cycle?", [chunk(PUMP)])
        self.assertEqual(len(sources), 1)
        sources, _ = prepare_evidence("Why does active transport need energy?", [chunk(PUMP)])
        self.assertEqual(len(sources), 1)


if __name__ == "__main__":
    unittest.main()
