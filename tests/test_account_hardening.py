"""Limits, sign-in outages and route-by-route isolation for personal accounts. No network."""
import asyncio
import os
import time
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import httpx
import pymupdf
from sqlalchemy import select

from app.core.body_limit import DEFAULT_LIMIT, BodyLimitMiddleware
from app.core.config import settings
from app.core.identity import SigningKeys, signing_keys, verified_workspace
from app.main import app
from app.models.document_upload import DocumentUpload, PageTextCorrection, SavedAnswer
from app.services.security_service import rate_limit_service, workspace_rate_limit_service
from tests import test_personal_workspaces as personal
from tests.test_personal_workspaces import PUBLIC, URL, token

API = "/api/v1"
# Every route is listed here. A new one fails test_every_route_is_classified
# until someone decides whether it can reveal another account's data.
PUBLIC_ROUTES = {
    ("GET", "/health"), ("GET", "/ready"), ("GET", "/auth/session"), ("POST", "/auth/session"),
    ("GET", "/public/sample"), ("GET", "/public/sample/uploads/{upload_id}/preview"),
}
CALLER_ONLY = {  # Take no identifier; must return only the caller's records.
    ("GET", "/auth/usage"), ("DELETE", "/auth/session"), ("DELETE", "/auth/account"), ("GET", "/ingest/uploads"), ("GET", "/ingest/uploads/page"),
    ("GET", "/ingest/courses"), ("GET", "/ingest/resources"), ("GET", "/providers/status"),
    ("POST", "/ingest/upload"), ("GET", "/answers"), ("DELETE", "/answers"), ("PUT", "/answers/settings"),
}
BY_IDENTIFIER = {  # Take an identifier; another account's must look like it does not exist.
    ("GET", "/ingest/status/{task_id}"), ("POST", "/ingest/uploads/{upload_id}/retry"),
    ("GET", "/ingest/uploads/{upload_id}/preview"), ("DELETE", "/ingest/uploads/{upload_id}"),
    ("GET", "/ingest/uploads/{upload_id}/extraction/{page_number}"),
    ("POST", "/ingest/uploads/{upload_id}/extraction/{page_number}"),
    ("GET", "/courses/{course_id}/starters"), ("GET", "/courses/{course_id}/revisions"), ("POST", "/courses/{course_id}/revisions/compare"),
    ("POST", "/query"), ("GET", "/answers/{answer_id}"), ("DELETE", "/answers/{answer_id}"),
}
NAMED_IN_BODY = {("PUT", "/feedback/{answer_id}")}  # Another account's course or PDF: see test_feedback.
OWNER_ONLY = {  # Read other people's reports; anyone else is told they do not exist.
    ("GET", "/feedback"), ("PUT", "/feedback/reports/{report_id}"),
}


def client(**options):
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app, **options), base_url="http://local" + API + "/")


class SignedInCase(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.object(settings, "supabase_url", URL))
        self.enterContext(patch.object(signing_keys, "get", AsyncMock(return_value=PUBLIC)))
        for service in (rate_limit_service, workspace_rate_limit_service):
            await service.close()
            self.addAsyncCleanup(service.close)


class RouteCoverageTests(unittest.TestCase):
    def test_every_route_is_classified(self):
        served = {(method.upper(), path.removeprefix(API)) for path, item in app.openapi()["paths"].items()
                  for method in item}
        self.assertEqual(served, PUBLIC_ROUTES | CALLER_ONLY | BY_IDENTIFIER | NAMED_IN_BODY | OWNER_ONLY)


class LimitTests(SignedInCase):
    async def test_every_private_route_needs_a_token(self):
        async with client() as http:
            for method, path in CALLER_ONLY | BY_IDENTIFIER | NAMED_IN_BODY | OWNER_ONLY:
                path = path.replace("{page_number}", "1").replace("{", "").replace("}", "")
                for headers in ({}, {"Authorization": "Bearer nonsense"}):
                    response = await http.request(method, path.lstrip("/"), headers=headers)
                    self.assertEqual(response.status_code, 401, (method, path))

    async def test_oversized_bodies_are_refused_before_being_read(self):
        consumed = 0

        async def endless():
            nonlocal consumed
            for _ in range(64):
                consumed += 1024 * 1024
                yield b"a" * (1024 * 1024)

        async with client() as http:
            declared = await http.post("auth/session", content=b"a" * (DEFAULT_LIMIT + 1))
            self.assertEqual(declared.status_code, 413)
            streamed = await http.post("auth/session", content=endless(), headers={"content-type": "application/json"})
            self.assertEqual(streamed.status_code, 413)
            self.assertLessEqual(consumed, DEFAULT_LIMIT + 2 * 1024 * 1024)
            upload = await http.post("ingest/upload", headers={"Authorization": token(str(uuid4()))},
                                     files={"file": ("a.pdf", b"%PDF-" + b"a" * (12 * 1024 * 1024), "application/pdf")})
            self.assertEqual(upload.status_code, 413)

    async def test_body_limit_leaves_other_errors_alone(self):
        async def broken(scope, receive, send):
            raise RuntimeError("unrelated")
        with self.assertRaisesRegex(RuntimeError, "unrelated"):
            await BodyLimitMiddleware(broken)({"type": "http", "path": "/", "headers": []}, None, None)

    async def test_limits_follow_the_account_not_the_address(self):
        first, second = token(str(uuid4())), token(str(uuid4()))
        with patch.object(settings, "rate_limit_requests_per_minute", 2), \
                patch.object(settings, "client_ip_header", "CF-Connecting-IP"):
            async with client() as http:
                async def call(auth, address):
                    return (await http.get("providers/status", headers={
                        "Authorization": auth, "CF-Connecting-IP": address})).status_code
                self.assertEqual([await call(first, f"203.0.113.{n}") for n in range(3)], [200, 200, 429])
                self.assertEqual(await call(second, "203.0.113.0"), 200)

    async def test_anonymous_flood_cannot_lock_out_accounts(self):
        window = int(time.time()) // 60
        rate_limit_service._last_cleanup_window = window
        rate_limit_service._counts = {f"k{n}": (window, 1) for n in range(10_000)}
        async with client() as http:
            response = await http.get("providers/status", headers={"Authorization": token(str(uuid4()))})
        self.assertEqual(response.status_code, 200)

    async def test_rejected_tokens_are_rate_limited(self):
        with patch.object(settings, "rate_limit_public_per_minute", 2):
            async with client() as http:
                codes = [(await http.get("auth/usage", headers={"Authorization": "Bearer x"})).status_code
                         for _ in range(3)]
        self.assertEqual(codes, [401, 401, 429])

    async def test_provider_status_hides_shared_activity(self):
        async with client() as http:
            body = (await http.get("providers/status", headers={"Authorization": token(str(uuid4()))})).json()
        self.assertEqual(set(body), {"primary", "fallback_order", "providers"})
        for provider in body["providers"]:
            self.assertEqual(set(provider), {"name", "configured", "available"})


class SigningKeyOutageTests(unittest.IsolatedAsyncioTestCase):
    def outage(self):
        return patch("httpx.AsyncClient.get", side_effect=httpx.ConnectError("down"))

    async def test_short_outage_keeps_people_signed_in(self):
        keys = SigningKeys()
        keys.keys, keys.fetched = {"local": PUBLIC}, time.monotonic()
        with self.outage():
            for _ in range(2):
                self.assertEqual(await keys.get(URL, "local"), PUBLIC)

    async def test_long_outage_is_unavailable_not_invalid(self):
        keys = SigningKeys()
        keys.keys, keys.fetched = {"local": PUBLIC}, time.monotonic() - keys.STALE_SECONDS - 1
        with self.outage(), patch.object(settings, "supabase_url", URL), \
                patch("app.core.identity.signing_keys", keys):
            for _ in range(2):
                with self.assertRaises(httpx.HTTPError):
                    await verified_workspace(token(str(uuid4())))

    async def test_rotated_out_key_is_rejected(self):
        keys = SigningKeys()
        keys.keys, keys.fetched, keys.expires = {"new": PUBLIC}, time.monotonic(), time.monotonic() + 300
        with patch.object(settings, "supabase_url", URL), patch("app.core.identity.signing_keys", keys):
            self.assertIsNone(await verified_workspace(token(str(uuid4()))))


@unittest.skipUnless(os.getenv("CG_TEST_SOCKET"), "needs a disposable local Postgres socket")
class IsolationMatrixTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await personal.WorkspaceTests.asyncSetUp(self)
        from app.api.endpoints import ingest
        self.objects = {}
        for target, field, value in [
            (settings, "supabase_url", URL), (signing_keys, "get", AsyncMock(return_value=PUBLIC)),
            (ingest.processing_coordinator, "submit", AsyncMock()),
            (ingest.storage_service, "put_pdf", self.objects.__setitem__),
            (ingest.storage_service, "get_bytes", self.objects.__getitem__),
            (ingest.storage_service, "exists", self.objects.__contains__),
        ]:
            self.enterContext(patch.object(target, field, value))
        self.enterContext(patch("app.core.database.AsyncSessionLocal", self.sessions))
        self.a, self.b = [{"Authorization": token(str(uuid4()))} for _ in range(2)]

    async def upload(self, http, headers, pages=1, name="Algorithms", label="page"):
        with pymupdf.open() as doc:
            for number in range(pages):
                doc.new_page().insert_text((25, 50), f"{label} {number}")
            data = doc.tobytes()
        return await http.post("ingest/upload", headers=headers, data={"course_id": name},
                               files={"file": (f"{label}.pdf", data, "application/pdf")})

    async def ready(self):
        async with self.sessions() as db:
            for record in (await db.scalars(select(DocumentUpload))).all():
                record.stage, record.status, record.processed_chunk_count = "READY", "ready", 1
            await db.commit()

    async def test_another_accounts_identifiers_do_not_exist(self):
        async with client() as http:
            mine = [(await self.upload(http, self.a, label="one")).json()]
            await self.ready()
            mine.append((await self.upload(http, self.a, label="two")).json())
            await self.ready()
            await self.upload(http, self.b, label="other")
            await self.ready()
            async with self.sessions() as db:
                answer = SavedAnswer(id=str(uuid4()), workspace=await verified_workspace(self.a["Authorization"]), course_id=mine[0]["course_id"],
                                     question_key="k", question="What?", response={"sources": []}, document_ids=[mine[0]["upload_id"]])
                db.add(answer)
                await db.commit()
            ids = {"answer_id": answer.id, "upload_id": mine[0]["upload_id"], "task_id": mine[0]["task_id"],
                   "course_id": mine[0]["course_id"], "page_number": 1}
            edit = {"source_sha256": "0" * 64, "task_id": mine[0]["task_id"], "revision": 0, "text": "changed"}
            bodies = {
                "/query": {"course_id": ids["course_id"], "question": "What?"},
                "/courses/{course_id}/revisions/compare": {
                    "earlier_id": mine[0]["upload_id"], "later_id": mine[1]["upload_id"]},
                "/ingest/uploads/{upload_id}/extraction/{page_number}": edit,
            }
            for method, path in sorted(BY_IDENTIFIER):
                response = await http.request(method, path.format(**ids).lstrip("/"), headers=self.b,
                                              json=bodies.get(path) if method == "POST" else None)
                self.assertEqual(response.status_code, 404, (method, path, response.text))
            for method, path in sorted(CALLER_ONLY):
                if method == "GET":
                    text = (await http.get(path.lstrip("/"), headers=self.b)).text
                    for secret in (*[m["upload_id"] for m in mine], ids["course_id"], "one.pdf"):
                        self.assertNotIn(secret, text, path)
            async with self.sessions() as db:
                self.assertEqual(len((await db.scalars(select(DocumentUpload))).all()), 3)
                self.assertEqual((await db.scalars(select(PageTextCorrection))).all(), [])
                self.assertEqual(len((await db.scalars(select(SavedAnswer))).all()), 1)

    async def test_comparison_cannot_mix_accounts(self):
        async with client() as http:
            mine = (await self.upload(http, self.a, label="one")).json()
            other = (await self.upload(http, self.b, label="other")).json()
            await self.ready()
            response = await http.post(f"courses/{mine['course_id']}/revisions/compare", headers=self.a,
                                       json={"earlier_id": mine["upload_id"], "later_id": other["upload_id"]})
            self.assertEqual(response.status_code, 404)

    async def test_page_allowance(self):
        with patch.object(settings, "personal_pages", 5):
            async with client() as http:
                self.assertEqual((await self.upload(http, self.a, pages=4)).status_code, 202)
                await self.ready()
                refused = await self.upload(http, self.a, pages=2, label="long")
                self.assertEqual(refused.status_code, 429)
                self.assertIn("room for 1", refused.json()["detail"])
                used = (await http.get("auth/usage", headers=self.a)).json()["used"]
                self.assertEqual((used["pages"], used["uploads"], used["documents"]), (4, 1, 1))
                self.assertEqual((await self.upload(http, self.b, pages=5)).status_code, 202)
        self.assertEqual(len(self.objects), 2)

    async def test_account_deletion_removes_only_the_callers_data(self):
        from app.api.endpoints import ingest
        from app.models.document_upload import Course, WorkspaceUsage
        from app.services.demo_retention_service import demo_retention_service
        cleaned = AsyncMock()
        for target, field, value in [
            (demo_retention_service.storage, "delete", lambda key: self.objects.pop(key)),
            (ingest.document_processing_service.ingestion_service, "cleanup_upload", cleaned),
            (settings, "graph_projection_fencing_enabled", False),
        ]:
            self.enterContext(patch.object(target, field, value))
        async with client() as http:
            mine = [(await self.upload(http, self.a, label="one")).json()]
            busy = await http.delete("auth/account", headers=self.a)
            self.assertEqual(busy.status_code, 409)  # Still processing: nothing may change.
            self.assertEqual((await http.get("auth/usage", headers=self.a)).json()["used"]["documents"], 1)
            await self.ready()
            mine.append((await self.upload(http, self.a, name="Second", label="two")).json())
            await self.ready()
            other = (await self.upload(http, self.b, label="other")).json()
            await self.ready()
            workspace = await verified_workspace(self.a["Authorization"])
            async with self.sessions() as db:
                db.add(WorkspaceUsage(workspace=workspace, day="2020-01-01", questions=4, uploads=1))
                await db.commit()

            # First attempt: storage fails for one document.
            failing = mine[0]["upload_id"]
            cleaned.side_effect = lambda upload_id, *a, **k: (_ for _ in ()).throw(ConnectionError()) if upload_id == failing else None
            first = await http.delete("auth/account", headers=self.a)
            self.assertEqual((first.status_code, first.json()), (200, {"removed": 1, "remaining": 1}))
            self.assertEqual((await http.get(f"ingest/uploads/{failing}/preview", headers=self.a)).status_code, 409)
            question = await http.post("query", headers=self.a, json={"course_id": mine[0]["course_id"], "question": "What?"})
            self.assertEqual(question.status_code, 409)

            # The background sweep finishes it without the account.
            cleaned.side_effect = None
            with patch("app.services.demo_retention_service.AsyncSessionLocal", self.sessions):
                self.assertEqual(await demo_retention_service.resume_pending_deletions_once(), 1)
            again = await http.delete("auth/account", headers=self.a)
            self.assertEqual(again.json(), {"removed": 0, "remaining": 0})

            used = (await http.get("auth/usage", headers=self.a)).json()["used"]
            self.assertEqual((used["documents"], used["courses"], used["uploads"]), (0, 0, 2))  # Limits do not reset.
            self.assertEqual((await http.get(f"ingest/uploads/{other['upload_id']}/preview", headers=self.b)).status_code, 200)
            async with self.sessions() as db:
                self.assertEqual([r.upload_id for r in (await db.scalars(select(DocumentUpload))).all()], [other["upload_id"]])
                self.assertEqual([c.id for c in (await db.scalars(select(Course))).all()], [other["course_id"]])
                days = (await db.scalars(select(WorkspaceUsage.day).where(WorkspaceUsage.workspace == workspace))).all()
                self.assertNotIn("2020-01-01", days)
            self.assertEqual(len(self.objects), 1)

    async def test_old_usage_is_purged(self):
        from app.models.document_upload import WorkspaceUsage
        from app.services.account_service import purge_old_usage
        from app.services.workspaces import today
        async with self.sessions() as db:
            db.add_all([WorkspaceUsage(workspace="w", day=day) for day in ("2020-01-01", today())])
            await db.commit()
            self.assertEqual(await purge_old_usage(db), 1)
            self.assertEqual((await db.scalars(select(WorkspaceUsage.day))).all(), [today()])

    async def test_refusals_are_free_up_to_a_daily_cap(self):
        async def evidence(request, service, context, progress):
            found = "sorted" in request.question
            return ({"graph_context": [], "graph_metadata": {"timings": {}}}, [{"source_id": "source-1"}] if found else [],
                    dict(level="high" if found else "insufficient", score=0, evidence_count=int(found), reason="offline"))

        async def answer(**kwargs):
            return SimpleNamespace(answer="Sorted.", provider_used="groq", failover_used=False, failover_reason=None)

        with patch.object(settings, "personal_questions", 3), patch.object(settings, "personal_free_refusals", 2), \
                patch("app.api.endpoints.query._select_evidence", side_effect=evidence), \
                patch("app.api.endpoints.query.get_synthesis_service",
                      return_value=SimpleNamespace(synthesize_with_metadata=answer)):
            async with client() as http:
                await self.upload(http, self.a)
                await self.ready()

                async def ask(question):
                    response = await http.post("query", headers=self.a, json={"course_id": "Algorithms", "question": question})
                    used = (await http.get("auth/usage", headers=self.a)).json()["used"]["questions"]
                    return response.status_code, response.json().get("graph_metadata", {}).get("question_returned"), used

                self.assertEqual(await ask("Is it sorted?"), (200, None, 1))
                self.assertEqual(await ask("Summarize it"), (200, True, 1))
                self.assertEqual(await ask("Summarize it"), (200, True, 1))
                self.assertEqual(await ask("Summarize it"), (200, False, 2))
                self.assertEqual(await ask("Summarize it"), (200, False, 3))
                self.assertEqual((await ask("Summarize it"))[0], 429)

    async def test_parallel_refusals_cannot_exceed_the_cap(self):
        from app.services.workspaces import reserve, return_question, scope_session

        async def refused():
            async with self.sessions() as db:
                scope_session(db, "w")
                return await return_question(db, await reserve(db, "questions"))
        with patch.object(settings, "personal_free_refusals", 2):
            self.assertEqual(sorted(await asyncio.gather(*(refused() for _ in range(8)))), [False] * 6 + [True] * 2)

    async def test_starters_survive_a_graph_outage(self):
        from app.api.endpoints.query import get_retrieval_service
        service = SimpleNamespace(
            starter_questions=AsyncMock(side_effect=[["What is Sorting?"], ["What is Sorting?"], ConnectionError("down")]),
            course_overview=AsyncMock(side_effect=[None, ("text", []), ConnectionError("down")]))
        app.dependency_overrides[get_retrieval_service] = lambda: service
        self.addCleanup(app.dependency_overrides.clear)
        async with client() as http:
            course = (await self.upload(http, self.a)).json()["course_id"]
            path = f"courses/{course}/starters"
            self.assertEqual((await http.get(path, headers=self.a)).json(), {"questions": []})  # Still processing.
            await self.ready()
            self.assertEqual((await http.get(path, headers=self.a)).json(), {"questions": ["What is Sorting?"]})
            self.assertEqual((await http.get(path, headers=self.a)).json(),
                             {"questions": ["What are the main topics in this course?", "What is Sorting?"]})
            self.assertEqual(service.starter_questions.await_args.args[0].documents[0].status, "ready")
            down = await http.get(path, headers=self.a)
            self.assertEqual((down.status_code, down.json()), (200, {"questions": []}))
            self.assertEqual((await http.get("auth/usage", headers=self.a)).json()["used"]["questions"], 0)

    async def test_course_overview_is_free_and_falls_back(self):
        from app.api.endpoints.query import get_retrieval_service
        source = {"source_id": "source-1", "document_id": "d", "document_name": "one.pdf", "page_number": 1}
        service = SimpleNamespace(
            course_overview=AsyncMock(side_effect=[("1. **Sorting**: Sorting orders items. [Source 1, p. 1]", [source]), None, ConnectionError()]),
            fetch_course_graph=AsyncMock(return_value=SimpleNamespace(concepts=[], metadata={"total_nodes": 1})))
        app.dependency_overrides[get_retrieval_service] = lambda: service
        self.addCleanup(app.dependency_overrides.clear)

        async def refuse(*args):
            return ({"graph_context": [], "graph_metadata": {"timings": {}}}, [],
                    dict(level="insufficient", score=0, evidence_count=0, reason="offline"))
        with patch.object(settings, "personal_free_refusals", 0), patch(
                "app.api.endpoints.query._select_evidence", side_effect=refuse) as normal, patch(
                "app.api.endpoints.query.get_synthesis_service") as synthesis:
            async with client() as http:
                await self.upload(http, self.a)
                await self.ready()

                async def ask(question):
                    body = (await http.post("query", headers=self.a, json={"course_id": "Algorithms", "question": question})).json()
                    used = (await http.get("auth/usage", headers=self.a)).json()["used"]["questions"]
                    return body, used
                body, used = await ask("Summarize this course.")
                self.assertEqual((body["generation_metadata"]["provider_used"], used), ("course_overview", 0))
                self.assertEqual((body["sources"], body["graph_metadata"]["filter_reason"]), ([source], "course_overview"))
                self.assertEqual(service.course_overview.await_args.args[1], "summary")
                normal.assert_not_called()
                # Nothing quotable, then an unavailable graph: both take the normal, counted path.
                body, used = await ask("What is Algorithms about?")
                self.assertEqual(used, 1)
                self.assertIn("overview needs at least two", body["confidence"]["reason"])
                body, used = await ask("What should I learn first, and why?")
                self.assertEqual(used, 2)
                self.assertIn("couldn't be loaded", body["confidence"]["reason"])
                self.assertEqual(service.course_overview.await_args.args[1], "order")
                await ask("What is sorting?")
                self.assertEqual((service.course_overview.await_count, normal.await_count), (3, 3))
                synthesis.assert_not_called()

    async def test_owner_can_correct_a_page(self):
        async with client() as http:
            mine = (await self.upload(http, self.a)).json()
            await self.ready()
            review = await http.get(f"ingest/uploads/{mine['upload_id']}/extraction/1", headers=self.a)
            self.assertEqual(review.status_code, 200, review.text)
            self.assertTrue(review.json()["can_correct"])


if __name__ == "__main__":
    unittest.main()
