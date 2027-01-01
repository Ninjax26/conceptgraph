"""HTTP sessions see only their courses. Worker sessions retain their existing job scope."""
import logging
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import event, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import with_loader_criteria

from app.core.config import settings
from app.models.document_upload import Course, DocumentUpload, WorkspaceCourse, WorkspaceUsage


logger = logging.getLogger(__name__)


def owner(session):
    info = getattr(session, "info", None)
    return info.get("workspace") if isinstance(info, dict) else None


def is_owner(session):
    """Whether the caller runs this site. Account IDs are derived from verified sign-ins."""
    configured = settings.owner_account_id.strip().lower()
    return bool(configured) and owner(session) == configured


def scope_session(session, workspace):
    session.info["workspace"] = workspace
    courses = select(WorkspaceCourse.course_id)
    if workspace:
        courses = courses.where(WorkspaceCourse.workspace == workspace)
        course_filter = Course.id.in_(courses)
        document_filter = DocumentUpload.course_uuid.in_(courses)
    else:
        # Even a return to legacy auth must not expose personal uploads.
        course_filter = Course.id.not_in(courses)
        document_filter = or_(DocumentUpload.course_uuid.is_(None), DocumentUpload.course_uuid.not_in(courses))

    @event.listens_for(session.sync_session, "do_orm_execute")
    def scope(execution):
        if execution.execution_options.get("installation_totals"):
            return
        if execution.is_select or execution.is_update or execution.is_delete:
            execution.statement = execution.statement.options(
                with_loader_criteria(Course, course_filter, include_aliases=True, propagate_to_loaders=False),
                with_loader_criteria(DocumentUpload, document_filter, include_aliases=True, propagate_to_loaders=False),
            )


def today():
    return datetime.now(timezone.utc).date().isoformat()


def limits():
    return dict(questions=settings.personal_questions, uploads=settings.personal_uploads, retries=settings.personal_retries,
                documents=settings.personal_documents, courses=settings.personal_courses,
                source_bytes=settings.personal_storage_mb * 1024**2, pages=settings.personal_pages, pending=1)


async def usage(session):
    workspace = owner(session)
    if not workspace:
        raise HTTPException(403, "Sign in to see your usage.")
    row = await session.get(WorkspaceUsage, (workspace, today()))
    documents, size, pages, pending = (await session.execute(select(
        func.count(DocumentUpload.upload_id), func.coalesce(func.sum(DocumentUpload.source_bytes), 0),
        func.coalesce(func.sum(DocumentUpload.page_count), 0),
        func.count(DocumentUpload.upload_id).filter(DocumentUpload.status == "active"),
    ))).one()
    courses = await session.scalar(select(func.count(Course.id)))
    return {
        "used": dict(questions=row.questions if row else 0, uploads=row.uploads if row else 0,
                     retries=row.retries if row else 0,
                     documents=documents, courses=courses, source_bytes=size, pages=pages, pending=pending),
        "limits": limits(),
        "account_id": workspace,
        "owner": is_owner(session),
        "saves_answers": True,
    }


async def reserve(session, kind, *, new_bytes=None, new_pages=0):
    workspace = owner(session)
    if not workspace:
        return
    if kind in {"uploads", "retries"}:
        # Caller holds the same transaction-scoped admission lock as global accounting.
        stats = await usage(session)
        used, allowed = stats["used"], stats["limits"]
        if used["pending"]:
            raise HTTPException(429, "Wait for your current PDF to finish processing.")
        if new_bytes is not None:
            # The new course has already been flushed, the new PDF has not.
            if used["courses"] > allowed["courses"] or used["documents"] >= allowed["documents"]:
                raise HTTPException(429, "Your course or PDF limit is reached. Remove a PDF first.")
            if used["source_bytes"] + new_bytes > allowed["source_bytes"]:
                raise HTTPException(429, "Your workspace storage is full.")
            if used["pages"] + new_pages > allowed["pages"]:
                left = max(0, allowed["pages"] - used["pages"])
                raise HTTPException(429, f"This PDF has {new_pages} pages and your workspace has room for {left}. "
                                         "Remove a PDF or upload a shorter one.")
    column, cap = {
        "questions": (WorkspaceUsage.questions, settings.personal_questions),
        "uploads": (WorkspaceUsage.uploads, settings.personal_uploads),
        "retries": (WorkspaceUsage.retries, settings.personal_retries),
    }[kind]
    day = today()
    statement = insert(WorkspaceUsage).values(workspace=workspace, day=day, **{kind: 1})
    statement = statement.on_conflict_do_update(
        index_elements=["workspace", "day"], set_={kind: column + 1}, where=column < cap,
    ).returning(column)
    if await session.scalar(statement) is None:
        raise HTTPException(429, f"Daily limit reached ({cap} {kind}). Resets at midnight UTC.")
    if kind == "questions":
        # Release the row lock before invoking any external providers.
        await session.commit()
    return day


async def return_question(session, day):
    """Give back a question that was refused before any answer was generated.

    Refusals still cost search and ranking, so only a few a day are free.
    Returns whether it was given back, or None outside personal workspaces.
    """
    workspace = owner(session)
    if not workspace or not day:
        return None
    try:
        returned = await session.scalar(
            update(WorkspaceUsage)
            .where(WorkspaceUsage.workspace == workspace, WorkspaceUsage.day == day, WorkspaceUsage.questions > 0,
                   WorkspaceUsage.returned < settings.personal_free_refusals)
            .values(questions=WorkspaceUsage.questions - 1, returned=WorkspaceUsage.returned + 1)
            .returning(WorkspaceUsage.returned)
            .execution_options(synchronize_session=False))
        await session.commit()
        return returned is not None
    except Exception:
        # The refusal itself is still a valid answer; the question just stays counted.
        logger.warning("A refused question could not be returned", exc_info=True)
        await session.rollback()
        return False
