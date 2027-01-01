from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, ConfigDict

from app.core.database import get_postgres_session
from app.services import saved_answers

router = APIRouter(prefix="/api/v1/answers", tags=["answers"])


class Saving(BaseModel):
    model_config = ConfigDict(extra="forbid")

    saving: bool


@router.get("")
async def list_answers(db=Depends(get_postgres_session)) -> dict:
    return await saved_answers.listing(db)


@router.delete("")
async def clear_answers(db=Depends(get_postgres_session)) -> dict[str, int]:
    return {"removed": await saved_answers.remove(db)}


@router.put("/settings", status_code=status.HTTP_204_NO_CONTENT)
async def change_saving(body: Saving, db=Depends(get_postgres_session)) -> None:
    await saved_answers.set_saving(db, body.saving)


@router.get("/{answer_id}")
async def read_answer(answer_id: UUID, db=Depends(get_postgres_session)) -> dict:
    return await saved_answers.read(db, str(answer_id))


@router.delete("/{answer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_answer(answer_id: UUID, db=Depends(get_postgres_session)) -> None:
    await saved_answers.remove(db, str(answer_id))
