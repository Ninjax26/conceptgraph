import asyncio
import json
import logging
import re
import time
from functools import lru_cache
from typing import Any, Literal

from fastapi.responses import StreamingResponse
from fastapi import APIRouter, Header, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, ConfigDict, Field

from app.core.exceptions import LLMConfigurationError
from app.services.query_profile import profile_query
from app.services.evidence_cache import evidence_cache, scope_key
from app.services.rag_service import RetrievalMode, RetrievalService
from app.services.rerank_service import RerankService
from app.services.synthesis_service import SynthesisService
from app.services.citation_service import prepare_evidence
from app.services.graph_evidence import (
    prerequisite_clause_refusal, score_graph_prerequisites, verified_prerequisite_evidence,
)
from app.services import saved_answers
from app.services.course_overview import FAILED, STARTER, UNAVAILABLE, overview_intent
from app.services.course_service import CourseNotFoundError, CourseNotReadyError, CourseService
from app.services.workspaces import owner, reserve, return_question
from app.core.database import get_postgres_session


router = APIRouter(prefix="/api/v1", tags=["query"])
logger = logging.getLogger(__name__)


class QueryRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    question: str = Field(..., min_length=1, max_length=4000)
    course_id: str = Field(..., min_length=1, max_length=256)
    retrieval_mode: RetrievalMode = RetrievalMode.TWO_HOP
    # Off for side-by-side comparisons, which would replace the answer being compared.
    save: bool = True


class AnswerConfidence(BaseModel):
    level: Literal["high", "medium", "low", "insufficient"]
    score: float = Field(ge=0, le=1)
    evidence_count: int = Field(ge=0)
    reason: str


class GenerationMetadata(BaseModel):
    provider_used: Literal["groq", "gemini", "cerebras", "evidence_fallback", "course_overview", "not_attempted"]
    failover_used: bool = False
    failover_reason: str | None = None


class QueryResponse(BaseModel):
    answer: str
    sources: list[dict[str, Any]]
    graph_context: list[dict[str, Any]]
    graph_metadata: dict[str, Any]
    confidence: AnswerConfidence
    generation_metadata: GenerationMetadata
    # Set when the answer was saved and can be reopened.
    answer_id: str | None = None


@lru_cache
def get_retrieval_service() -> RetrievalService:
    return RetrievalService()


@lru_cache
def get_rerank_service() -> RerankService:
    return RerankService()


@lru_cache
def get_synthesis_service() -> SynthesisService:
    return SynthesisService()


@router.post("/query", response_model=QueryResponse)
async def query_endpoint(
    request: QueryRequest,
    retrieval_service: RetrievalService = Depends(get_retrieval_service),
    db: AsyncSession = Depends(get_postgres_session),
    accept: str = Header(default=""),
):
    if "application/x-ndjson" not in accept:
        return await query_conceptgraph(request, retrieval_service, db)
    return StreamingResponse(
        stream_query(request, retrieval_service, db), media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no"},
    )


@router.get("/courses/{course_id}/starters")
async def course_starters(
    course_id: str,
    retrieval_service: RetrievalService = Depends(get_retrieval_service),
    db: AsyncSession = Depends(get_postgres_session),
) -> dict[str, list[str]]:
    """Questions this course can answer. Reads the graph only; never calls an AI provider."""
    try:
        context = await CourseService().get_ready_context(db, course_id)
    except CourseNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except CourseNotReadyError:
        return {"questions": []}
    await db.commit()  # Release the connection while waiting; a rollback would expire the loaded records.
    try:
        questions, overview = await asyncio.wait_for(asyncio.gather(
            retrieval_service.starter_questions(context), retrieval_service.course_overview(context, "summary"),
            return_exceptions=True), timeout=8)
        if isinstance(questions, BaseException):
            raise questions
        # Offer the overview only where it can actually be built.
        return {"questions": [STARTER, *questions] if overview and not isinstance(overview, BaseException) else questions}
    except Exception:
        # Suggestions are optional: an unavailable graph must not break the page.
        logger.warning("Starter questions are unavailable", exc_info=True)
        return {"questions": []}


def _line(**event):
    return json.dumps(event, ensure_ascii=False) + "\n"


async def stream_query(request, retrieval_service, db):
    events = asyncio.Queue()

    async def run():
        try:
            result = await query_conceptgraph(request, retrieval_service, db, events.put_nowait)
            events.put_nowait(result)
        except HTTPException as exc:
            events.put_nowait(exc)
        except Exception:
            logger.exception("Query stream failed")
            events.put_nowait(HTTPException(500, "The query could not be completed."))

    yield _line(stage="resolving")
    task = asyncio.create_task(run())
    try:
        while True:
            event = await events.get()
            if isinstance(event, HTTPException):
                yield _line(error=event.detail, status=event.status_code)
                return
            if isinstance(event, QueryResponse):
                # The answer contract requires the entire draft. Never stream
                # raw model tokens or an answer that might still be replaced.
                payload = event.model_dump(mode="json")
                answer = payload.pop("answer")
                yield _line(result=payload)
                for part in re.split(r"(?<=\])(?=\s)", answer):
                    if part:
                        yield _line(text=part)
                yield _line(done=True)
                return
            yield _line(stage=event)
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


async def _select_evidence(request, retrieval_service, course_context, progress):
    retrieval_started = time.perf_counter()
    try:
        retrieval_result = await retrieval_service.retrieve(
            question=request.question,
            context=course_context,
            retrieval_mode=request.retrieval_mode,
        )
    except Exception as exc:
        logger.exception("Retrieval pipeline failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Course retrieval is temporarily unavailable. Please try again.",
        ) from exc
    timings = retrieval_result["graph_metadata"].setdefault("timings", {})
    timings["retrieval_total_ms"] = round((time.perf_counter() - retrieval_started) * 1000, 2)
    if not retrieval_result["chunks"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Ready document records exist, but their indexed chunks are unavailable. "
                "Reprocess the affected document."
            ),
        )

    progress("ranking")
    rerank_service = get_rerank_service()
    rerank_started = time.perf_counter()
    try:
        ranked_chunks = await rerank_service.rerank(
            request.question,
            retrieval_result["chunks"],
        )
    except Exception as exc:
        logger.exception("Reranking pipeline failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Result ranking is temporarily unavailable. Please try again.",
        ) from exc
    # Graph-linked prerequisite passages get their own concept-level check and can
    # only be added as supporting context after primary evidence passes.
    primary_rerank_ms = (time.perf_counter() - rerank_started) * 1000
    evidence_started = time.perf_counter()
    sources, confidence = prepare_evidence(request.question, ranked_chunks)
    graph_rerank_ms = 0.0
    prerequisite_chunks = retrieval_result.get("graph_prerequisite_chunks") or []
    if prerequisite_chunks and 0 < len(sources) < 5:
        graph_rerank_started = time.perf_counter()
        supporting = await score_graph_prerequisites(
            rerank_service, request.question, prerequisite_chunks,
        )
        graph_rerank_ms = (time.perf_counter() - graph_rerank_started) * 1000
        if supporting:
            sources, confidence = prepare_evidence(request.question, [*ranked_chunks, *supporting])
    elif prerequisite_chunks and not sources:
        # A question about the prerequisite page itself: admitted only when the
        # documents state the path and the page passes the normal checks.
        graph_rerank_started = time.perf_counter()
        verified = await verified_prerequisite_evidence(
            rerank_service, request.question, prerequisite_chunks,
            retrieval_result.get("graph_context") or [], ranked_chunks,
        )
        graph_rerank_ms = (time.perf_counter() - graph_rerank_started) * 1000
        if verified:
            sources, confidence = verified
    clause_reason = prerequisite_clause_refusal(request.question, sources)
    if clause_reason:
        sources, confidence = [], {"level": "insufficient", "score": 0.0, "evidence_count": 0, "reason": clause_reason}
    timings["rerank_ms"] = round(primary_rerank_ms + graph_rerank_ms, 2)
    timings["evidence_ms"] = round((time.perf_counter() - evidence_started) * 1000 - graph_rerank_ms, 2)
    return retrieval_result, sources, confidence


async def query_conceptgraph(request, retrieval_service, db, progress=lambda stage: None):
    with profile_query() as profile:
        result = await _answer(request, retrieval_service, db, progress, profile)
        result.graph_metadata["timings"].update(profile)
        if request.save:
            result.answer_id = await saved_answers.save(
                db, request.course_id, request.question, result.model_dump(mode="json", exclude={"answer_id"}))
        return result


async def _overview(intent, retrieval_service, course_context, db, progress, query_started):
    """Quote the course's main topics. No provider is called, so no question is spent."""
    await db.commit()  # Release the connection; a rollback would expire the loaded records.
    progress("retrieving")
    started = time.perf_counter()
    try:
        built, graph = await asyncio.wait_for(asyncio.gather(
            retrieval_service.course_overview(course_context, intent),
            retrieval_service.fetch_course_graph(course_context)), timeout=15)
    except Exception:
        logger.warning("The course overview is unavailable; answering normally", exc_info=True)
        return None, FAILED
    if built is None:
        return None, UNAVAILABLE
    answer, sources = built
    finished = time.perf_counter()
    metadata = json.loads(json.dumps(graph.metadata))
    metadata.update(filter_reason="course_overview", question_returned=True if owner(db) else None)
    metadata["timings"] = {"graph_ms": round((finished - started) * 1000, 2), "generation_ms": 0.0,
                           "query_processing_ms": round((finished - query_started) * 1000, 2)}
    response = QueryResponse(
        answer=answer, sources=sources, graph_context=graph.concepts, graph_metadata=metadata,
        confidence=AnswerConfidence(level="medium", score=0, evidence_count=len(sources),
                                    reason="Each topic is quoted word for word from the page it cites."),
        generation_metadata=GenerationMetadata(provider_used="course_overview"),
    )
    return response, ""


async def _answer(request, retrieval_service, db, progress, profile):
    query_started = time.perf_counter()
    try:
        course_context = await CourseService().get_ready_context(db, request.course_id)
    except CourseNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except CourseNotReadyError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    intent = overview_intent(request.question, getattr(getattr(course_context, "course", None), "display_name", ""))
    if intent:
        overview, overview_note = await _overview(intent, retrieval_service, course_context, db, progress, query_started)
        if overview is not None:
            return overview

    charged_on = await reserve(db, "questions")
    course_ms = round((time.perf_counter() - query_started) * 1000, 2)
    progress("retrieving")
    key = scope_key(course_context, request.question, request.retrieval_mode)
    cached = evidence_cache.get(key)
    if cached is None:
        retrieval_result, sources, confidence = await _select_evidence(
            request, retrieval_service, course_context, progress)
        evidence_cache.put(key, course_context, retrieval_result, sources, confidence, profile)
    else:
        retrieval_result, sources, confidence = cached
        retrieval_result["graph_metadata"]["timings"] = dict.fromkeys(
            ("retrieval_total_ms", "rerank_ms", "evidence_ms", "vector_ms", "graph_ms"), 0.0)
    retrieval_result["graph_metadata"]["evidence_cache_hit"] = cached is not None
    timings = retrieval_result["graph_metadata"]["timings"]
    timings["course_resolution_ms"] = course_ms
    timings["generation_ms"] = 0.0
    if not sources:
        if intent:
            confidence = {**confidence, "reason": overview_note}
        # Nothing was generated, so a personal account gets the question back.
        returned = await return_question(db, charged_on)
        if returned is not None:
            retrieval_result["graph_metadata"]["question_returned"] = returned
        timings["query_processing_ms"] = round((time.perf_counter() - query_started) * 1000, 2)
        return QueryResponse(
            answer="I could not find enough reliable course content to answer this confidently.",
            sources=[],
            graph_context=retrieval_result["graph_context"],
            graph_metadata=retrieval_result["graph_metadata"],
            confidence=confidence,
            generation_metadata=GenerationMetadata(provider_used="not_attempted"),
        )
    progress("generating")
    synthesis_service = get_synthesis_service()
    generation_started = time.perf_counter()
    try:
        generation = await synthesis_service.synthesize_with_metadata(
            question=request.question,
            graph_context=(retrieval_result["graph_context"]
                if retrieval_result["graph_metadata"].get("filter_reason") == "query_subgraph" else []),
            sources=sources,
        )
    except LLMConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"LLM provider is not configured: {exc}",
        ) from exc
    except Exception as exc:
        logger.exception("Answer synthesis failed")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Answer generation is temporarily unavailable. Please try again.",
        ) from exc

    timings["generation_ms"] = round((time.perf_counter() - generation_started) * 1000, 2)
    timings["query_processing_ms"] = round((time.perf_counter() - query_started) * 1000, 2)
    return QueryResponse(
        answer=generation.answer,
        sources=sources,
        graph_context=retrieval_result["graph_context"],
        graph_metadata=retrieval_result["graph_metadata"],
        confidence=confidence,
        generation_metadata=GenerationMetadata(
            provider_used=generation.provider_used,
            failover_used=generation.failover_used,
            failover_reason=generation.failover_reason,
        ),
    )
