"""Check transaction boundaries without a database or provider."""
import unittest
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from sqlalchemy.exc import DBAPIError, DisconnectionError

from app.core import database
from app.core.exceptions import LLMProviderUnavailableError, SharedProviderBudgetExceeded
from app.services import shared_provider_service as shared
from app.services.query_profile import profile_query


def disconnect():
    return DBAPIError("reservation", {}, OSError("closed"), connection_invalidated=True)


def counts(requests=0):
    result = Mock()
    result.one.return_value = SimpleNamespace(
        epoch=86401, minute_requests=requests, day_requests=requests,
        minute_estimated_tokens=0, day_estimated_tokens=0,
    )
    return result


class Transactions(unittest.IsolatedAsyncioTestCase):
    async def reserve(self, outcomes, commit_error=None):
        self.execute = AsyncMock(side_effect=outcomes)
        self.events = []

        @asynccontextmanager
        async def begin():
            try:
                yield
            except BaseException:
                self.events.append("rollback")
                raise
            self.events.append("commit")
            if commit_error:
                raise commit_error

        @asynccontextmanager
        async def session():
            yield SimpleNamespace(begin=begin, execute=self.execute)

        with patch.object(shared, "AsyncSessionLocal", session), \
             patch.object(shared.settings, "shared_provider_limits_enabled", True), \
             patch.object(shared.settings, "provider_requests_per_minute", 10):
            await shared.reserve_provider_request("groq", estimated_tokens=20)

    async def test_retry_uncommitted_disconnect_once(self):
        with profile_query() as profile:
            await self.reserve([disconnect(), counts()])
        self.assertEqual(self.events, ["rollback", "commit"])
        self.assertEqual(profile["groq_reservation_reconnects"], 1)
        self.assertIn("groq_reservation_statement_ms", profile)

    async def test_second_disconnect_fails_closed(self):
        with self.assertRaises(LLMProviderUnavailableError):
            await self.reserve([disconnect(), disconnect(), counts()])
        self.assertEqual(self.execute.await_count, 2)
        self.assertEqual(self.events, ["rollback", "rollback"])

    async def test_unknown_commit_outcome_never_replays(self):
        with self.assertRaises(LLMProviderUnavailableError):
            await self.reserve([counts(), counts()], commit_error=disconnect())
        self.assertEqual(self.events, ["commit"])
        self.execute.assert_awaited_once()

    async def test_refusal_rolls_back_without_retry(self):
        with self.assertRaises(SharedProviderBudgetExceeded):
            await self.reserve([counts(10)])
        self.assertEqual(self.events, ["rollback"])
        self.execute.assert_awaited_once()


class PoolChecks(unittest.TestCase):
    def test_active_connection_skips_ping_and_idle_connection_checked(self):
        conn, entry = Mock(), SimpleNamespace(info={})
        conn.driver_connection.is_closed.return_value = False
        with patch.object(database.time, "monotonic", return_value=100):
            database._check_idle_connection(conn, entry, None)
            database._remember_checkin(conn, entry)
            database._check_idle_connection(conn, entry, None)
            conn.run_async.assert_not_called()
            entry.info["idle_since"] = 40
            database._check_idle_connection(conn, entry, None)
            conn.run_async.assert_called_once()

    def test_failed_idle_probe_discards_connection_before_application_sql(self):
        conn = Mock()
        conn.driver_connection.is_closed.return_value = False
        conn.run_async.side_effect = TimeoutError
        with self.assertRaises(DisconnectionError):
            database._check_idle_connection(conn, SimpleNamespace(info={"idle_since": -100}), None)
