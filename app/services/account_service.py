"""Delete everything a personal workspace stores.

The request is committed for every document before any remote cleanup, using the
same durable flag as a single PDF removal. From that commit on, nothing is
searchable or viewable, and an interrupted cleanup is resumed by the sweep.
"""
import logging
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import delete, func, select

from app.models.document_upload import Course, DocumentUpload, WorkspaceUsage
from app.services import feedback_service, saved_answers
from app.services.resource_budget_service import resource_budget_service
from app.services.workspaces import owner, today

logger = logging.getLogger(__name__)
USAGE_RETENTION_DAYS = 30


async def delete_workspace(session, delete_upload) -> dict[str, int]:
    """Remove the caller's library. ``delete_upload(session, id)`` removes one document everywhere."""
    workspace = owner(session)
    if not workspace:
        raise HTTPException(403, "Only a personal account can be deleted.")
    await resource_budget_service.lock(session)  # No upload or retry can start until this commits.
    records = (await session.execute(
        select(DocumentUpload).order_by(DocumentUpload.upload_id).with_for_update()
        .execution_options(populate_existing=True))).scalars().all()
    if any(record.status == "active" for record in records):
        await session.rollback()
        raise HTTPException(409, "A PDF is still processing. You can delete your account when it finishes.")
    requested = datetime.now(timezone.utc).isoformat()
    for record in records:
        result = record.result_json if isinstance(record.result_json, dict) else {}
        record.result_json = {"deletion_requested_at": requested, **result, "deletion_requested": True}
    # Today's counts stay until they expire: deleting them would reset the daily limits.
    await session.execute(delete(WorkspaceUsage).where(
        WorkspaceUsage.workspace == workspace, WorkspaceUsage.day < today()))
    await feedback_service.forget_account(session, workspace)
    await saved_answers.forget_account(session, workspace)
    upload_ids = [record.upload_id for record in records]
    await session.commit()

    for upload_id in upload_ids:
        try:
            await delete_upload(session, upload_id)
        except Exception:
            # Already requested durably; the sweep finishes it.
            await session.rollback()
            logger.exception("Account cleanup will be resumed upload=%s", upload_id)
    await resource_budget_service.lock(session)  # Do not drop a course an upload is joining.
    remaining = int(await session.scalar(select(func.count(DocumentUpload.upload_id))) or 0)
    if not remaining:
        for course in (await session.execute(select(Course))).scalars().all():
            await session.delete(course)
    await session.commit()
    return {"removed": len(upload_ids) - remaining, "remaining": remaining}


async def purge_old_usage(session) -> int:
    """Daily counts are only needed to enforce limits; do not keep them indefinitely."""
    cutoff = (datetime.now(timezone.utc) - timedelta(days=USAGE_RETENTION_DAYS)).date().isoformat()
    result = await session.execute(delete(WorkspaceUsage).where(WorkspaceUsage.day < cutoff))
    await session.commit()
    return result.rowcount
