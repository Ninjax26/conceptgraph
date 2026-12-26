"""Local signed tokens, no real Google account, remote storage or AI calls."""
import asyncio
from datetime import datetime, timezone, timedelta
import os
import time
import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import httpx
import jwt
import pymupdf
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.config import settings
from app.core.identity import verified_workspace, signing_keys
from app.models.document_upload import Base, DocumentUpload, WorkspaceCourse, WorkspaceUsage
from app.services.workspaces import reserve, scope_session
from app.services.upload_service import UploadService

URL = "https://localtest.supabase.co"
KEY = ec.generate_private_key(ec.SECP256R1())
PUBLIC = jwt.algorithms.ECAlgorithm.to_jwk(KEY.public_key(), as_dict=True)


def token(subject, **overrides):
    claims = dict(sub=subject, aud="authenticated", iss=URL + "/auth/v1", role="authenticated",
                  app_metadata={"provider": "google"}, iat=int(time.time()), exp=int(time.time()) + 300)
    return "Bearer " + jwt.encode({**claims, **overrides}, KEY, algorithm="ES256", headers={"kid": "local"})


class IdentityTests(unittest.IsolatedAsyncioTestCase):
    async def test_verified_google_only(self):
        user = str(uuid4())
        with patch.object(settings, "supabase_url", URL), patch.object(signing_keys, "get", return_value=PUBLIC):
            self.assertTrue(await verified_workspace(token(user)))
            for override in [dict(exp=1), dict(aud="other"), dict(iss="wrong"), dict(role="anon"),
                             dict(is_anonymous=True), dict(app_metadata={"provider": "email"})]:
                self.assertIsNone(await verified_workspace(token(user, **override)))
            self.assertIsNone(await verified_workspace("Bearer old-shared-credential"))
            with patch.object(signing_keys, "get", return_value=jwt.algorithms.ECAlgorithm.to_jwk(
                    ec.generate_private_key(ec.SECP256R1()).public_key(), as_dict=True)):
                self.assertIsNone(await verified_workspace(token(user)))


@unittest.skipUnless(os.getenv("CG_TEST_SOCKET"), "needs a disposable local Postgres socket")
class WorkspaceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        directory = os.environ["CG_TEST_SOCKET"]
        assert os.path.isabs(directory)
        schema = "test_" + uuid4().hex
        engine = create_async_engine("postgresql+asyncpg:///postgres", connect_args={
            "host": directory, "port": 58672, "server_settings": {"search_path": schema}})
        async with engine.begin() as conn:
            await conn.execute(text(f"CREATE SCHEMA {schema}"))
            await conn.run_sync(Base.metadata.create_all)
            # Additive migration and rollback on an empty personal store.
            for table in [WorkspaceCourse, WorkspaceUsage]:
                await conn.run_sync(table.__table__.drop)
            await conn.run_sync(Base.metadata.create_all)
        self.sessions = async_sessionmaker(engine, expire_on_commit=False, autoflush=False)

        async def cleanup():
            async with engine.begin() as conn:
                await conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
            await engine.dispose()
        self.addAsyncCleanup(cleanup)

    async def test_parallel_cap(self):
        from fastapi import HTTPException

        async def attempt(user):
            async with self.sessions() as session:
                scope_session(session, user)
                try:
                    await reserve(session, "questions")
                    return 1
                except HTTPException as exc:
                    self.assertEqual(exc.status_code, 429)
                    return 0

        with patch.object(settings, "personal_questions", 3):
            self.assertEqual(sum(await asyncio.gather(*(attempt("a") for _ in range(16)))), 3)
            self.assertEqual(await attempt("b"), 1)

    async def test_two_accounts(self):
        from app.main import app
        from app.api.endpoints import ingest
        from app.services.resource_budget_service import resource_budget_service
        from app.services.course_service import CourseService
        from app.core.processing import ProcessingStage

        with pymupdf.open() as doc:
            doc.new_page().insert_text((25, 50), "Synthetic course")
            pdf = doc.tobytes()
        objects = {}
        a, b = [{"Authorization": token(str(uuid4()))} for _ in range(2)]
        for target, field, value in [
            (settings, "supabase_url", URL), (signing_keys, "get", AsyncMock(return_value=PUBLIC)),
            (ingest.processing_coordinator, "submit", AsyncMock()),
            (ingest.storage_service, "put_pdf", objects.__setitem__),
            (ingest.storage_service, "get_bytes", objects.__getitem__),
        ]:
            self.enterContext(patch.object(target, field, value))
        self.enterContext(patch("app.core.database.AsyncSessionLocal", self.sessions))
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="http://local/api/v1/") as client:
            self.assertEqual((await client.get("public/sample")).status_code, 200)
            self.assertEqual((await client.get("ingest/courses")).status_code, 401)

            async def upload(headers, name="Algorithms"):
                return await client.post("ingest/upload", headers=headers, data={"course_id": name},
                                         files={"file": ("same.pdf", pdf, "application/pdf")})
            uploaded = []
            for headers in (a, b):
                self.assertEqual((await client.get("ingest/courses", headers=headers)).json(), [])
                response = await upload(headers)
                self.assertEqual(response.status_code, 202, response.text)
                uploaded.append(response.json())
                self.assertEqual((await upload(headers)).json()["upload_id"], uploaded[-1]["upload_id"])
                self.assertEqual((await upload(headers, "Other")).status_code, 429)
                stats = (await client.get("auth/usage", headers=headers)).json()["used"]
                self.assertEqual((stats["documents"], stats["courses"], stats["uploads"]), (1, 1, 1))
            self.assertEqual(len(objects), 2)
            first, second = uploaded
            self.assertNotEqual(first["course_id"], second["course_id"])
            path = "ingest/uploads/" + first["upload_id"]
            self.assertEqual((await client.get(path + "/preview", headers=a)).content, pdf)
            for url in (path + "/preview", path + "/extraction/1", "ingest/status/" + first["task_id"]):
                self.assertEqual((await client.get(url, headers=b)).status_code, 404)
            for url in ("ingest/uploads", "ingest/uploads/page", "ingest/courses"):
                response = await client.get(url, headers=b)
                self.assertEqual(response.status_code, 200)
                self.assertNotIn(first["course_id"], response.text)
                self.assertIn(second["course_id"], response.text)
            self.assertEqual((await client.delete(path, headers=b)).status_code, 404)
            self.assertEqual((await client.post(path + "/retry", headers=b)).status_code, 404)
            async with self.sessions() as db:
                for record in (await db.scalars(select(DocumentUpload))).all():
                    record.stage = ProcessingStage.READY.value
                    record.status = "ready"
                    record.processed_chunk_count = 1
                await db.commit()
                self.assertEqual(await UploadService().list_expired_upload_ids(
                    db, created_before=datetime.now(timezone.utc) + timedelta(days=1)), [])
            async with self.sessions() as db:
                scope_session(db, None)
                self.assertEqual(await CourseService().list_summaries(db), [])
            async with self.sessions() as db:
                scope_session(db, await verified_workspace(a["Authorization"]))
                context = await CourseService().get_ready_context(db, "algorithms")
                self.assertEqual(context.graph_course_ids, [first["course_id"]])
                self.assertEqual(context.document_ids, [first["upload_id"]])
                self.assertEqual((await resource_budget_service.usage(db)).documents, 2)
            response = await client.post("query", headers=b, json={"course_id": first["course_id"], "question": "What?"})
            self.assertEqual(response.status_code, 404, response.text)
            self.assertEqual((await client.get(f"courses/{first['course_id']}/revisions", headers=b)).status_code, 404)
            self.assertEqual((await client.get("auth/usage", headers=b)).json()["used"]["questions"], 0)
            async def synthetic(request, service, context, progress):
                return ({"graph_context": [{"id": context.document_ids[0]}], "graph_metadata": {"timings": {}}},
                        [], dict(level="insufficient", score=0, evidence_count=0, reason="offline"))

            with patch.object(settings, "personal_questions", 1), patch.object(settings, "personal_free_refusals", 0), patch(
                "app.api.endpoints.query._select_evidence", side_effect=synthetic
            ) as select_evidence:
                question = {"course_id": "Algorithms", "question": "Explain sorting"}
                for headers, document in zip((a, b), uploaded):
                    result = await client.post("query", headers=headers, json=question)
                    self.assertEqual(result.status_code, 200, result.text)
                    self.assertEqual(result.json()["graph_context"], [{"id": document["upload_id"]}])
                    blocked = await client.post("query", headers=headers, json=question)
                    self.assertEqual(blocked.status_code, 429)
                self.assertEqual(select_evidence.await_count, 2)
            with patch.object(settings, "personal_courses", 1):
                self.assertEqual((await upload(a, "Another")).status_code, 429)
            with patch.object(settings, "personal_documents", 1):
                self.assertEqual((await upload(a, "Another")).status_code, 429)
            with patch.object(settings, "personal_uploads", 1):
                self.assertEqual((await upload(a, "Another")).status_code, 429)
                # Reprocessing a stored PDF still works with no uploads left, and has its own limit.
                async def read_by_old_reader():
                    async with self.sessions() as db:
                        record = await db.get(DocumentUpload, first["upload_id"])
                        record.stage, record.status, record.result_json = ProcessingStage.READY.value, "ready", {"chunks_indexed": 1}
                        await db.commit()
                await read_by_old_reader()
                self.assertIn("nothing was uploaded or counted", (await upload(a)).json()["message"])
                with patch.object(ingest.storage_service, "exists", objects.__contains__), patch.object(settings, "personal_retries", 1):
                    again = await client.post(path + "/retry", headers=a)
                    self.assertEqual(again.status_code, 200, again.text)
                    used = (await client.get("auth/usage", headers=a)).json()["used"]
                    self.assertEqual((used["uploads"], used["retries"], used["documents"]), (1, 1, 1))
                    await read_by_old_reader()
                    self.assertIn("(1 retries)", (await client.post(path + "/retry", headers=a)).json()["detail"])
                await read_by_old_reader()
            self.assertEqual(len(objects), 2)
            with patch.object(ingest.storage_service, "delete", objects.pop), patch.object(
                ingest.document_processing_service.ingestion_service, "cleanup_upload", AsyncMock()
            ):
                deleted = await client.delete(path, headers=a)
                self.assertEqual(deleted.status_code, 204, deleted.text)
            self.assertEqual(len(objects), 1)
            self.assertEqual((await client.get("auth/usage", headers=a)).json()["used"]["courses"], 0)
            self.assertEqual((await client.get("auth/usage", headers=a)).json()["used"]["uploads"], 1)
            self.assertEqual((await client.get("ingest/uploads/" + second["upload_id"] + "/preview",
                                               headers=b)).content, pdf)
