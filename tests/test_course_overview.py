import json
from pathlib import Path
import unittest

from app.services.course_overview import STARTER, Topic, compose_overview, learning_order, overview_intent, quotes_for, rank_topics

EVALUATION = Path(__file__).resolve().parents[1] / "evaluation"


def quote_for(name, passage, **options):
    return next(iter(quotes_for(name, passage, **options)), None)


def chunk(key, text, page=1, heading="", upload="u"):
    return {"text": text, "metadata": {"chunk_id": key, "page_number": page, "section_heading": heading,
                                       "upload_id": upload, "document_name": upload + ".pdf"}}


class IntentTests(unittest.TestCase):
    def test_whole_course_questions(self):
        for question in (STARTER, "Summarize the most important concepts in this course.", "summarise my notes",
                         "Can you please give me a short overview of this course?", "What's this course about?",
                         "What topics does the course cover?", "What are the key ideas?", "Summarize BIO 101", "What is bio 101 about?"):
            self.assertEqual(overview_intent(question, "BIO 101"), "summary", question)
        for question in ("What should I learn first, and why?", "Where should I start?", "Give me a study plan",
                         "In what order should I study this course?"):
            self.assertEqual(overview_intent(question), "order", question)

    def test_narrower_questions_keep_normal_retrieval(self):
        for question in ("Summarize chapter 3", "Summarize TLS", "What is the main idea of TLS?", "What should I learn before HTTPS?",
                         "What should I learn first before HTTPS?", "What are the main topics in chapter 2?",
                         "What does the course say about TLS?", "What are the main causes of inflation?", "Summarize BIO 101"):
            self.assertIsNone(overview_intent(question), question)

    def test_no_evaluation_question_is_captured(self):
        questions = set()

        def walk(value):
            if isinstance(value, dict):
                if isinstance(value.get("question"), str):
                    questions.add(value["question"])
                for item in value.values():
                    walk(item)
            elif isinstance(value, list):
                for item in value:
                    walk(item)
        for path in EVALUATION.glob("*.json"):
            walk(json.loads(path.read_text()))
        self.assertGreater(len(questions), 200)
        self.assertEqual([question for question in questions if overview_intent(question)], [])


class QuoteTests(unittest.TestCase):
    def test_prefers_a_definition_and_keeps_the_text_unchanged(self):
        text = "Osmosis does not move the dissolved\nsolutes at all. Osmosis is the movement of water across a barrier."
        self.assertEqual(quote_for("Osmosis", chunk("c", text)), "Osmosis is the movement of water across a barrier.")

    def test_heading_word_that_starts_the_sentence_is_kept(self):
        self.assertEqual(quote_for("HTTP", chunk("c", "HTTP defines requests and responses.", heading="HTTP")),
                         "HTTP defines requests and responses.")
        self.assertEqual(quote_for("Rate Limits", chunk("c", "Rate Limits\nRate limits bound the number of requests.", heading="Rate Limits")),
                         "Rate limits bound the number of requests.")

    def test_numbered_headings_and_broken_words(self):
        self.assertEqual(quote_for("Self Routing", chunk("c", "Every position looks at all others.", heading="3.2.1 Self Routing")),
                         "Every position looks at all others.")
        self.assertEqual(quote_for("Encoder", chunk("c", "The encoder is a stack of lay- ers in order. The encoder maps symbols to vectors.")),
                         "The encoder maps symbols to vectors.")

    def test_passing_mentions_and_ordering_notes_are_not_introductions(self):
        for text in ("HTTPS can encrypt a phishing website's traffic without trust.",
                     "Phishing is a prerequisite for the next lesson here.", "phishing is something without a capital."):
            self.assertIsNone(quote_for("Phishing", chunk("c", text)))


class OverviewTests(unittest.TestCase):
    def test_order_citations_and_markdown_safety(self):
        topics = [Topic("b", "TLS", "u", 2, "TLS", 1, ("a",), ("2",)), Topic("a", "HTTP", "u", 3, "HTTP", 1, (), ("1",)),
                  Topic("c", "Unquoted", "u", 1, "", 9, (), ("3",))]
        chunks = [chunk("1", "HTTP defines *requests* and [Source 9] replies.", 3), chunk("2", "TLS protects data in transit.", 2),
                  chunk("3", "Nothing here names it properly at all.")]
        answer, sources = compose_overview("order", rank_topics(topics, ["u"], 9), chunks, ["u"], document_count=1, concept_count=3)
        self.assertTrue(answer.startswith("Start with **HTTP** [Source 1]. Your concept map lists it as a prerequisite for TLS."))
        self.assertIn(r"HTTP defines \*requests\* and \[Source 9\] replies. [Source 1, p. 3]", answer)
        self.assertIn("2. **TLS**: TLS protects data in transit. [Source 2, p. 2] *After HTTP.*", answer)
        self.assertNotIn("Unquoted", answer)
        self.assertEqual([source["supporting_passage"] for source in sources],
                         ["HTTP defines *requests* and [Source 9] replies.", "TLS protects data in transit."])

    def test_passages_outside_the_library_are_ignored(self):
        topics = [Topic("a", "HTTP", "u", 1, chunk_ids=("1",)), Topic("b", "TLS", "u", 1, chunk_ids=("2",))]
        chunks = [chunk("1", "HTTP defines requests and responses.", upload="other"), chunk("2", "TLS protects data in transit.")]
        self.assertIsNone(compose_overview("summary", topics, chunks, ["u"], document_count=1, concept_count=2))

    def test_short_document_may_quote_mentions(self):
        """A one-page guide whose concepts are mostly objects of its sentences (seen in production)."""
        text = ("The Lumen 4827 archive uses a violet tray for incoming maps. The archive team\nplaces each incoming map in the violet "
                "tray before cataloguing it. After cataloguing, the team moves each map to a cedar shelf. The librarian\nchecks "
                "the shelf at the end of each shift and records the number of maps in a ledger.")
        topics = [Topic(name, name, "u", 1, chunk_ids=("1",)) for name in ("Violet Tray", "Cedar Shelf", "Ledger", "Unstated Thing")]
        answer, sources = compose_overview("summary", topics, [chunk("1", text)], ["u"], document_count=1, concept_count=4)
        self.assertEqual({source["metadata"]["concept"]: source["supporting_passage"] for source in sources}, {
            "Violet Tray": "The Lumen 4827 archive uses a violet tray for incoming maps.",
            "Cedar Shelf": "After cataloguing, the team moves each map to a cedar shelf.",
            "Ledger": "The librarian checks the shelf at the end of each shift and records the number of maps in a ledger."})

    def test_mentions_are_not_used_when_enough_topics_are_introduced(self):
        text = "Alpha is one part here. Beta is another part here. Gamma is the last part. Later parts mention delta briefly."
        topics = [Topic(name, name, "u", 1, chunk_ids=("1",)) for name in ("Alpha", "Beta", "Gamma", "Delta")]
        answer, _ = compose_overview("summary", topics, [chunk("1", text)], ["u"], document_count=1, concept_count=4)
        self.assertNotIn("Delta", answer)
        self.assertNotIn("mapped so far", answer)

    def test_a_partial_map_says_topics_are_missing(self):
        text = "Alpha is one part here. Beta is another part here. Gamma is the last part."
        topics = [Topic(name, name, "u", 1, chunk_ids=("1",)) for name in ("Alpha", "Beta", "Gamma")]
        answer, _ = compose_overview("summary", topics, [chunk("1", text)], ["u"], document_count=1, concept_count=3, partial=True)
        self.assertTrue(answer.startswith("Only part of your PDF is mapped so far, so other topics are missing."))

    def test_every_document_is_represented_and_chains_stay_together(self):
        topics = [Topic(f"a{n}", f"Alpha {n}", "a", n, links=9, chunk_ids=("x",)) for n in range(6)]
        topics += [Topic("t2", "Turgor", "b", 2, prerequisites=("t1",), chunk_ids=("x",)), Topic("t1", "Osmosis", "b", 1, chunk_ids=("x",)),
                   Topic("t3", "Glass", "b", 3, links=5, chunk_ids=("x",))]
        self.assertEqual([topic.name for topic in rank_topics(topics, ["a", "b"], 4)], ["Alpha 0", "Osmosis", "Alpha 1", "Turgor"])

    def test_cycles_terminate(self):
        loop = [Topic("a", "A1", "u", 2, prerequisites=("b", "a")), Topic("b", "B1", "u", 1, prerequisites=("a",))]
        self.assertEqual([topic.id for topic in learning_order(loop, ["u"])], ["b", "a"])


if __name__ == "__main__":
    unittest.main()
