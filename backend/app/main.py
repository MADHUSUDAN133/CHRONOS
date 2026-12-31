from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router
from app.config import settings
from app.models.db import RepositoryAccessORM, RepositoryORM, SessionLocal, UserORM, init_db
from app.services.pipeline import execute_and_persist_repo_analysis
from app.services.sample_repo import ensure_sample_repository
from app.utils.logging import RequestContextMiddleware, configure_structured_logging

configure_structured_logging(logging.INFO)
logger = logging.getLogger("chronos")


def _ensure_default_user(db) -> UserORM:
    user = db.query(UserORM).filter(UserORM.id == "usr_local_dev").first()
    if not user:
        user = UserORM(
            id="usr_local_dev",
            email="developer@chronos.local",
            display_name="Local Workspace Developer",
            role="admin",
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def _bootstrap_sample_repo() -> None:
    """
    If no repositories exist yet, create and analyze a REAL local multi-commit Git repository
    (`chronos-payments-demo`, explicitly flagged `is_sample=True`).
    """
    db = SessionLocal()
    try:
        user = _ensure_default_user(db)
        if db.query(RepositoryORM).count() > 0:
            return
        repo_path = ensure_sample_repository()
        sample_repo = RepositoryORM(
            id="repo_sample_payments",
            name="chronos-payments-demo",
            owner="chronos-demo",
            source_type="sample",
            source_url=None,
            local_path=str(repo_path),
            default_branch="main",
            analysis_status="pending",
            is_sample=True,
        )
        db.add(sample_repo)
        db.flush()
        db.add(RepositoryAccessORM(
            id="acc_sample_dev",
            repo_id=sample_repo.id,
            user_id=user.id,
            permission="admin",
        ))
        db.commit()
        db.refresh(sample_repo)
        result = execute_and_persist_repo_analysis(db, sample_repo, max_commits=100, actor=user.email)
        logger.info("Bootstrapped sample repository: %s", result)
    except Exception as exc:
        logger.warning("Failed to bootstrap sample repository: %s", exc)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.ensure_directories()
    init_db()
    _bootstrap_sample_repo()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Agentic AI platform for software historical intelligence, temporal knowledge graphs, "
        "counterfactual experiments, decision health monitoring, and adversarial verification."
    ),
    lifespan=lifespan,
)

app.add_middleware(RequestContextMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    req_id = getattr(request.state, "request_id", None)
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": exc.detail,
            "error": {
                "code": f"HTTP_{exc.status_code}",
                "message": exc.detail,
                "request_id": req_id,
            },
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    req_id = getattr(request.state, "request_id", None)
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Request validation failed.",
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid request payload or parameters.",
                "details": exc.errors(),
                "request_id": req_id,
            },
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    req_id = getattr(request.state, "request_id", None)
    logger.exception("Unhandled exception [request_id=%s]: %s", req_id, exc)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error.",
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "An unexpected internal error occurred.",
                "request_id": req_id,
            },
        },
    )


# Mount both /api (frontend default) and /api/v1 (explicitly versioned contract)
app.include_router(router, prefix=settings.api_prefix)
app.include_router(router, prefix="/api/v1", tags=["v1"])


@app.get("/")
def root():
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "api": settings.api_prefix,
        "api_v1": "/api/v1",
    }
