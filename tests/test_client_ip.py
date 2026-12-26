import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi.responses import JSONResponse
from starlette.requests import Request

from app.core.client_ip import UNKNOWN_CLIENT, client_ip
from app.core.config import Settings
from app.core.security import DemoProtectionMiddleware
from app.services.security_service import DemoAccessService, RateLimitResult, RateLimitService

TOKEN = "a-strong-demo-secret-value-123456"
PROXY = ("10.0.0.7", 443)


def _request(headers=None, client=PROXY, path="/api/v1/ingest/courses"):
    return Request(
        {
            "type": "http",
            "method": "GET",
            "path": path,
            "query_string": b"",
            "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()],
            "scheme": "https",
            "server": ("api.example.com", 443),
            "client": client,
        }
    )


class ClientIpTests(unittest.TestCase):
    def test_uses_socket_peer_when_no_header_is_trusted(self):
        request = _request({"CF-Connecting-IP": "203.0.113.9"})
        self.assertEqual(client_ip(request, header=""), "10.0.0.7")

    def test_uses_trusted_edge_header_when_configured(self):
        request = _request({"CF-Connecting-IP": "203.0.113.9"})
        self.assertEqual(client_ip(request, header="CF-Connecting-IP"), "203.0.113.9")

    def test_ipv6_subscriber_is_one_client(self):
        for address in ("2001:DB8:0:0::1", "2001:db8::ffff:1"):
            request = _request({"CF-Connecting-IP": address})
            self.assertEqual(client_ip(request, header="CF-Connecting-IP"), "2001:db8::/64")
        other = _request({"CF-Connecting-IP": "2001:db8:0:1::1"})
        self.assertEqual(client_ip(other, header="CF-Connecting-IP"), "2001:db8:0:1::/64")

    def test_invalid_or_missing_header_falls_back_to_peer(self):
        for value in ("not-an-ip", "203.0.113.9, 198.51.100.2", ""):
            with self.subTest(value=value):
                request = _request({"CF-Connecting-IP": value})
                self.assertEqual(client_ip(request, header="CF-Connecting-IP"), "10.0.0.7")

    def test_duplicate_edge_header_is_ignored(self):
        request = _request({"CF-Connecting-IP": "203.0.113.9"})
        request.scope["headers"].append((b"cf-connecting-ip", b"198.51.100.2"))
        self.assertEqual(client_ip(request, header="CF-Connecting-IP"), PROXY[0])

    def test_ipv4_mapped_addresses_share_the_ipv4_bucket(self):
        request = _request({"CF-Connecting-IP": "::ffff:203.0.113.9"})
        self.assertEqual(client_ip(request, header="CF-Connecting-IP"), "203.0.113.9")

    def test_scoped_ipv6_header_is_ignored(self):
        request = _request({"CF-Connecting-IP": "2001:db8::1%scope"})
        self.assertEqual(client_ip(request, header="CF-Connecting-IP"), PROXY[0])

    def test_x_forwarded_for_is_never_trusted_implicitly(self):
        request = _request({"X-Forwarded-For": "198.51.100.77"})
        self.assertEqual(client_ip(request, header="CF-Connecting-IP"), "10.0.0.7")

    def test_missing_client_is_reported_as_unknown(self):
        request = _request(client=None)
        self.assertEqual(client_ip(request, header=""), UNKNOWN_CLIENT)


class PerClientRateLimitTests(unittest.TestCase):
    def _dispatch(self, request, limiter):
        access_service = DemoAccessService(Settings(_env_file=None, DEMO_ACCESS_TOKEN=TOKEN))
        middleware = DemoProtectionMiddleware(AsyncMock())
        with (
            patch("app.core.security.demo_access_service", access_service),
            patch("app.core.security.rate_limit_service", limiter),
            patch("app.core.client_ip.settings", SimpleNamespace(client_ip_header="CF-Connecting-IP")),
        ):
            return asyncio.run(middleware.dispatch(request, AsyncMock(return_value=JSONResponse({}))))

    def test_reviewers_sharing_one_code_get_separate_budgets(self):
        limiter = RateLimitService()
        with patch("app.core.security.settings") as config:
            config.supabase_url = ""
            config.rate_limit_requests_per_minute = 1
            config.rate_limit_expensive_per_minute = 1
            auth = {"Authorization": f"Bearer {TOKEN}"}
            first = self._dispatch(_request({**auth, "CF-Connecting-IP": "203.0.113.1"}), limiter)
            blocked = self._dispatch(_request({**auth, "CF-Connecting-IP": "203.0.113.1"}), limiter)
            other = self._dispatch(_request({**auth, "CF-Connecting-IP": "203.0.113.2"}), limiter)

        self.assertEqual(first.status_code, 200)
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(other.status_code, 200)

    def test_rate_key_does_not_depend_on_the_credential(self):
        limiter = SimpleNamespace(check=AsyncMock(return_value=RateLimitResult(True, 300, 299, 30)))
        self._dispatch(
            _request({"Authorization": f"Bearer {TOKEN}", "CF-Connecting-IP": "203.0.113.5"}),
            limiter,
        )
        key = limiter.check.await_args.args[0]
        self.assertEqual(key, "standard:" + DemoAccessService.fingerprint("203.0.113.5"))


class LoginRateLimitTests(unittest.TestCase):
    def test_login_attempts_are_limited_per_client_not_per_proxy(self):
        from fastapi import HTTPException, Response

        from app.api.endpoints import auth
        from app.schemas.auth import AccessCodeRequest

        limiter = RateLimitService()
        access_service = DemoAccessService(Settings(_env_file=None, DEMO_ACCESS_TOKEN=TOKEN))

        async def attempt(ip):
            try:
                await auth.create_session(
                    AccessCodeRequest(access_code="wrong-code-wrong-code-123"),
                    _request({"CF-Connecting-IP": ip}, path="/api/v1/auth/session"),
                    Response(),
                )
            except HTTPException as exc:
                return exc.status_code
            return 200

        with (
            patch.object(auth, "rate_limit_service", limiter),
            patch.object(auth, "demo_access_service", access_service),
            patch("app.core.client_ip.settings", SimpleNamespace(client_ip_header="CF-Connecting-IP")),
            patch.object(auth.settings, "rate_limit_login_per_minute", 2),
        ):
            attacker = [asyncio.run(attempt("198.51.100.66")) for _ in range(3)]
            reviewer = asyncio.run(attempt("203.0.113.10"))

        self.assertEqual(attacker, [401, 401, 429])
        self.assertEqual(reviewer, 401)  # still allowed to try, not locked out


if __name__ == "__main__":
    unittest.main()
