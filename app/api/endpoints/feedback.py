from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, ConfigDict, Field

from app.core.database import get_postgres_session
from app.services import feedback_service

router = APIRouter(prefix="/api/v1/feedback", tags=["feedback"])


class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CitedPage(_Body):
    document_id: str = Field(min_length=1, max_length=64)
    page: int | None = Field(default=None, ge=1, le=100_000)


class Report(_Body):
    """Sent only when the person presses Send."""
    reason: Literal["incorrect", "incomplete", "wrong_page", "should_answer", "other"]
    comment: str = Field(default="", max_length=1_000)
    question: str = Field(min_length=1, max_length=4_000)
    answer: str = Field(max_length=20_000)
    sources: list[CitedPage] = Field(default_factory=list, max_length=30)


class Vote(_Body):
    course_id: str = Field(min_length=1, max_length=64)
    verdict: Literal["right", "wrong"]
    refused: bool
    provider: str = Field(pattern=r"^[a-z_]{1,40}$")
    retrieval_mode: Literal["vector_only", "one_hop", "two_hop"]
    confidence: Literal["high", "medium", "low", "insufficient"]
    report: Report | None = None


class Resolution(_Body):
    resolved: bool


@router.put("/{answer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def rate_answer(answer_id: UUID, vote: Vote, db=Depends(get_postgres_session)) -> None:
    body = vote.model_dump()
    report = body.pop("report") if vote.verdict == "wrong" else None
    if report:
        # PostgreSQL cannot store NUL.
        for key in ("question", "answer", "comment"):
            report[key] = report[key].replace("\0", "")
    await feedback_service.save_vote(db, str(answer_id), body, report)


@router.get("")
async def read_feedback(resolved: bool = False, db=Depends(get_postgres_session)) -> dict:
    return await feedback_service.overview(db, resolved=resolved)


@router.put("/reports/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
async def resolve_report(report_id: UUID, body: Resolution, db=Depends(get_postgres_session)) -> None:
    await feedback_service.set_resolved(db, str(report_id), body.resolved)
