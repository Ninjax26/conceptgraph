"""Verify Supabase access tokens locally using the configured project's public keys."""
import asyncio
import hashlib
import time
from uuid import UUID

import httpx
import jwt

from app.core.config import settings


class SigningKeys:
    STALE_SECONDS = 3600

    def __init__(self):
        self.fetched = 0
        self.lock = asyncio.Lock()
        self.expires = 0
        self.keys = {}

    async def get(self, issuer, kid):
        # Unknown key IDs cannot trigger an unbounded number of outbound requests.
        async with self.lock:
            if time.monotonic() >= self.expires:
                self.expires = time.monotonic() + 5
                try:
                    async with httpx.AsyncClient(timeout=5) as client:
                        response = await client.get(issuer + "/.well-known/jwks.json")
                        response.raise_for_status()
                        self.keys = {key["kid"]: key for key in response.json()["keys"]}
                    self.fetched = time.monotonic()
                    self.expires = self.fetched + 300
                except (httpx.HTTPError, ValueError, KeyError, TypeError):
                    # Keep the last known keys through a short outage. After that,
                    # say the service is unavailable rather than call valid
                    # tokens invalid, which would sign people out.
                    if time.monotonic() - self.fetched > self.STALE_SECONDS:
                        self.keys = {}
            if not self.keys:
                raise httpx.TransportError("Signing keys are unavailable.")
            return self.keys[kid]


signing_keys = SigningKeys()


async def verified_workspace(authorization: str) -> str | None:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token or len(token) > 16384:
        return None
    issuer = settings.supabase_url + "/auth/v1"
    try:
        header = jwt.get_unverified_header(token)
        algorithm = header["alg"]
        if algorithm not in ("ES256", "RS256"):
            return None
        key = jwt.PyJWK.from_dict(await signing_keys.get(issuer, header["kid"]))
        if key.algorithm_name != algorithm:
            return None
        claims = jwt.decode(token, key.key, algorithms=[algorithm], issuer=issuer,
                            audience="authenticated", options={"require": ["exp", "iat", "sub"]})
        if (claims.get("role") != "authenticated" or claims.get("is_anonymous")
                or claims["app_metadata"]["provider"] != "google"):
            return None
        subject = str(UUID(claims["sub"]))
        return hashlib.sha256(f"{issuer}:{subject}".encode()).hexdigest()
    except (jwt.PyJWTError, KeyError, TypeError, ValueError, AttributeError):
        return None
