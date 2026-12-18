"""HTTP routes for the learner competition."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from . import auth, competition
from .concurrency import SEMAPHORE
from .sandbox import SandboxError

router = APIRouter()


class QuizSubmitIn(BaseModel):
    session_id: str
    answers: dict[str, int]


class CodeIn(BaseModel):
    code: str = Field(max_length=competition.MAX_CODE_BYTES)


@router.get("/api/competition/overview")
def api_overview(user: dict | None = Depends(auth.optional_user)):
    return competition.overview(user["id"] if user else None)


@router.get("/api/competition/levels/{level}")
def api_level(level: str, user: dict | None = Depends(auth.optional_user)):
    return competition.level_detail(user["id"] if user else None, level)


@router.post("/api/competition/quiz/{level}/start")
def api_quiz_start(level: str, user: dict = Depends(auth.require_user)):
    return competition.start_quiz(user["id"], level)


@router.post("/api/competition/quiz/{level}/submit")
def api_quiz_submit(level: str, payload: QuizSubmitIn, user: dict = Depends(auth.require_user)):
    return competition.submit_quiz(user["id"], level, payload.session_id, payload.answers)


@router.post("/api/competition/levels/{level}/attempt")
def api_attempt_start(level: str, user: dict = Depends(auth.require_user)):
    return competition.start_attempt(user["id"], level)


@router.get("/api/competition/attempts/{attempt_id}")
def api_attempt(attempt_id: str, user: dict = Depends(auth.require_user)):
    return competition.get_attempt(user["id"], attempt_id)


@router.post("/api/competition/attempts/{attempt_id}/submit")
async def api_attempt_submit(
    attempt_id: str, payload: CodeIn, user: dict = Depends(auth.require_user)
):
    async with SEMAPHORE:
        try:
            return await competition.submit_attempt(user["id"], attempt_id, payload.code)
        except SandboxError as exc:
            raise HTTPException(503, str(exc)) from exc


@router.post("/api/competition/attempts/{attempt_id}/reveal")
def api_attempt_reveal(attempt_id: str, user: dict = Depends(auth.require_user)):
    return competition.reveal_attempt(user["id"], attempt_id)


@router.get("/api/competition/leaderboard")
def api_leaderboard(scope: str = "all", user: dict | None = Depends(auth.optional_user)):
    return competition.leaderboard(scope, user["id"] if user else None)
