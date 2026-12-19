"""PostgreSQL-backed request budgets shared by API and ingestion processes."""

from contextvars import ContextVar

from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.core.config import settings
from app.core.blocking import run_blocking_safely
from app.core.database import AsyncSessionLocal
from app.core.exceptions import LLMProviderRateLimitError, LLMProviderUnavailableError, SharedProviderBudgetExceeded
from app.services.query_profile import measure, record
from app.services.provider_metrics import provider_metrics
from app.services.provider_budget_policy import BudgetUsage, admission_denial, estimated_reservation

provider_call_counts: ContextVar[dict[str, int] | None] = ContextVar("provider_call_counts", default=None)


# Keep the original transaction lock for mixed-version deployments. Read the
# clock once *after* acquiring it, including when a waiter crosses midnight.
# ON CONFLICT sees the latest locked row even when the statement snapshot
# predates another process's commit. Never read old counters in a sibling CTE.
_RESERVE_SQL = text("""
    WITH locked AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(hashtext(:key))
    ), tick AS MATERIALIZED (
        SELECT extract(epoch FROM clock_timestamp()) AS epoch FROM locked
    )
    INSERT INTO provider_budgets AS b (
        scope, provider, minute_window, day_window, minute_requests, day_requests,
        minute_estimated_tokens, day_estimated_tokens
    )
    SELECT :scope, :provider, floor(epoch / 60), floor(epoch / 86400), 1, 1,
           CAST(:tokens AS bigint), CAST(:tokens AS bigint)
    FROM tick
    ON CONFLICT (scope, provider) DO UPDATE SET
        minute_window = excluded.minute_window,
        day_window = excluded.day_window,
        minute_requests = 1 + CASE WHEN b.minute_window = excluded.minute_window
                                   THEN b.minute_requests ELSE 0 END,
        day_requests = 1 + CASE WHEN b.day_window = excluded.day_window
                                THEN b.day_requests ELSE 0 END,
        minute_estimated_tokens = excluded.minute_estimated_tokens +
            CASE WHEN b.minute_window = excluded.minute_window THEN b.minute_estimated_tokens ELSE 0 END,
        day_estimated_tokens = excluded.day_estimated_tokens +
            CASE WHEN b.day_window = excluded.day_window THEN b.day_estimated_tokens ELSE 0 END
    RETURNING (SELECT epoch FROM tick) AS epoch,
              minute_requests - 1 AS minute_requests, day_requests - 1 AS day_requests,
              minute_estimated_tokens - :tokens AS minute_estimated_tokens,
              day_estimated_tokens - :tokens AS day_estimated_tokens
""")


async def reserve_provider_request(provider: str, *, operation: str = "interactive", estimated_tokens: int = 0):
    with measure(f"{provider}_budget"):
        await _reserve(provider, operation, estimated_tokens)


async def _reserve(provider, operation, estimated_tokens):
    if type(estimated_tokens) is not int or estimated_tokens < 0:
        raise ValueError("Estimated token reservation must be a nonnegative integer.")
    if not settings.shared_provider_limits_enabled:
        if settings.processing_role in {"api", "worker"}:
            raise LLMProviderUnavailableError("Shared provider budgets must be enabled for split-process operation.")
        return
    params = {
        "key": f"conceptgraph:provider:{settings.shared_provider_scope}:{provider}",
        "scope": settings.shared_provider_scope, "provider": provider, "tokens": estimated_tokens,
    }
    try:
        for attempt in range(2):
            committing = False
            try:
                async with AsyncSessionLocal() as session:
                    async with session.begin():
                        with measure(f"{provider}_reservation_statement"):
                            row = (await session.execute(_RESERVE_SQL, params)).one()
                        usage = BudgetUsage(row.minute_requests, row.day_requests,
                                            row.minute_estimated_tokens, row.day_estimated_tokens)
                        denial = admission_denial(settings, usage, operation=operation,
                                                  estimated_tokens=estimated_tokens, epoch=float(row.epoch))
                        if denial is not None:
                            reason, retry = denial
                            # Exiting begin() with an exception rolls back even a first insert.
                            raise SharedProviderBudgetExceeded(
                                f"Application-wide provider {reason} budget reached.", retry_after_seconds=retry)
                        committing = True
                return
            except DBAPIError as exc:
                # A lost commit acknowledgement may mean the slot was consumed.
                # Fail closed in that case. Only retry an uncommitted disconnect.
                if committing or attempt or not exc.connection_invalidated:
                    raise
                record(f"{provider}_reservation_reconnects")
    except LLMProviderRateLimitError:
        raise
    except Exception as exc:
        raise LLMProviderUnavailableError("Shared provider budget storage is unavailable; no provider request was sent.") from exc


async def observe_provider_call(provider, operation, generate, *, input_characters, failover=False, repair=False):
    await reserve_provider_request(provider, operation=operation, estimated_tokens=estimated_reservation(input_characters, operation))
    counters = provider_call_counts.get()
    if counters is not None:
        counters[operation] = counters.get(operation, 0) + 1
    record(f"{provider}_attempts")
    with measure(f"{provider}_call"):
        return await run_blocking_safely(
            provider_metrics.observe, provider, operation, generate,
            input_characters=input_characters, failover=failover, repair=repair,
        )


async def shared_provider_status():
    status = {"enabled": settings.shared_provider_limits_enabled,
              "requests_per_minute": settings.provider_requests_per_minute,
              "requests_per_day": settings.provider_requests_per_day,
              "estimated_tokens_per_minute": settings.provider_estimated_tokens_per_minute,
              "estimated_tokens_per_day": settings.provider_estimated_tokens_per_day,
              "interactive_reserves": {
                  "requests_per_minute": settings.provider_interactive_request_reserve_per_minute,
                  "requests_per_day": settings.provider_interactive_request_reserve_per_day,
                  "estimated_tokens_per_minute": settings.provider_interactive_token_reserve_per_minute,
                  "estimated_tokens_per_day": settings.provider_interactive_token_reserve_per_day,
              },
              "usage": [], "note": "Attempt reservations shared by database/scope. UTC windows; failures and cancellations retain reservations. Tokens estimate characters/4 plus an operation output allowance, not vendor billing or a hard token quota. Zero token limits/reserves disable enforcement. Earlier requests and older processes do not supply token reservations. Cohere rerank attempts, Qdrant-hosted document upserts and query embeddings are reserved before their requests; Cohere-reported rerank search units are recorded separately from token counts. Qdrant-hosted embedding usage is not captured."}
    if not status["enabled"]:
        return status
    async with AsyncSessionLocal() as session:
        rows = (await session.execute(text("SELECT provider, CASE WHEN minute_window=floor(extract(epoch FROM now())/60) "
                                           "THEN minute_requests ELSE 0 END AS minute_requests, "
                                           "CASE WHEN day_window=floor(extract(epoch FROM now())/86400) "
                                           "THEN day_requests ELSE 0 END AS day_requests, "
                                           "CASE WHEN minute_window=floor(extract(epoch FROM now())/60) THEN minute_estimated_tokens ELSE 0 END AS minute_estimated_tokens, "
                                           "CASE WHEN day_window=floor(extract(epoch FROM now())/86400) THEN day_estimated_tokens ELSE 0 END AS day_estimated_tokens "
                                           "FROM provider_budgets WHERE scope=:scope"),
                                      {"scope": settings.shared_provider_scope})).mappings().all()
    status["usage"] = [dict(row) for row in rows]
    return status
