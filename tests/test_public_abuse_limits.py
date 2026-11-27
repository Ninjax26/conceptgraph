"""Unauthenticated endpoints must stay cheap under floods (bots after a public launch)."""

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException
from starlette.requests import Request

from app.core.config import Settings
from app.core.probe_cache import SingleFlightCache
from app.services.security_service import RateLimitService


def _request(path="/api/v1/ready", ip="198.51.100.7"):
    return Request({"type": "http", "method": "GET", "path": path, "headers": [], "query_string": b"",
                    "scheme": "https", "server": ("api.example", 443), "client": (ip, 1234)})


class SingleFlightCacheTests(unittest.IsolatedAsyncioTestCase):
    async def test_concurrent_callers_share_one_computation_until_expiry(self):
        cache, calls, now = SingleFlightCache(), [], [0.0]

        async def compute():
            calls.append(1)
            await asyncio.sleep(0.01)
            return len(calls)
        results = await asyncio.gather(*[cache.get("k", 10, compute, clock=lambda: now[0]) for _ in range(50)])
        self.assertEqual(set(results), {1})
        self.assertEqual(len(calls), 1)
        now[0] = 11
        self.assertEqual(await cache.get("k", 10, compute, clock=lambda: now[0]), 2)

    async def test_errors_are_not_cached_and_entries_are_bounded(self):
        cache = SingleFlightCache(max_entries=2)
        for key in range(24):
            with self.assertRaises(RuntimeError):
                await cache.get(str(key), 10, AsyncMock(side_effect=RuntimeError("down")))
        self.assertEqual(cache._locks, {})
        self.assertEqual(await cache.get("x", 10, AsyncMock(return_value="ok")), "ok")
        for key in "abc":
            await cache.get(key, 10, AsyncMock(return_value=key))
        self.assertLessEqual(len(cache._values), 2)


class ProbeTests(unittest.IsolatedAsyncioTestCase):
    async def test_ready_flood_runs_dependency_checks_once_and_is_rate_limited(self):
        import app.main as main
        config = Settings(_env_file=None, RATE_LIMIT_PROBE_PER_MINUTE=5, READINESS_CACHE_SECONDS=30)
        compute = AsyncMock(return_value=(200, {"status": "ready"}))
        with patch.object(main, "settings", config), patch.object(main, "_compute_readiness", compute), \
             patch.object(main, "probe_cache", SingleFlightCache()), \
             patch("app.core.security.rate_limit_service", RateLimitService()):
            for _ in range(5):
                response = await main.readiness_check(_request())
                self.assertEqual(response.status_code, 200)
            with self.assertRaises(HTTPException) as limited:
                await main.readiness_check(_request())
            self.assertEqual(limited.exception.status_code, 429)
            # A different client still gets the cached answer without new checks.
            self.assertEqual((await main.readiness_check(_request(ip="198.51.100.8"))).status_code, 200)
        compute.assert_awaited_once()

    async def test_unready_result_keeps_503(self):
        import app.main as main
        with patch.object(main, "_compute_readiness", AsyncMock(return_value=(503, {"detail": "Required services are unavailable: qdrant"}))), \
             patch.object(main, "probe_cache", SingleFlightCache()), \
             patch("app.core.security.rate_limit_service", RateLimitService()):
            response = await main.readiness_check(_request())
        self.assertEqual(response.status_code, 503)


class PublicSampleTests(unittest.IsolatedAsyncioTestCase):
    async def test_sample_is_cached_and_global_ceiling_applies(self):
        from app.api.endpoints import public_demo
        config = Settings(_env_file=None, PUBLIC_SAMPLE_COURSE_ID="CYBER", RATE_LIMIT_PUBLIC_PER_MINUTE=100,
                          RATE_LIMIT_PUBLIC_GLOBAL_PER_MINUTE=3)
        build = AsyncMock(return_value={"course_id": "CYBER"})
        with patch.object(public_demo, "settings", config), patch("app.core.security.settings", config), \
             patch.object(public_demo, "_build_public_sample", build), \
             patch.object(public_demo, "public_cache", SingleFlightCache()), \
             patch("app.core.security.rate_limit_service", RateLimitService()):
            for index in range(3):
                result = await public_demo.get_public_sample(_request("/api/v1/public/sample", f"203.0.113.{index}"),
                                                             SimpleNamespace(headers={}), None, None)
                self.assertEqual(result, {"course_id": "CYBER"})
            with self.assertRaises(HTTPException) as busy:
                await public_demo.get_public_sample(_request("/api/v1/public/sample", "203.0.113.99"),
                                                    SimpleNamespace(headers={}), None, None)
        self.assertEqual(busy.exception.status_code, 429)
        build.assert_awaited_once()


class LoginTests(unittest.IsolatedAsyncioTestCase):
    async def test_distributed_guessing_hits_the_global_ceiling(self):
        from app.api.endpoints import auth
        from app.schemas.auth import AccessCodeRequest
        from app.services.security_service import DemoAccessService
        config = Settings(_env_file=None, DEMO_ACCESS_TOKEN="test-reviewer-access-code-12345678",
                          RATE_LIMIT_LOGIN_GLOBAL_PER_MINUTE=3)
        with patch.object(auth, "settings", config), patch.object(auth, "demo_access_service", DemoAccessService(config)), \
             patch.object(auth, "rate_limit_service", RateLimitService()):
            codes = []
            for index in range(4):
                try:
                    await auth.create_session(AccessCodeRequest(access_code="wrong-guess-000000"),
                                              _request("/api/v1/auth/session", f"192.0.2.{index}"), SimpleNamespace(headers={}))
                except HTTPException as exc:
                    codes.append(exc.status_code)
        self.assertEqual(codes, [401, 401, 401, 429])


if __name__ == "__main__":
    unittest.main()
