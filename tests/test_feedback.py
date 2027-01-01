"""Votes hold no text; reports are shared by choice, seen by the owner, and deleted with their source."""
import os
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from sqlalchemy import select, update

from app.api.endpoints import ingest
from app.core.identity import verified_workspace
from app.models.document_upload import AnswerFeedback, DocumentUpload
from app.services import feedback_service
from app.services.demo_retention_service import demo_retention_service
from app.services.feedback_service import purge_old_reports
from tests import test_account_hardening as hardening
from tests.test_account_hardening import client, settings


@unittest.skipUnless(os.getenv("CG_TEST_SOCKET"), "needs a disposable local Postgres socket")
class FeedbackTests(unittest.IsolatedAsyncioTestCase):
    upload, ready = hardening.IsolationMatrixTests.upload, hardening.IsolationMatrixTests.ready

    async def asyncSetUp(self):
        await hardening.IsolationMatrixTests.asyncSetUp(self)
        for target, field, value in [
            (ingest.storage_service, "delete", self.objects.pop), (demo_retention_service.storage, "delete", self.objects.pop),
            (ingest.document_processing_service.ingestion_service, "cleanup_upload", AsyncMock()),
            (settings, "graph_projection_fencing_enabled", False),
            (settings, "owner_account_id", await verified_workspace(self.b["Authorization"])),
        ]:
            self.enterContext(patch.object(target, field, value))

    async def pdf(self, http, headers, label="one"):
        with patch.object(settings, "personal_uploads", 9):
            document = (await self.upload(http, headers, label=label)).json()
        await self.ready()
        return document

    @staticmethod
    def vote(document, verdict="wrong", *, report=True, **changes):
        body = {"course_id": document["course_id"], "verdict": verdict, "refused": False, "provider": "groq",
                "retrieval_mode": "two_hop", "confidence": "high", **changes}
        if report:
            body["report"] = {"reason": "incorrect", "comment": " The year is wrong.\0 ", "question": "When?", "answer": "In 1999 [Source 1].",
                              "sources": [{"document_id": document["upload_id"], "page": 1}]}
        return body

    async def rows(self):
        async with self.sessions() as db:
            return (await db.scalars(select(AnswerFeedback).order_by(AnswerFeedback.created_at))).all()

    async def seen(self, http, **params):
        response = await http.get("feedback", headers=self.b, params=params)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    async def test_votes_hold_no_text_and_can_be_changed(self):
        async with client() as http:
            document, answer = await self.pdf(http, self.a), str(uuid4())

            async def send(**options):
                response = await http.put(f"feedback/{answer}", headers=self.a, json=self.vote(document, **options))
                self.assertEqual(response.status_code, 204, response.text)
                rows = await self.rows()
                self.assertEqual(len(rows), 1)
                return rows[0]

            self.assertIsNone((await send(report=False)).detail)
            row = await send()
            self.assertEqual((row.reason, row.detail["comment"], row.detail["sources"]),
                             ("incorrect", "The year is wrong.", [{"document": "one.pdf", "page": 1}]))
            self.assertIsNotNone((await send(report=False)).detail)  # Voting "wrong" again keeps the report.
            row = await send(verdict="right")
            self.assertEqual((row.verdict, row.reason, row.detail), ("right", None, None))

    async def test_only_the_owner_reads_reports_and_never_sees_who_wrote_them(self):
        async with client() as http:
            document, own = await self.pdf(http, self.a), await self.pdf(http, self.b, "own")
            workspace = await verified_workspace(self.a["Authorization"])
            await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(document))
            await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(document, "right", report=False))
            await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(document, "right", report=False, refused=True))
            await http.put(f"feedback/{uuid4()}", headers=self.b, json=self.vote(own))

            self.assertEqual((await http.get("feedback", headers=self.a)).status_code, 404)
            page = await self.seen(http)
            self.assertEqual(page["others"], {"right": 1, "wrong": 1, "refused_right": 1, "refused_wrong": 0, "people": 1})
            self.assertEqual((page["yours"]["wrong"], page["reasons"], page["open_reports"]), (1, {"incorrect": 1}, 2))
            self.assertEqual([report["yours"] for report in page["reports"]], [True, False])
            self.assertNotIn(workspace, str(page))
            self.assertNotIn(document["upload_id"], str(page))

            report = page["reports"][1]["id"]
            path = f"feedback/reports/{report}"
            self.assertEqual((await http.put(path, headers=self.a, json={"resolved": True})).status_code, 404)
            self.assertEqual((await http.put(path, headers=self.b, json={"resolved": True})).status_code, 204)
            self.assertEqual(len((await self.seen(http))["reports"]), 1)
            self.assertEqual([item["id"] for item in (await self.seen(http, resolved=True))["reports"]], [report])
            with patch.object(settings, "owner_account_id", ""):
                self.assertEqual((await http.get("feedback", headers=self.b)).status_code, 404)
                self.assertFalse((await http.get("auth/usage", headers=self.b)).json()["owner"])
            usage = (await http.get("auth/usage", headers=self.a)).json()
            self.assertEqual((usage["account_id"], usage["owner"]), (workspace, False))

    async def test_another_accounts_course_or_pdf_cannot_be_named(self):
        async with client() as http:
            mine, other = await self.pdf(http, self.a), await self.pdf(http, self.b, "other")
            self.assertEqual((await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(other))).status_code, 404)
            mixed = self.vote(mine)
            mixed["report"]["sources"][0]["document_id"] = other["upload_id"]
            response = await http.put(f"feedback/{uuid4()}", headers=self.a, json=mixed)
            self.assertEqual(response.status_code, 409)
            self.assertNotIn("other.pdf", response.text)
            self.assertEqual(await self.rows(), [])

    async def test_deleting_a_pdf_removes_the_reports_that_cite_it(self):
        async with client() as http:
            first, second = await self.pdf(http, self.a, "one"), await self.pdf(http, self.a, "two")
            for document in (first, second):
                await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(document))
            refusal = self.vote(second, refused=True)
            refusal["report"].update(sources=[], reason="should_answer")
            await http.put(f"feedback/{uuid4()}", headers=self.a, json=refusal)

            self.assertEqual((await http.delete("ingest/uploads/" + first["upload_id"], headers=self.a)).status_code, 204)
            self.assertEqual([row.detail is None for row in await self.rows()], [True, False, False])
            self.assertEqual((await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(first))).status_code, 409)
            # The last PDF takes the course with it, and with that every remaining question.
            await http.delete("ingest/uploads/" + second["upload_id"], headers=self.a)
            self.assertEqual([(row.verdict, row.detail) for row in await self.rows()], [("wrong", None)] * 3)

    async def test_deleting_the_account_removes_votes(self):
        async with client() as http:
            for headers, label in ((self.a, "one"), (self.b, "own")):
                await http.put(f"feedback/{uuid4()}", headers=headers, json=self.vote(await self.pdf(http, headers, label)))
            self.assertEqual((await http.delete("auth/account", headers=self.a)).status_code, 200)
            self.assertEqual([row.workspace for row in await self.rows()], [settings.owner_account_id])

    async def test_old_text_is_purged_but_the_vote_stays(self):
        async with client() as http:
            document = await self.pdf(http, self.a)
            for _ in range(2):
                await http.put(f"feedback/{uuid4()}", headers=self.a, json=self.vote(document))
            async with self.sessions() as db:
                await db.execute(update(AnswerFeedback).where(AnswerFeedback.id == (await self.rows())[0].id)
                                 .values(updated_at=datetime.now(timezone.utc) - timedelta(days=91)))
                await db.commit()
                self.assertEqual(await purge_old_reports(db), 1)
                self.assertEqual(await purge_old_reports(db), 0)
            self.assertEqual(sorted(row.detail is None for row in await self.rows()), [False, True])

    async def test_a_day_has_a_limit_and_bad_input_is_refused(self):
        async with client() as http:
            document, answer = await self.pdf(http, self.a), str(uuid4())
            with patch.object(feedback_service, "VOTES_PER_DAY", 1):
                for key, expected in ((answer, 204), (answer, 204), (str(uuid4()), 429)):
                    response = await http.put(f"feedback/{key}", headers=self.a, json=self.vote(document, report=False))
                    self.assertEqual(response.status_code, expected)
            for body in (self.vote(document, "maybe"), self.vote(document, provider="<b>"), {**self.vote(document), "workspace": "x"}):
                self.assertEqual((await http.put(f"feedback/{uuid4()}", headers=self.a, json=body)).status_code, 422)
            self.assertEqual((await http.put("feedback/not-an-id", headers=self.a, json=self.vote(document))).status_code, 422)
            async with self.sessions() as db:
                self.assertEqual(len((await db.scalars(select(DocumentUpload))).all()), 1)


if __name__ == "__main__":
    unittest.main()
