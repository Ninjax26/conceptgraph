"""Whether people found answers right.

A vote holds no text. The question and answer are stored only when the person
chooses to send a report, for the developer to read. They go when a PDF the
answer cites, its course or the account is deleted, and after 90 days at most.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import case, delete, func, null, select, update
from sqlalchemy.dialects.postgresql import insert

from app.models.document_upload import AnswerFeedback, Course, DocumentUpload
from app.services.workspaces import is_owner, owner

REPORT_RETENTION_DAYS = 90
VOTES_PER_DAY = 100
PAGE = 100


async def save_vote(session, answer_id: str, vote: dict[str, Any], report: dict[str, Any] | None) -> None:
    workspace = owner(session)
    if not workspace:
        raise HTTPException(403, "Sign in to rate an answer.")
    course = await session.scalar(select(Course).where(Course.id == vote["course_id"]))
    if course is None:
        raise HTTPException(404, "This course no longer exists.")
    detail = None
    if report is not None:
        names = await _cited_documents(session, course.id, report)
        detail = {
            "question": report["question"], "answer": report["answer"], "comment": report["comment"],
            "course_name": course.display_name, "document_ids": sorted(names),
            "sources": [{"document": names[source["document_id"]], "page": source["page"]} for source in report["sources"]],
        }
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    known = await session.scalar(select(AnswerFeedback.id).where(
        AnswerFeedback.workspace == workspace, AnswerFeedback.answer_id == answer_id))
    if known is None and int(await session.scalar(select(func.count(AnswerFeedback.id)).where(
            AnswerFeedback.workspace == workspace, AnswerFeedback.created_at >= start)) or 0) >= VOTES_PER_DAY:
        raise HTTPException(429, "That's a lot of ratings for one day. Try again tomorrow.")

    values = {key: vote[key] for key in ("course_id", "verdict", "refused", "provider", "retrieval_mode", "confidence")}
    statement = insert(AnswerFeedback).values(
        id=str(uuid4()), workspace=workspace, answer_id=answer_id, **values,
        reason=report["reason"] if report else None, detail=detail)
    changes: dict[str, Any] = {**values, "updated_at": func.now()}
    if report is not None or vote["verdict"] == "right":
        # A changed mind withdraws the report; voting "wrong" again keeps it.
        changes.update(reason=statement.excluded.reason, detail=statement.excluded.detail, resolved_at=None)
    await session.execute(statement.on_conflict_do_update(index_elements=["workspace", "answer_id"], set_=changes))
    await session.commit()


async def _cited_documents(session, course_id: str, report: dict[str, Any]) -> dict[str, str]:
    """Names of the cited PDFs, all of which must still be in the caller's course."""
    wanted = {source["document_id"] for source in report["sources"]}
    if not wanted:
        return {}
    # The shared lock makes a deletion that has begun wait, and then see this report.
    rows = (await session.scalars(select(DocumentUpload).where(
        DocumentUpload.upload_id.in_(wanted), DocumentUpload.course_uuid == course_id).with_for_update(read=True))).all()
    names = {row.upload_id: row.original_filename for row in rows
             if not (isinstance(row.result_json, dict) and row.result_json.get("deletion_requested"))}
    if set(names) != wanted:
        raise HTTPException(409, "A PDF this answer cites was deleted, so the report can't be sent.")
    return names


async def forget_document(session, course_id: str, upload_id: str, *, whole_course: bool) -> None:
    """Drop report text that cites a deleted PDF. The caller commits."""
    reports = (await session.scalars(select(AnswerFeedback).where(
        AnswerFeedback.course_id == course_id, AnswerFeedback.detail.is_not(None)))).all()
    for report in reports:
        if whole_course or upload_id in (report.detail or {}).get("document_ids", ()):
            report.detail = None


async def forget_account(session, workspace: str) -> None:
    await session.execute(delete(AnswerFeedback).where(AnswerFeedback.workspace == workspace))


async def purge_old_reports(session) -> int:
    cutoff = datetime.now(timezone.utc) - timedelta(days=REPORT_RETENTION_DAYS)
    result = await session.execute(update(AnswerFeedback).where(
        AnswerFeedback.updated_at < cutoff, AnswerFeedback.detail.is_not(None))
        .values(detail=null(), updated_at=AnswerFeedback.updated_at).execution_options(synchronize_session=False))
    await session.commit()
    return result.rowcount


def require_owner(session) -> str:
    if not is_owner(session):
        # Do not reveal that the page exists.
        raise HTTPException(404, "Not Found")
    return owner(session)


async def overview(session, *, resolved: bool) -> dict[str, Any]:
    """Totals and reports for the site's owner. Never says who wrote a report."""
    me = require_owner(session)
    mine = AnswerFeedback.workspace == me
    wrong = AnswerFeedback.verdict == "wrong"

    async def counts(*where) -> dict[str, int]:
        row = (await session.execute(select(
            func.count(AnswerFeedback.id), func.coalesce(func.sum(case((wrong, 1), else_=0)), 0),
            func.coalesce(func.sum(case((AnswerFeedback.refused, 1), else_=0)), 0),
            func.coalesce(func.sum(case((AnswerFeedback.refused & wrong, 1), else_=0)), 0),
            func.count(func.distinct(AnswerFeedback.workspace))).where(*where))).one()
        total, bad, refused, refused_bad = (int(value) for value in row[:4])
        return {"right": total - refused - (bad - refused_bad), "wrong": bad - refused_bad,
                "refused_right": refused - refused_bad, "refused_wrong": refused_bad, "people": int(row[4])}

    reasons = (await session.execute(select(AnswerFeedback.reason, func.count(AnswerFeedback.id))
               .where(~mine, AnswerFeedback.reason.is_not(None)).group_by(AnswerFeedback.reason))).all()
    done = AnswerFeedback.resolved_at.is_not(None)
    shown = (AnswerFeedback.detail.is_not(None), done if resolved else ~done)
    rows = (await session.scalars(select(AnswerFeedback).where(*shown)
            .order_by(AnswerFeedback.updated_at.desc(), AnswerFeedback.id).limit(PAGE))).all()
    return {
        "others": await counts(~mine), "yours": await counts(mine),
        "reasons": {reason: int(count) for reason, count in reasons},
        "open_reports": int(await session.scalar(select(func.count(AnswerFeedback.id)).where(shown[0], ~done)) or 0),
        "reports": [{
            "id": row.id, "at": row.updated_at.isoformat(), "reason": row.reason, "refused": row.refused,
            "provider": row.provider, "retrieval_mode": row.retrieval_mode, "confidence": row.confidence,
            "yours": row.workspace == me, "resolved": row.resolved_at is not None,
            **{key: row.detail.get(key) for key in ("question", "answer", "comment", "course_name", "sources")},
        } for row in rows],
    }


async def set_resolved(session, report_id: str, resolved: bool) -> None:
    require_owner(session)
    result = await session.execute(update(AnswerFeedback).where(AnswerFeedback.id == report_id)
        .values(resolved_at=func.now() if resolved else None, updated_at=AnswerFeedback.updated_at)
        .execution_options(synchronize_session=False))
    if not result.rowcount:
        raise HTTPException(404, "This report no longer exists.")
    await session.commit()
