"""Keep a person's answers so they can be reopened without asking again.

Saving is on until the person turns it off. An answer goes when a PDF it cites,
its course or the account is deleted, or when the person removes it.
"""
from __future__ import annotations

import hashlib
import json
import logging
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from app.models.document_upload import Course, DocumentUpload, SavedAnswer, WorkspacePreference
from app.services.course_service import CourseService
from app.services.workspaces import owner

logger = logging.getLogger(__name__)
MAX_ANSWERS = 100  # Per account; the oldest make room.
MAX_BYTES = 200_000


async def is_saving(session) -> bool:
    chosen = await session.scalar(select(WorkspacePreference.save_answers).where(WorkspacePreference.workspace == owner(session)))
    return chosen is not False


async def save(session, course_name_or_id: str, question: str, response: dict[str, Any]) -> str | None:
    """Store an answer and return its ID, or None when it is not to be kept.

    Never raises: a person who asked a question gets the answer either way.
    """
    workspace = owner(session)
    # A refusal has nothing to come back to.
    cited = {source.get("document_id") for source in response.get("sources") or ()}
    if not workspace or not cited or not all(isinstance(key, str) for key in cited):
        return None
    try:
        if not await is_saving(session):
            return None
        course = await CourseService().resolve(session, course_name_or_id)
        # The shared lock makes a deletion that has begun wait, and then find this answer.
        documents = (await session.scalars(select(DocumentUpload).where(
            DocumentUpload.upload_id.in_(cited), DocumentUpload.course_uuid == course.id).with_for_update(read=True))).all()
        if {row.upload_id for row in documents
                if not (isinstance(row.result_json, dict) and row.result_json.get("deletion_requested"))} != cited:
            await session.rollback()
            return None
        if len(json.dumps(response)) > MAX_BYTES:
            # The answer and its evidence matter most; the map can be drawn again by asking.
            response = {**response, "graph_context": [], "graph_metadata": {**response["graph_metadata"], "filter_reason": "map_not_saved"}}
            if len(json.dumps(response)) > MAX_BYTES:
                await session.rollback()
                return None
        key = hashlib.sha256(" ".join(question.casefold().split()).encode()).hexdigest()
        statement = insert(SavedAnswer).values(
            id=str(uuid4()), workspace=workspace, course_id=course.id, question_key=key, question=question,
            response=response, document_ids=sorted(cited))
        # Asking again replaces the answer. The new ID keeps a rating of the old one apart.
        answer_id = await session.scalar(statement.on_conflict_do_update(
            index_elements=["workspace", "course_id", "question_key"],
            set_={name: statement.excluded[name] for name in ("id", "question", "response", "document_ids")} | {"saved_at": func.clock_timestamp()},
        ).returning(SavedAnswer.id))
        kept = select(SavedAnswer.id).where(SavedAnswer.workspace == workspace).order_by(
            SavedAnswer.saved_at.desc(), SavedAnswer.id).limit(MAX_ANSWERS)
        await session.execute(delete(SavedAnswer).where(SavedAnswer.workspace == workspace, SavedAnswer.id.not_in(kept))
                              .execution_options(synchronize_session=False))
        await session.commit()
        return answer_id
    except Exception:
        logger.warning("An answer could not be saved", exc_info=True)
        await session.rollback()
        return None


def _mine(session):
    workspace = owner(session)
    if not workspace:
        raise HTTPException(403, "Sign in to keep answers.")
    return SavedAnswer.workspace == workspace


async def listing(session) -> dict[str, Any]:
    rows = (await session.execute(
        select(SavedAnswer.id, SavedAnswer.question, SavedAnswer.course_id, SavedAnswer.saved_at, SavedAnswer.document_ids, Course.display_name)
        .join(Course, Course.id == SavedAnswer.course_id).where(_mine(session))
        .order_by(SavedAnswer.saved_at.desc(), SavedAnswer.id).limit(MAX_ANSWERS))).all()
    return {"saving": await is_saving(session), "limit": MAX_ANSWERS, "answers": [
        {"id": row.id, "question": row.question, "course_id": row.course_id, "course_name": row.display_name,
         "saved_at": row.saved_at.isoformat(), "documents": len(row.document_ids)} for row in rows]}


async def read(session, answer_id: str) -> dict[str, Any]:
    row = await session.scalar(select(SavedAnswer).where(_mine(session), SavedAnswer.id == answer_id))
    if row is None:
        raise HTTPException(404, "This answer is no longer saved.")
    return {"id": row.id, "question": row.question, "course_id": row.course_id, "saved_at": row.saved_at.isoformat(),
            "response": {**row.response, "answer_id": row.id}}


async def remove(session, answer_id: str | None = None) -> int:
    """Delete one answer, or all of them."""
    where = [_mine(session)] + ([SavedAnswer.id == answer_id] if answer_id else [])
    result = await session.execute(delete(SavedAnswer).where(*where).execution_options(synchronize_session=False))
    await session.commit()
    if answer_id and not result.rowcount:
        raise HTTPException(404, "This answer is no longer saved.")
    return result.rowcount


async def set_saving(session, saving: bool) -> None:
    _mine(session)
    statement = insert(WorkspacePreference).values(workspace=owner(session), save_answers=saving)
    await session.execute(statement.on_conflict_do_update(index_elements=["workspace"], set_={"save_answers": saving}))
    await session.commit()


async def forget_document(session, course_id: str, upload_id: str, *, whole_course: bool) -> None:
    """Remove answers that cite a deleted PDF. The caller commits."""
    answers = (await session.scalars(select(SavedAnswer).where(SavedAnswer.course_id == course_id))).all()
    for answer in answers:
        if whole_course or upload_id in answer.document_ids:
            await session.delete(answer)


async def forget_account(session, workspace: str) -> None:
    for table in (SavedAnswer, WorkspacePreference):
        await session.execute(delete(table).where(table.workspace == workspace).execution_options(synchronize_session=False))
