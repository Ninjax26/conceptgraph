"""Saved answers: kept for the person who asked, replaced when asked again, gone with their source."""
import json
import os
import unittest
from unittest.mock import AsyncMock, patch

from sqlalchemy import func, select

from app.api.endpoints import ingest
from app.models.document_upload import SavedAnswer, WorkspacePreference
from app.services import saved_answers
from app.services.demo_retention_service import demo_retention_service
from tests import test_account_hardening as hardening
from tests.test_account_hardening import client, settings


@unittest.skipUnless(os.getenv("CG_TEST_SOCKET"), "needs a disposable local Postgres socket")
class SavedAnswerTests(unittest.IsolatedAsyncioTestCase):
    upload, ready = hardening.IsolationMatrixTests.upload, hardening.IsolationMatrixTests.ready

    async def asyncSetUp(self):
        await hardening.IsolationMatrixTests.asyncSetUp(self)
        for target, field, value in [
            (ingest.storage_service, "delete", self.objects.pop), (demo_retention_service.storage, "delete", self.objects.pop),
            (ingest.document_processing_service.ingestion_service, "cleanup_upload", AsyncMock()),
            (settings, "graph_projection_fencing_enabled", False), (settings, "personal_questions", 500), (settings, "personal_uploads", 9),
            (settings, "rate_limit_expensive_per_minute", 500),
        ]:
            self.enterContext(patch.object(target, field, value))
        self.cited = []
        self.concepts = []

        async def evidence(request, service, context, progress):
            sources = [{"source_id": f"s{i}", "document_id": key, "document_name": "a.pdf", "page_number": 1, "supporting_passage": "Text."}
                       for i, key in enumerate(self.cited or context.document_ids[:1])]
            return ({"graph_context": self.concepts, "graph_metadata": {"timings": {}}, "chunks": []}, [] if self.cited is None else sources,
                    dict(level="high", score=0.9, evidence_count=1, reason="ok"))
        self.enterContext(patch("app.api.endpoints.query._select_evidence", side_effect=evidence))
        answer = AsyncMock()
        answer.synthesize_with_metadata.side_effect = lambda **_: type("G", (), dict(
            answer="An answer [Source 1].", provider_used="groq", failover_used=False, failover_reason=None))()
        self.enterContext(patch("app.api.endpoints.query.get_synthesis_service", return_value=answer))

    async def pdf(self, http, headers, label="one"):
        document = (await self.upload(http, headers, label=label)).json()
        await self.ready()
        return document

    async def ask(self, http, document, question="What is sorting?", headers=None, **extra):
        response = await http.post("query", headers=headers or self.a, json={"course_id": document["course_id"], "question": question, **extra})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    async def saved(self, http, headers=None):
        return (await http.get("answers", headers=headers or self.a)).json()

    async def test_an_answer_reopens_exactly_and_asking_again_replaces_it(self):
        async with client() as http:
            document = await self.pdf(http, self.a)
            first = await self.ask(http, document)
            opened = (await http.get("answers/" + first["answer_id"], headers=self.a)).json()
            self.assertEqual((opened["question"], opened["course_id"], opened["response"]), ("What is sorting?", document["course_id"], first))
            second = await self.ask(http, document, "  what is  SORTING? ")
            page = await self.saved(http)
            self.assertEqual([row["id"] for row in page["answers"]], [second["answer_id"]])
            self.assertNotEqual(first["answer_id"], second["answer_id"])
            self.assertEqual((page["saving"], page["answers"][0]["course_name"], page["answers"][0]["documents"]), (True, "ALGORITHMS", 1))
            self.assertEqual((await http.get("answers/" + first["answer_id"], headers=self.a)).status_code, 404)

    async def test_comparisons_refusals_and_a_switched_off_account_save_nothing(self):
        async with client() as http:
            document = await self.pdf(http, self.a)
            self.assertIsNone((await self.ask(http, document, save=False))["answer_id"])
            self.cited = None
            self.assertIsNone((await self.ask(http, document, "Refused?"))["answer_id"])
            self.cited = []
            kept = (await self.ask(http, document, "Kept?"))["answer_id"]
            self.assertEqual((await http.put("answers/settings", headers=self.a, json={"saving": False})).status_code, 204)
            self.assertIsNone((await self.ask(http, document, "Not kept?"))["answer_id"])
            page = await self.saved(http)
            self.assertEqual((page["saving"], [row["id"] for row in page["answers"]]), (False, [kept]))
            await http.put("answers/settings", headers=self.a, json={"saving": True})
            self.assertIsNotNone((await self.ask(http, document, "Again?"))["answer_id"])

    async def test_removing_one_all_and_only_ones_own(self):
        async with client() as http:
            mine, other = await self.pdf(http, self.a), await self.pdf(http, self.b, "other")
            ids = [(await self.ask(http, mine, question))["answer_id"] for question in ("One?", "Two?", "Three?")]
            theirs = (await self.ask(http, other, headers=self.b))["answer_id"]
            self.assertEqual((await http.delete("answers/" + theirs, headers=self.a)).status_code, 404)
            self.assertEqual((await http.delete("answers/" + ids[0], headers=self.a)).status_code, 204)
            self.assertEqual([row["id"] for row in (await self.saved(http))["answers"]], [ids[2], ids[1]])
            self.assertEqual((await http.delete("answers", headers=self.a)).json(), {"removed": 2})
            self.assertEqual([row["id"] for row in (await self.saved(http, self.b))["answers"]], [theirs])

    async def test_deleting_a_pdf_or_the_account_removes_what_cites_it(self):
        async with client() as http:
            one, two = await self.pdf(http, self.a, "one"), await self.pdf(http, self.a, "two")
            self.cited = [one["upload_id"]]
            await self.ask(http, one, "First?")
            self.cited = [two["upload_id"]]
            second = await self.ask(http, two, "Second?")
            self.assertEqual((await http.delete("ingest/uploads/" + one["upload_id"], headers=self.a)).status_code, 204)
            self.assertEqual([row["id"] for row in (await self.saved(http))["answers"]], [second["answer_id"]])
            # An answer finished after its PDF was deleted is shown but not kept.
            self.cited = [one["upload_id"]]
            self.assertIsNone((await self.ask(http, two, "Late?"))["answer_id"])
            await http.put("answers/settings", headers=self.a, json={"saving": False})
            self.assertEqual((await http.delete("auth/account", headers=self.a)).status_code, 200)
            async with self.sessions() as db:
                self.assertEqual([await db.scalar(select(func.count()).select_from(table)) for table in (SavedAnswer, WorkspacePreference)], [0, 0])

    async def test_the_oldest_make_room_and_large_maps_are_left_out(self):
        async with client() as http:
            document = await self.pdf(http, self.a)
            with patch.object(saved_answers, "MAX_ANSWERS", 2):
                ids = [(await self.ask(http, document, question))["answer_id"] for question in ("One?", "Two?", "Three?")]
                self.assertEqual([row["id"] for row in (await self.saved(http))["answers"]], [ids[2], ids[1]])
            self.concepts = [{"id": "x" * 300_000}]
            large = await self.ask(http, document, "Large?")
            opened = (await http.get("answers/" + large["answer_id"], headers=self.a)).json()["response"]
            self.assertEqual((opened["graph_context"], opened["graph_metadata"]["filter_reason"], opened["answer"]), ([], "map_not_saved", large["answer"]))

    async def test_a_streamed_answer_names_its_saved_copy(self):
        async with client() as http:
            document = await self.pdf(http, self.a)
            response = await http.post("query", headers=self.a | {"Accept": "application/x-ndjson"},
                                       json={"course_id": document["course_id"], "question": "Streamed?"})
            events = [json.loads(line) for line in response.text.splitlines()]
            answer_id = next(event["result"]["answer_id"] for event in events if "result" in event)
            opened = (await http.get("answers/" + answer_id, headers=self.a)).json()["response"]
            self.assertEqual(opened["answer"], "".join(event.get("text", "") for event in events))

    async def test_a_failed_save_never_costs_the_answer(self):
        async with client() as http:
            document = await self.pdf(http, self.a)
            with patch.object(saved_answers, "is_saving", AsyncMock(side_effect=ConnectionError("database"))):
                result = await self.ask(http, document)
            self.assertEqual((result["answer"], result["answer_id"]), ("An answer [Source 1].", None))


if __name__ == "__main__":
    unittest.main()
