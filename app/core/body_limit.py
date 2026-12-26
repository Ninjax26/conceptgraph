"""Refuse oversized request bodies before anything buffers or spools them."""
from starlette.responses import JSONResponse

from app.core.config import settings

UPLOAD_PATH = "/api/v1/ingest/upload"
MULTIPART_OVERHEAD = 1024 * 1024
# The largest JSON body is a page correction: 60,000 characters, escaped.
DEFAULT_LIMIT = 1024 * 1024


class BodyTooLarge(Exception):
    pass


class BodyLimitMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        upload = scope["path"].rstrip("/") == UPLOAD_PATH
        limit = settings.max_pdf_size_mb * 1024 * 1024 + MULTIPART_OVERHEAD if upload else DEFAULT_LIMIT
        rejection = JSONResponse({"detail": "The request is too large."}, status_code=413,
                                 headers={"Connection": "close"})
        declared = dict(scope["headers"]).get(b"content-length", b"")
        if declared.isdigit() and int(declared) > limit:
            return await rejection(scope, receive, send)

        # Chunked bodies declare no length, so count what actually arrives.
        received = 0
        exceeded = started = False

        async def limited_receive():
            nonlocal received, exceeded
            message = await receive()
            received += len(message.get("body", b""))
            if received > limit:
                exceeded = True
                raise BodyTooLarge
            return message

        async def guarded_send(message):
            nonlocal started
            if exceeded and not started:
                return  # Replaced below by the 413.
            started = True
            await send(message)

        try:
            await self.app(scope, limited_receive, guarded_send)
        except Exception:
            if not exceeded or started:
                raise
        if exceeded and not started:
            await rejection(scope, receive, send)
