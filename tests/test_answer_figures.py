"""Generated answers may not introduce figures absent from their cited passages."""

import unittest

from app.services.answer_contract import has_unverified_detail, unverified_figures

HTTP = {"page_number": 1, "supporting_passage": "A response contains a status code, headers, and optionally a body."}
PUMP = {"page_number": 2, "supporting_passage": "PMP-104 rated flow is 11.0 m3/h; inspect every 60 days. Tolerance is 1,200 kPa."}


class FigureTests(unittest.TestCase):
    def test_invented_example_figures_are_flagged(self):
        # Shape of a saved Groq answer (answer-generation-current qa01).
        answer = "Responses consist of:\n- **Status code** (e.g., 200, 404)\n- **Headers** [Source 1]"
        self.assertEqual(unverified_figures(answer, "What fields are in an HTTP response?", [HTTP["supporting_passage"]]), {"200", "404"})
        self.assertTrue(has_unverified_detail(answer, "What fields are in an HTTP response?", [HTTP]))

    def test_enumerators_are_not_figures(self):
        answer = ("1. **HTTP** first [Source 1]\n2. then TLS [Source 1]\n"
                  "The browser checks **(1)** the hostname and (2) the chain [Source 1].")
        self.assertFalse(has_unverified_detail(answer, "What comes first?", [HTTP]))

    def test_figures_from_passage_or_question_pass(self):
        answer = "PMP-104 is rated at 11 m3/h and is inspected every 60 days; tolerance 1200 kPa [Source 1]."
        self.assertFalse(has_unverified_detail(answer, "What is the PMP-104 rated flow?", [PUMP]))
        self.assertFalse(has_unverified_detail("Error 429 is not covered [Source 1].", "What does HTTP 429 mean?", [HTTP]))

    def test_figure_must_be_in_a_cited_passage(self):
        answer = "Inspect every 60 days [Source 1]."
        self.assertTrue(has_unverified_detail(answer, "How often?", [HTTP, PUMP]))
        self.assertFalse(has_unverified_detail("Inspect every 60 days [Source 2].", "How often?", [HTTP, PUMP]))

    def test_parenthetical_figures_and_leading_decimals_are_not_list_markers(self):
        answer = "The maximum pressure (42) was not measured. Flow was .5 L/min [Source 1]."
        self.assertEqual(unverified_figures(answer, "What is the flow?", [HTTP["supporting_passage"]]), {"42", "0.5"})

    def test_numeric_sign_is_preserved(self):
        self.assertEqual(unverified_figures("Temperature is −10 [Source 1].", "How cold?", ["Temperature is 10."]), {"-10"})
        self.assertEqual(unverified_figures("The minimum is −.5 [Source 1].", "How low?", ["The minimum is -0.5."]), set())


if __name__ == "__main__":
    unittest.main()
