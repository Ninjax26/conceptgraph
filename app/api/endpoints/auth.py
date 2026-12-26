import httpx
from fastapi import Depends, APIRouter, HTTPException, Request, Response, status

from app.core.identity import verified_workspace
from app.core.database import get_postgres_session
from app.services.account_service import delete_workspace
from app.services.workspaces import limits, usage
from app.core.client_ip import client_ip
from app.core.config import settings
from app.schemas.auth import AccessCodeRequest, AuthSessionResponse
from app.services.security_service import demo_access_service, rate_limit_service

router = APIRouter(prefix="/api/v1/auth", tags=["authentication"])


@router.post("/session", response_model=AuthSessionResponse)
async def create_session(
    payload: AccessCodeRequest,
    request: Request,
    response: Response,
) -> AuthSessionResponse:
    response.headers["Cache-Control"] = "no-store"
    if settings.supabase_url:
        raise HTTPException(403, "Use Google sign-in.")
    if not demo_access_service.enabled:
        return AuthSessionResponse(enabled=False, authenticated=True)

    client_key = demo_access_service.fingerprint(client_ip(request))
    rate = await rate_limit_service.check(
        f"login:{client_key}",
        settings.rate_limit_login_per_minute,
    )

    if not rate.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many access attempts. Please wait before trying again.",
            headers={"Retry-After": str(rate.retry_after)},
        )
    # Bounds guessing spread across many addresses; existing sessions are unaffected.
    overall = await rate_limit_service.check("login:global", settings.rate_limit_login_global_per_minute)
    if not overall.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many access attempts. Please wait before trying again.",
            headers={"Retry-After": str(overall.retry_after)},
        )
    if not demo_access_service.verify_access_token(payload.access_code):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The access code is invalid.",
        )

    response.set_cookie(
        key=settings.auth_cookie_name,
        value=demo_access_service.issue_cookie(),
        max_age=settings.auth_session_ttl_seconds,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite=settings.auth_cookie_samesite,
        path="/",
    )
    return AuthSessionResponse(
        enabled=True,
        authenticated=True,
        expires_in_seconds=settings.auth_session_ttl_seconds,
    )


@router.get("/session", response_model=AuthSessionResponse)
async def get_session(request: Request, response: Response) -> AuthSessionResponse:
    response.headers["Cache-Control"] = "no-store"
    if settings.supabase_url:
        try:
            workspace = await verified_workspace(request.headers.get("Authorization", ""))
        except httpx.HTTPError as exc:
            raise HTTPException(503, "Sign-in verification unavailable.") from exc
        return AuthSessionResponse(enabled=True, authenticated=bool(workspace), supabase_url=settings.supabase_url,
                                   publishable_key=settings.supabase_publishable_key, limits=limits())
    if not demo_access_service.enabled:
        return AuthSessionResponse(
            enabled=False,
            authenticated=True,
            expires_in_seconds=None,
        )

    expires_in = demo_access_service.session_expires_in(
        request.cookies.get(settings.auth_cookie_name)
    )
    return AuthSessionResponse(
        enabled=True,
        authenticated=expires_in is not None,
        expires_in_seconds=expires_in,
    )


@router.get("/usage")
async def account_usage(db=Depends(get_postgres_session)):
    return await usage(db)


@router.delete("/account")
async def delete_account(db=Depends(get_postgres_session)) -> dict[str, int]:
    """Delete the caller's library. The browser then removes the Supabase sign-in record."""
    from app.services.demo_retention_service import demo_retention_service
    return await delete_workspace(db, demo_retention_service._delete_upload)


@router.delete("/session", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"
    response.delete_cookie(
        key=settings.auth_cookie_name,
        path="/",
        secure=settings.auth_cookie_secure,
        httponly=True,
        samesite=settings.auth_cookie_samesite,
    )
