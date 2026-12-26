from __future__ import annotations

from collections.abc import Awaitable, Callable

import httpx
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp

from app.core.identity import verified_workspace
from app.core.client_ip import client_ip
from app.core.config import settings
from app.services.security_service import demo_access_service, rate_limit_service, workspace_rate_limit_service

PUBLIC_PATHS = {"/api/v1/health", "/api/v1/ready"}
PUBLIC_PREFIXES = ("/api/v1/public/",)
PUBLIC_METHOD_PATHS = {
    ("GET", "/api/v1/auth/session"),
    ("POST", "/api/v1/auth/session"),
}
EXPENSIVE_PATHS = {
    "/api/v1/query",
    "/api/v1/ingest/upload",
}


class DemoProtectionMiddleware(BaseHTTPMiddleware):
    def __init__(self, app: ASGIApp) -> None:
        super().__init__(app)

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        if not _is_protected(request) or (not settings.supabase_url and not demo_access_service.enabled):
            return await call_next(request)

        if settings.supabase_url:
            try:
                credential = await verified_workspace(request.headers.get("Authorization", ""))
            except httpx.HTTPError:
                return JSONResponse(status_code=503, content={"detail": "Sign-in verification unavailable."})
            request.state.workspace = credential
        else:
            credential = _request_credential(request)
        if credential is None:
            if settings.supabase_url and request.headers.get("Authorization"):
                # Checking a signature costs CPU, so bound rejected attempts per client.
                attempts = await rate_limit_service.check(
                    f"rejected:{demo_access_service.fingerprint(client_ip(request))}",
                    settings.rate_limit_public_per_minute,
                )
                if not attempts.allowed:
                    return JSONResponse(
                        status_code=429,
                        content={"detail": "Request limit reached. Please try again shortly."},
                        headers={"Retry-After": str(attempts.retry_after)},
                    )
            return JSONResponse(
                status_code=401,
                content={"detail": "Authentication is required."},
                headers={"WWW-Authenticate": "Bearer"},
            )

        # Cookie credentials are ambient. A custom header forces cross-origin
        # browser requests through CORS preflight, unlike multipart form POSTs.
        authorization = request.headers.get("Authorization", "")
        scheme, _, bearer = authorization.partition(" ")
        bearer_authenticated = bool(settings.supabase_url) or (
            scheme.casefold() == "bearer" and demo_access_service.verify_access_token(bearer)
        )
        if request.method not in {"GET", "HEAD", "OPTIONS"} and not bearer_authenticated:
            if request.headers.get("X-ConceptGraph-Request") != "1":
                return JSONResponse(status_code=403, content={"detail": "Request verification failed. Refresh the dashboard and try again."})

        rate_limit = (
            settings.rate_limit_expensive_per_minute
            if _is_expensive(request)
            else settings.rate_limit_requests_per_minute
        )
        rate_scope = "expensive" if _is_expensive(request) else "standard"
        # An account keeps one budget across addresses, and people behind one
        # address (a campus, an office) do not spend each other's. Reviewers share
        # one access code, so legacy mode keys on the client instead.
        # Provider quota is protected separately by the shared provider budget.
        if settings.supabase_url:
            result = await workspace_rate_limit_service.check(f"{rate_scope}:{credential}", rate_limit)
        else:
            fingerprint = demo_access_service.fingerprint(client_ip(request))
            result = await rate_limit_service.check(f"{rate_scope}:{fingerprint}", rate_limit)

        rate_headers = {
            "X-RateLimit-Limit": str(result.limit),
            "X-RateLimit-Remaining": str(result.remaining),
        }
        if not result.allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": "Request limit reached. Please try again shortly."},
                headers={**rate_headers, "Retry-After": str(result.retry_after)},
            )

        response = await call_next(request)
        response.headers.update(rate_headers)
        response.headers["Cache-Control"] = "no-store"
        return response


def _is_protected(request: Request) -> bool:
    path = request.url.path.rstrip("/") or "/"
    if request.method == "OPTIONS":
        return False
    if (
        path in PUBLIC_PATHS
        or path.startswith(PUBLIC_PREFIXES)
        or (request.method, path) in PUBLIC_METHOD_PATHS
    ):
        return False
    return path.startswith("/api/v1") or path in {"/docs", "/redoc", "/openapi.json"}


def _is_expensive(request: Request) -> bool:
    path = request.url.path.rstrip("/")
    if path.startswith("/api/v1/ingest/uploads/") and "/extraction/" in path:
        return request.method in {"GET", "POST"}
    return request.method == "POST" and (
        path in EXPENSIVE_PATHS or path.endswith(("/retry", "/revisions/compare"))
    )


def _request_credential(request: Request) -> str | None:
    authorization = request.headers.get("Authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.casefold() == "bearer" and demo_access_service.verify_access_token(token):
        return token

    cookie = request.cookies.get(settings.auth_cookie_name)
    if demo_access_service.verify_cookie(cookie):
        return cookie
    return None


async def enforce_public_limit(request: Request, scope: str, limit: int, *, global_limit: int | None = None) -> dict[str, str]:
    """Per-client (and optional installation-wide) limit for unauthenticated endpoints.

    The global ceiling bounds what many addresses together can spend; it is
    checked after the per-client limit so one noisy client cannot use it up.
    Returns rate-limit headers; raises 429 when either limit is exceeded.
    """
    from fastapi import HTTPException

    fingerprint = demo_access_service.fingerprint(client_ip(request))
    result = await rate_limit_service.check(f"{scope}:{fingerprint}", limit)
    headers = {"X-RateLimit-Limit": str(result.limit), "X-RateLimit-Remaining": str(result.remaining)}
    if not result.allowed:
        raise HTTPException(status_code=429, detail="Request limit reached. Please try again shortly.",
                            headers={**headers, "Retry-After": str(result.retry_after)})
    if global_limit is not None:
        overall = await rate_limit_service.check(f"{scope}:global", global_limit)
        if not overall.allowed:
            raise HTTPException(status_code=429, detail="This service is busy. Please try again shortly.",
                                headers={**headers, "Retry-After": str(overall.retry_after)})
    return headers
