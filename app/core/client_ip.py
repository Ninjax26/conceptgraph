"""Resolve the client address used to key rate limits.

Behind a reverse proxy, ``request.client.host`` is the proxy's address, so every
visitor would share one rate-limit bucket. ``X-Forwarded-For`` is not a safe
substitute on Render: its proxy appends to a client-supplied value rather than
replacing it. When ``CLIENT_IP_HEADER`` names a header that the edge always
overwrites (Cloudflare's ``CF-Connecting-IP``), that header is used instead.
"""

from __future__ import annotations

import ipaddress
import logging
from functools import lru_cache

from starlette.requests import HTTPConnection

from app.core.config import settings

UNKNOWN_CLIENT = "unknown"
logger = logging.getLogger("uvicorn.error").getChild("client_ip")


@lru_cache(maxsize=4)
def _log_edge_header(present: bool) -> None:
    if present:
        logger.info("Client-IP rate limits received a valid configured edge header.")
    else:
        logger.warning("Configured client-IP header missing or invalid. Rate limits use the socket peer.")


def client_ip(request: HTTPConnection, header: str | None = None) -> str:
    configured = header if header is not None else settings.client_ip_header
    values = request.headers.getlist(configured) if configured else []
    if len(values) == 1:
        candidate = values[0].strip()
        try:
            address = ipaddress.ip_address(candidate)
        except ValueError:
            pass
        else:
            if isinstance(address, ipaddress.IPv4Address):
                _log_edge_header(True)
                return str(address)
            if address.scope_id is None:
                _log_edge_header(True)
                if address.ipv4_mapped:
                    return str(address.ipv4_mapped)
                # One subscriber controls a whole /64, so count it as one client.
                return str(ipaddress.ip_network((address, 64), strict=False))
    if configured:
        _log_edge_header(False)
    if request.client and request.client.host:
        return request.client.host
    return UNKNOWN_CLIENT
