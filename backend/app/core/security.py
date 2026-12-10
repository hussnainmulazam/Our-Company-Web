"""Cryptographic helpers: Argon2 password hashing, password policy, JWT, and opaque tokens."""

from datetime import datetime, timedelta, timezone
import hashlib
import re
import secrets
from typing import Any
import uuid

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
import jwt

from app.core.config import get_settings

_password_hasher = PasswordHasher()

_PASSWORD_SPECIAL_RE = re.compile(r"[^A-Za-z0-9]")
_COMMON_PASSWORDS = frozenset(
    {
        "password",
        "password1",
        "password1!",
        "password123",
        "password123!",
        "p@ssword1",
        "p@ssw0rd",
        "admin123",
        "admin@123",
        "admin123!",
        "qwerty123",
        "qwerty123!",
        "welcome1!",
        "welcome123",
        "welcome@123",
        "abc12345!",
        "12345678",
        "123456789",
        "letmein1!",
        "changeme1!",
        "iloveyou1!",
    }
)


def validate_password_strength(password: str) -> str:
    """Enforce server-side password policy and reject common weak passwords."""
    if password.strip().lower() in _COMMON_PASSWORDS:
        raise ValueError("Password is too common. Please choose a stronger passphrase.")
    errors: list[str] = []
    if len(password) < 8:
        errors.append("at least 8 characters")
    if len(password) > 128:
        errors.append("at most 128 characters")
    if not any(ch.isupper() for ch in password):
        errors.append("at least one uppercase letter")
    if not any(ch.islower() for ch in password):
        errors.append("at least one lowercase letter")
    if not any(ch.isdigit() for ch in password):
        errors.append("at least one digit")
    if not _PASSWORD_SPECIAL_RE.search(password):
        errors.append("at least one special character")

    if errors:
        raise ValueError("Password must contain " + ", ".join(errors) + ".")
    return password


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against an Argon2 hash."""
    try:
        return _password_hasher.verify(hashed_password, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def password_needs_rehash(hashed_password: str) -> bool:
    """Check whether an Argon2 hash should be upgraded to current parameters."""
    return _password_hasher.check_needs_rehash(hashed_password)


def generate_opaque_token(num_bytes: int = 48) -> str:
    """Generate a URL-safe cryptographically random token."""
    return secrets.token_urlsafe(num_bytes)


def hash_token(token: str) -> str:
    """Compute a deterministic SHA-256 hex digest for storing tokens safely in the DB."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_access_token(
    user_id: uuid.UUID,
    role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Create a short-lived signed JWT access token."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role,
        "type": "access",
        "jti": str(uuid.uuid4()),
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token. Raises jwt.PyJWTError on failure."""
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["sub", "exp", "iat", "type"]},
    )
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("Invalid token type")
    return payload
