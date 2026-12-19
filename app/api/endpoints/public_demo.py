from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Header, HTTPException, Request, Response, status
from pydantic import BaseModel

from app.api.endpoints.ingest import build_pdf_response
from app.core.config import settings
from app.core.probe_cache import SingleFlightCache
from app.core.security import enforce_public_limit

# Never resolve a public request through the reviewer library or object store.
SAMPLE = Path(__file__).resolve().parents[3] / "public" / "sample"
FILES = {name: name + ".pdf" for name in ("web-foundations", "identity-security", "data-reliability")}

router = APIRouter(prefix="/api/v1/public", tags=["public-demo"])



class PublicSampleDocument(BaseModel):
    upload_id: str
    filename: str
    page_preview_url: str


class PublicSampleResponse(BaseModel):
    course_id: str
    course_name: str
    graph_status: str
    documents: list[PublicSampleDocument]
    graph_context: list[dict[str, Any]]
    graph_metadata: dict[str, Any]


public_cache = SingleFlightCache(max_entries=16)


async def _apply_public_rate_limit(request: Request, response: Response) -> None:
    try:
        headers = await enforce_public_limit(
            request, "public-sample", settings.rate_limit_public_per_minute,
            global_limit=settings.rate_limit_public_global_per_minute,
        )
    except HTTPException as exc:
        if exc.status_code == status.HTTP_429_TOO_MANY_REQUESTS and "busy" not in str(exc.detail):
            exc.detail = "Public sample request limit reached. Please try again shortly."
        raise
    response.headers.update(headers)


@router.get("/sample", response_model=PublicSampleResponse)
async def get_public_sample(request: Request, response: Response) -> PublicSampleResponse:
    await _apply_public_rate_limit(request, response)
    return await public_cache.get("computing-v1", settings.public_sample_cache_seconds, _build_public_sample)


async def _build_public_sample() -> PublicSampleResponse:
    manifest = json.loads(await asyncio.to_thread((SAMPLE / "course.json").read_text, encoding="utf-8"))
    pages = {doc["filename"]: doc["pages"] for doc in manifest["documents"]}
    documents = []
    nodes = []
    for key, filename in FILES.items():
        documents.append(PublicSampleDocument(
            upload_id=key, filename=filename,
            page_preview_url=f"/api/v1/public/sample/uploads/{key}/preview",
        ))
        for number, page in enumerate(pages[filename], 1):
            nodes.append({
                "concept": {"id": f"{key}-{number}", "name": page["title"], "description": page["text"],
                            "document_name": filename, "upload_id": key, "page_number": number,
                            "page_numbers": [number]},
                "related_concepts": [], "prerequisites": [], "relationships": [],
            })
    by_name = {node["concept"]["name"]: node for node in nodes}
    # Explicit prerequisite order taught in web-foundations, page 1.
    for before, after in (("HTTP", "TLS"), ("TLS", "HTTPS")):
        source, target = by_name[before]["concept"], by_name[after]["concept"]
        by_name[after]["prerequisites"].append(source)
        by_name[after]["related_concepts"].append(source)
        by_name[after]["relationships"].append({
            "source": source["id"], "target": target["id"], "type": "PREREQUISITE_OF",
            "direction": "outgoing", "document_name": FILES["web-foundations"], "page_number": 1,
        })
    return PublicSampleResponse(
        course_id="computing-v1", course_name="Computing Foundations", graph_status="GRAPH_READY",
        documents=documents, graph_context=nodes,
        graph_metadata={"filter_reason": "public_sample", "graph_status": "GRAPH_READY",
                        "total_nodes": len(nodes), "displayed_nodes": len(nodes),
                        "total_edges": 2, "displayed_edges": 2, "provenance": manifest["provenance"]},
    )


@router.get("/sample/uploads/{upload_id}/preview")
async def preview_public_sample_upload(
    upload_id: str,
    request: Request,
    response: Response,
    range_header: str | None = Header(default=None, alias="Range"),
) -> Response:
    await _apply_public_rate_limit(request, response)
    filename = FILES.get(upload_id)
    if not filename:
        raise HTTPException(status_code=404, detail="Sample document not found.")
    content = await public_cache.get(
        f"pdf:{upload_id}", settings.public_sample_cache_seconds,
        lambda: asyncio.to_thread((SAMPLE / filename).read_bytes),
    )
    pdf_response = build_pdf_response(content, filename, range_header)
    pdf_response.headers.update(
        {
            "X-RateLimit-Limit": response.headers["X-RateLimit-Limit"],
            "X-RateLimit-Remaining": response.headers["X-RateLimit-Remaining"],
        }
    )
    return pdf_response
