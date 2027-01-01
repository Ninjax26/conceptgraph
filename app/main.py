import asyncio
import os

from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.api.endpoints.answers import router as answers_router
from app.api.endpoints.extraction_review import router as extraction_review_router
from app.api.endpoints.revisions import router as revisions_router
from app.api.endpoints.auth import router as auth_router
from app.api.endpoints.feedback import router as feedback_router
from app.api.endpoints.ingest import router as ingest_router
from app.api.endpoints.query import get_rerank_service, router as query_router
from app.api.endpoints.public_demo import router as public_demo_router
from app.core.database import close_database_connections, initialize_database_schema
from app.core.database import neo4j_driver, postgres_engine, qdrant_client
from app.core.body_limit import BodyLimitMiddleware
from app.core.config import settings
from app.core.processing_coordinator import processing_coordinator
from app.core.probe_cache import SingleFlightCache
from app.core.security import DemoProtectionMiddleware, enforce_public_limit
from app.services.evidence_cache import evidence_cache
from app.services.security_service import rate_limit_service, workspace_rate_limit_service
from app.services.document_processing_service import document_processing_service
from app.services.demo_retention_service import demo_retention_service
from app.services.storage_service import storage_service
from app.services.provider_failover import provider_circuit_breaker
from app.services.provider_metrics import provider_metrics
from sqlalchemy import text

LOCAL_DEV_ORIGIN_REGEX = r"https?://(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    if settings.processing_role == "worker":
        raise RuntimeError("Use python -m app.worker for the worker role.")
    if settings.processing_role == "api" and not settings.shared_provider_limits_enabled:
        raise RuntimeError("Split-process operation requires SHARED_PROVIDER_LIMITS_ENABLED=true.")
    await initialize_database_schema()
    await asyncio.to_thread(
        document_processing_service.ingestion_service.validate_qdrant_collection
    )
    if settings.processing_role == "combined":
        await processing_coordinator.start()
        await demo_retention_service.start()
    try:
        async with get_rerank_service().connection_pool():
            yield
    finally:
        evidence_cache.entries.clear()
        await demo_retention_service.stop()
        await processing_coordinator.stop()
        await rate_limit_service.close()
        await workspace_rate_limit_service.close()
        await close_database_connections()


app = FastAPI(title="ConceptGraph", lifespan=lifespan)

app.add_middleware(DemoProtectionMiddleware)
app.add_middleware(BodyLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=([
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://0.0.0.0:3000",
        "http://0.0.0.0:5173",
    ] if not settings.strict_startup_validation else []) + settings.configured_cors_origins,
    allow_origin_regex=LOCAL_DEV_ORIGIN_REGEX if not settings.strict_startup_validation else None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(query_router)
app.include_router(public_demo_router)
app.include_router(ingest_router)
app.include_router(revisions_router)
app.include_router(extraction_review_router)
app.include_router(feedback_router)
app.include_router(answers_router)


# Probes are public; cache their dependency checks so a flood costs one check per TTL.
probe_cache = SingleFlightCache(max_entries=4)


def _probe_response(result: tuple[int, dict], headers: dict[str, str]) -> JSONResponse:
    status_code, body = result
    return JSONResponse(status_code=status_code, content=body, headers={**headers, "Cache-Control": "no-store"})


async def _compute_health() -> tuple[int, dict]:
    try:
        async with postgres_engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except Exception:
        return 503, {"detail": "Database is unavailable."}
    return 200, {"status": "healthy"}


@app.get("/api/v1/health", tags=["system"])
async def health_check(request: Request) -> JSONResponse:
    headers = await enforce_public_limit(request, "probe", settings.rate_limit_probe_per_minute)
    result = await probe_cache.get("health", settings.readiness_cache_seconds, _compute_health)
    return _probe_response(result, headers)


@app.get("/api/v1/providers/status", tags=["system"])
async def provider_status() -> dict:
    """Expose routing configuration and observed outcomes, never credentials."""
    configured = {
        "groq": bool(settings.groq_api_key),
        "gemini": bool(settings.gemini_api_key),
        "cerebras": bool(settings.cerebras_api_key_value),
    }
    providers = []
    for name in ("groq", "gemini", "cerebras"):
        runtime = provider_circuit_breaker.status(name)
        providers.append({
            "name": name,
            "configured": configured[name],
            **runtime,
        })
    fallback_order = ["gemini"] if configured["gemini"] else (["cerebras"] if configured["cerebras"] else [])
    if settings.supabase_url:
        # Anyone can sign up, and traffic, failures and remaining budget describe
        # every account. Personal workspaces see availability only.
        return {
            "primary": settings.llm_provider.lower(),
            "fallback_order": fallback_order,
            "providers": [{key: provider[key] for key in ("name", "configured", "available")} for provider in providers],
        }
    from app.services.shared_provider_service import shared_provider_status
    try:
        shared_budget = await shared_provider_status()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Shared provider budget status is unavailable.") from exc
    return {
        "primary": settings.llm_provider.lower(),
        "fallback_order": fallback_order,
        "providers": providers,
        "metrics": provider_metrics.snapshot(),
        "shared_budget": shared_budget,
        "note": "Configured means the server loaded a key; last outcome comes from a real generation request in this process.",
    }


@app.get("/api/v1/ready", tags=["system"])
async def readiness_check(request: Request) -> JSONResponse:
    headers = await enforce_public_limit(request, "probe", settings.rate_limit_probe_per_minute)
    result = await probe_cache.get("ready", settings.readiness_cache_seconds, _compute_readiness)
    return _probe_response(result, headers)


async def _compute_readiness() -> tuple[int, dict]:
    unavailable: list[str] = []
    degraded: list[str] = []
    try:
        async with postgres_engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except Exception:
        unavailable.append("postgresql")
    try:
        await asyncio.to_thread(qdrant_client.get_collections)
    except Exception:
        unavailable.append("qdrant")
    try:
        await asyncio.wait_for(neo4j_driver.verify_connectivity(), timeout=5.0)
    except Exception:
        degraded.append("neo4j")
    try:
        await asyncio.to_thread(storage_service.check_ready)
    except Exception:
        unavailable.append("object_storage")
    worker_count = None
    if settings.processing_role == "api":
        from app.services.worker_presence_service import active_worker_count
        try:
            worker_count = await active_worker_count()
            if worker_count == 0:
                degraded.append("ingestion_worker")
        except Exception:
            unavailable.append("worker_registry")
    elif not processing_coordinator.started:
        unavailable.append("processing_coordinator")
    if unavailable:
        return 503, {"detail": "Required services are unavailable: " + ", ".join(unavailable)}
    return 200, {
        "status": "ready",
        "revision": os.getenv("RENDER_GIT_COMMIT", "local"),
        "processing_queue_depth": processing_coordinator.queue_depth,
        "degraded_services": degraded,
        "graph_available": "neo4j" not in degraded,
        "ingestion_available": settings.processing_role == "combined" or bool(worker_count),
        "active_workers": worker_count,
        "processing_role": settings.processing_role,
    }
