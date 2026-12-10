"""Pytest fixtures providing an isolated test database, FastAPI TestClient/AsyncClient, and helpers."""

from collections.abc import Generator
from pathlib import Path
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

import app.db.session as db_session
import app.main as main_module
from app.core.config import get_settings
from app.core.rate_limit import limiter, login_tracker
from app.core.security import hash_password
from app.db.seed import seed_initial_jobs
from app.db.session import get_session
from app.main import create_app
from app.models.user import User
from app.services.rag_service import invalidate_job_chunks_cache


@pytest.fixture()
def test_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Configure isolated environment variables for tests."""
    upload_dir = tmp_path / "resumes"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("FRONTEND_URL", "http://localhost:3000")
    monkeypatch.setenv("BACKEND_URL", "http://localhost:8000")
    monkeypatch.setenv("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/v1/auth/google/callback")
    monkeypatch.setenv("CORS_ORIGINS", '["http://localhost:3000"]')
    monkeypatch.setenv("COOKIE_SECURE", "false")
    monkeypatch.setenv("JWT_SECRET_KEY", "test-jwt-secret-key-at-least-32-characters-long")
    monkeypatch.setenv("SESSION_SECRET_KEY", "test-session-secret-key-at-least-32-chars")
    monkeypatch.setenv("EMAIL_PROVIDER", "console")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-google-client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-google-client-secret")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("GROKAI_API_KEY", "")
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("LLM_BASE_URL", "")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture()
def test_engine(test_env):
    """Create an isolated in-memory SQLite engine shared across connections via StaticPool."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)
    db_session.engine = engine
    main_module.engine = engine
    invalidate_job_chunks_cache()
    with Session(engine) as session:
        seed_initial_jobs(session)
    return engine


@pytest.fixture()
def session(test_engine) -> Generator[Session, None, None]:
    with Session(test_engine) as s:
        yield s


@pytest.fixture()
def client(test_engine, session: Session) -> Generator[TestClient, None, None]:
    """Return a FastAPI TestClient wired to the isolated test DB."""
    if hasattr(limiter, "_storage") and hasattr(limiter._storage, "reset"):
        limiter._storage.reset()
    login_tracker.reset()

    app = create_app(get_settings())

    def _override_session() -> Generator[Session, None, None]:
        with Session(test_engine) as s:
            yield s

    app.dependency_overrides[get_session] = _override_session
    with TestClient(app) as tc:
        yield tc


@pytest.fixture()
def admin_user(session: Session) -> User:
    """Create a verified admin user for RBAC tests."""
    user = User(
        email="admin@aivontech.com",
        name="Admin User",
        hashed_password=hash_password("AdminPass!123"),
        is_active=True,
        is_verified=True,
        role="admin",
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
