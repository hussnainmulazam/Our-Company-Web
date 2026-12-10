"""Application configuration loaded from environment variables via pydantic-settings."""

from functools import lru_cache
import json
import os
from typing import Any, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL connection strings to use the psycopg 3 driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Settings(BaseSettings):
    """Typed environment settings for the AIvontech backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    APP_NAME: str = "AIvontech API"
    ENVIRONMENT: Literal["development", "staging", "production"] = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # URLs & CORS
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"
    CORS_ORIGINS: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    # Database (Neon pooled PostgreSQL)
    DATABASE_URL: str = "sqlite:///./dev.db"
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 5
    DB_POOL_RECYCLE: int = 300
    DB_ECHO: bool = False

    # Security & JWT
    JWT_SECRET_KEY: str = "dev-only-jwt-secret-change-me-in-production-64-bytes-minimum"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    SESSION_SECRET_KEY: str = "dev-only-session-secret-change-me-in-production"
    VERIFICATION_TOKEN_EXPIRE_MINUTES: int = 60

    # Initial Admin Seed Credentials (provided via .env, never hardcoded)
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""

    # Cookies
    COOKIE_SECURE: bool = True
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_DOMAIN: str | None = None
    ACCESS_COOKIE_NAME: str = "aivontech_access_token"
    REFRESH_COOKIE_NAME: str = "aivontech_refresh_token"
    STUDENT_ACCESS_COOKIE_NAME: str = "aivontech_student_access_token"
    STUDENT_REFRESH_COOKIE_NAME: str = "aivontech_student_refresh_token"

    # Google OAuth 2.0 / OIDC
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str | None = None

    # Optional future OAuth providers (config-level extension)
    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""
    MICROSOFT_CLIENT_ID: str = ""
    MICROSOFT_CLIENT_SECRET: str = ""

    # Email service
    EMAIL_PROVIDER: Literal["console", "resend", "smtp"] = "console"
    EMAIL_FROM: str = "no-reply@aivontech.com"
    EMAIL_FROM_NAME: str = "AIvontech"
    RESEND_API_KEY: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_USE_TLS: bool = True

    # Rate limiting & uploads
    RATE_LIMIT_STORAGE_URI: str = "memory://"
    MAX_REQUEST_SIZE_BYTES: int = 6 * 1024 * 1024  # 6 MB
    STORAGE_BUCKET: str = "aivontech"
    UPLOAD_DIR: str = "uploads"
    MAX_RESUME_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB

    # OpenAI Agents SDK + Groq / OpenAI-compatible RAG settings
    OPENAI_API_KEY: str = ""
    GROKAI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    LLM_BASE_URL: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"
    RAG_TOP_K: int = 4

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                parsed = json.loads(stripped)
                return [str(origin).strip().rstrip("/") for origin in parsed if str(origin).strip()]
            return [origin.strip().rstrip("/") for origin in stripped.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(origin).strip().rstrip("/") for origin in value if str(origin).strip()]
        return ["http://localhost:3000"]

    @field_validator("COOKIE_DOMAIN", mode="before")
    @classmethod
    def empty_str_to_none(cls, value: Any) -> Any:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @model_validator(mode="after")
    def apply_vercel_defaults(self) -> "Settings":
        """Ensure deployed Vercel instances use production origins, HTTPS cookies, and OAuth callback."""
        if not (os.getenv("VERCEL") or os.getenv("VERCEL_ENV")):
            return self

        vercel_frontend = "https://aivontechfrontend.vercel.app"
        vercel_backend = "https://aivontechbackend.vercel.app"

        if not self.FRONTEND_URL or "localhost" in self.FRONTEND_URL or "127.0.0.1" in self.FRONTEND_URL:
            self.FRONTEND_URL = vercel_frontend
        if not self.BACKEND_URL or "localhost" in self.BACKEND_URL or "127.0.0.1" in self.BACKEND_URL:
            self.BACKEND_URL = vercel_backend

        for origin in (self.FRONTEND_URL.rstrip("/"), vercel_frontend, vercel_backend):
            if origin and origin not in self.CORS_ORIGINS:
                self.CORS_ORIGINS.append(origin)

        self.COOKIE_SECURE = True
        if not self.GOOGLE_REDIRECT_URI or "localhost" in self.GOOGLE_REDIRECT_URI or "127.0.0.1" in self.GOOGLE_REDIRECT_URI:
            self.GOOGLE_REDIRECT_URI = f"{self.BACKEND_URL.rstrip('/')}{self.API_V1_PREFIX}/auth/google/callback"
        return self

    @property
    def sqlalchemy_database_url(self) -> str:
        """Return normalized SQLAlchemy URL (with psycopg 3 driver for Postgres)."""
        return normalize_database_url(self.DATABASE_URL)

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def effective_llm_api_key(self) -> str:
        """Return configured OpenAI or Groq API key."""
        return (self.OPENAI_API_KEY or self.GROQ_API_KEY or self.GROKAI_API_KEY).strip()

    @property
    def is_groq_key(self) -> bool:
        """Return True when the configured API key targets Groq's OpenAI-compatible API."""
        key = self.effective_llm_api_key
        return key.startswith("gsk_") or (
            not self.OPENAI_API_KEY.strip() and bool((self.GROQ_API_KEY or self.GROKAI_API_KEY).strip())
        )

    @property
    def effective_llm_base_url(self) -> str | None:
        """Return base URL for non-OpenAI compatible LLM endpoints (e.g. Groq)."""
        if self.LLM_BASE_URL.strip():
            return self.LLM_BASE_URL.strip().rstrip("/")
        if self.is_groq_key:
            return "https://api.groq.com/openai/v1"
        return None


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
