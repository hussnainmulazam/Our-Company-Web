"""FastAPI dependencies for database sessions, authentication, and RBAC."""

from collections.abc import Callable
import uuid

from fastapi import Depends, HTTPException, Request, status
import jwt
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import decode_access_token
from app.db.session import get_session
from app.models.institute import Student
from app.models.user import User


def _extract_access_token(request: Request, *, cookie_name: str | None = None) -> str | None:
    """Read JWT access token from specified HttpOnly cookie or Authorization Bearer header."""
    settings = get_settings()
    token = request.cookies.get(cookie_name or settings.ACCESS_COOKIE_NAME)
    if token:
        return token

    auth_header = request.headers.get("authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip() or None
    return None


def _resolve_user_from_token(
    request: Request,
    session: Session,
    *,
    cookie_name: str | None = None,
) -> User | None:
    token = _extract_access_token(request, cookie_name=cookie_name)
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError):
        return None

    user = session.get(User, user_id)
    if not user or not user.is_active:
        return None
    return user


def get_optional_user(
    request: Request,
    session: Session = Depends(get_session),
) -> User | None:
    """Return authenticated active User from default cookie or Bearer token, else None."""
    return _resolve_user_from_token(request, session)


def get_current_user(
    request: Request,
    session: Session = Depends(get_session),
) -> User:
    """Require an authenticated, active User or raise 401."""
    user = _resolve_user_from_token(request, session)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_verified(current_user: User = Depends(get_current_user)) -> User:
    """Require the authenticated user to have verified their email address."""
    if not current_user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email verification is required to perform this action.",
        )
    return current_user


def require_role(*roles: str) -> Callable[[User], User]:
    """Dependency factory enforcing that current_user holds one of the given roles."""

    def _role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions.",
            )
        return current_user

    return _role_checker


def _has_active_student_profile(session: Session, user_id: uuid.UUID) -> bool:
    """Return True when the user owns an active, non-deleted Student profile."""
    student_id = session.exec(
        select(Student.id).where(
            Student.user_id == user_id,
            Student.deleted_at.is_(None),
            Student.is_active == True,  # noqa: E712
        )
    ).first()
    return student_id is not None


def _is_eligible_student_user(session: Session, user: User | None) -> bool:
    """Allow dedicated student accounts or standard company users who activated a student profile."""
    if not user:
        return False
    if user.role == "student":
        return True
    if user.role == "user":
        return _has_active_student_profile(session, user.id)
    return False


def get_optional_student_user(
    request: Request,
    session: Session = Depends(get_session),
) -> User | None:
    """Return authenticated active student User from student cookie/Bearer."""
    settings = get_settings()
    user = _resolve_user_from_token(
        request,
        session,
        cookie_name=settings.STUDENT_ACCESS_COOKIE_NAME,
    )
    if not _is_eligible_student_user(session, user):
        return None
    return user


def get_current_student_user(
    request: Request,
    session: Session = Depends(get_session),
) -> User:
    """Require an authenticated student user from the isolated student cookie/Bearer."""
    settings = get_settings()
    user = _resolve_user_from_token(
        request,
        session,
        cookie_name=settings.STUDENT_ACCESS_COOKIE_NAME,
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Student authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not _is_eligible_student_user(session, user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student access only.",
        )
    return user


def get_current_student(
    current_user: User = Depends(get_current_student_user),
    session: Session = Depends(get_session),
) -> Student:
    """Load the active Student profile strictly owned by current_user.id."""
    student = session.exec(
        select(Student).where(
            Student.user_id == current_user.id,
            Student.deleted_at.is_(None),
            Student.is_active == True,  # noqa: E712
        )
    ).first()
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active student profile not found.",
        )
    return student
