"""Authentication, token rotation, verification, and OAuth account linking logic."""

from datetime import datetime, timedelta, timezone
import logging
import secrets
import uuid

from fastapi import HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    password_needs_rehash,
    verify_password,
)
from app.models.institute import AuditLog, Student
from app.models.user import OAuthAccount, RefreshToken, User, VerificationToken, ensure_utc, utcnow
from app.services.oauth import OAuthUserProfile

logger = logging.getLogger(__name__)


def set_auth_cookies(
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
    access_cookie_name: str | None = None,
    refresh_cookie_name: str | None = None,
) -> None:
    """Set HttpOnly, Secure access and refresh cookies using specified or default names."""
    settings = get_settings()
    cookie_kwargs = {
        "httponly": True,
        "secure": settings.COOKIE_SECURE,
        "samesite": settings.COOKIE_SAMESITE,
        "path": "/",
    }
    if settings.COOKIE_DOMAIN:
        cookie_kwargs["domain"] = settings.COOKIE_DOMAIN

    response.set_cookie(
        key=access_cookie_name or settings.ACCESS_COOKIE_NAME,
        value=access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        **cookie_kwargs,
    )
    response.set_cookie(
        key=refresh_cookie_name or settings.REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        **cookie_kwargs,
    )


def set_student_auth_cookies(response: Response, *, access_token: str, refresh_token: str) -> None:
    """Set isolated student cookies without touching company/admin session cookies."""
    settings = get_settings()
    set_auth_cookies(
        response,
        access_token=access_token,
        refresh_token=refresh_token,
        access_cookie_name=settings.STUDENT_ACCESS_COOKIE_NAME,
        refresh_cookie_name=settings.STUDENT_REFRESH_COOKIE_NAME,
    )


def clear_auth_cookies(
    response: Response,
    *,
    access_cookie_name: str | None = None,
    refresh_cookie_name: str | None = None,
) -> None:
    """Expire access and refresh cookies on logout or invalid session."""
    settings = get_settings()
    delete_kwargs = {"path": "/", "samesite": settings.COOKIE_SAMESITE}
    if settings.COOKIE_DOMAIN:
        delete_kwargs["domain"] = settings.COOKIE_DOMAIN

    response.delete_cookie(key=access_cookie_name or settings.ACCESS_COOKIE_NAME, **delete_kwargs)
    response.delete_cookie(key=refresh_cookie_name or settings.REFRESH_COOKIE_NAME, **delete_kwargs)


def clear_student_auth_cookies(response: Response) -> None:
    """Clear only student cookies, keeping any admin/company session intact."""
    settings = get_settings()
    clear_auth_cookies(
        response,
        access_cookie_name=settings.STUDENT_ACCESS_COOKIE_NAME,
        refresh_cookie_name=settings.STUDENT_REFRESH_COOKIE_NAME,
    )


def create_session_tokens(
    session: Session,
    *,
    user: User,
    family_id: uuid.UUID | None = None,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> tuple[str, str, RefreshToken]:
    """Issue a new JWT access token and persist a hashed rotating refresh token."""
    settings = get_settings()
    access_token = create_access_token(user_id=user.id, role=user.role)
    raw_refresh = generate_opaque_token(48)

    rt = RefreshToken(
        user_id=user.id,
        family_id=family_id or uuid.uuid4(),
        token_hash=hash_token(raw_refresh),
        expires_at=utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        user_agent=user_agent[:512] if user_agent else None,
        ip_address=ip_address[:64] if ip_address else None,
    )
    session.add(rt)
    session.commit()
    session.refresh(rt)
    return access_token, raw_refresh, rt


def signup_user(session: Session, *, email: str, name: str, password: str) -> User:
    """Create a new password-authenticated User. Uses generic error if email exists."""
    normalized_email = email.strip().lower()
    existing = session.exec(select(User).where(User.email == normalized_email)).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration could not be completed. Please verify your details or sign in.",
        )

    user = User(
        email=normalized_email,
        name=name.strip(),
        hashed_password=hash_password(password),
        is_active=True,
        is_verified=False,
        role="user",
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration could not be completed. Please verify your details or sign in.",
        ) from exc
    session.refresh(user)
    return user


def authenticate_user(session: Session, *, email: str, password: str) -> User:
    """Verify credentials with Argon2 and return active User or raise generic 401."""
    normalized_email = email.strip().lower()
    user = session.exec(select(User).where(User.email == normalized_email)).first()

    invalid_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password.",
    )
    if not user or not user.hashed_password or not user.is_active:
        raise invalid_exc

    if not verify_password(password, user.hashed_password):
        raise invalid_exc

    if password_needs_rehash(user.hashed_password):
        user.hashed_password = hash_password(password)
        user.updated_at = utcnow()
        session.add(user)
        session.commit()
        session.refresh(user)

    return user


def authenticate_admin_user(session: Session, *, email: str, password: str) -> User:
    """Verify credentials and require role == 'admin' without revealing role/email status."""
    user = authenticate_user(session, email=email, password=password)
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    return user


def _generate_unique_student_code(session: Session) -> str:
    """Generate a unique public student enrollment identifier like AIV-STU-8F2K1A."""
    for _ in range(10):
        candidate = f"AIV-STU-{secrets.token_hex(3).upper()}"
        exists = session.exec(
            select(Student.id).where(Student.enrollment_code == candidate)
        ).first()
        if not exists:
            return candidate
    return f"AIV-STU-{uuid.uuid4().hex[:8].upper()}"


def signup_student(
    session: Session,
    *,
    email: str,
    name: str,
    password: str,
    phone: str | None = None,
    city: str | None = None,
    education: str | None = None,
    ip_address: str | None = None,
) -> tuple[User, Student]:
    """Register a student user (strictly role='student') and linked Student profile atomically."""
    normalized_email = email.strip().lower()
    existing = session.exec(select(User).where(User.email == normalized_email)).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration could not be completed. Please verify your details or sign in.",
        )

    user = User(
        email=normalized_email,
        name=name.strip(),
        hashed_password=hash_password(password),
        is_active=True,
        is_verified=True,
        role="student",
    )
    session.add(user)
    try:
        session.flush()
        student = Student(
            user_id=user.id,
            enrollment_code=_generate_unique_student_code(session),
            phone=phone,
            city=city,
            education=education,
            is_active=True,
        )
        session.add(student)
        session.flush()
        session.add(
            AuditLog(
                actor_id=user.id,
                actor_email=user.email,
                actor_role=user.role,
                action="student.signup",
                entity_type="student",
                entity_id=str(student.id),
                details={"enrollment_code": student.enrollment_code},
                ip_address=ip_address,
            )
        )
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration could not be completed. Please verify your details or sign in.",
        ) from exc

    session.refresh(user)
    session.refresh(student)
    return user, student


def authenticate_student_user(session: Session, *, email: str, password: str) -> tuple[User, Student]:
    """Verify credentials and require an eligible student or linked company user with active Student profile."""
    user = authenticate_user(session, email=email, password=password)
    if user.role not in ("student", "user"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    student = session.exec(
        select(Student).where(
            Student.user_id == user.id,
            Student.deleted_at.is_(None),
            Student.is_active == True,  # noqa: E712
        )
    ).first()
    if student is None:
        if user.role == "user":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No active student profile found for this AivonTech account yet. Please activate your student profile using your AivonTech session.",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student account is inactive or unavailable. Please contact Admissions.",
        )
    return user, student


def activate_existing_company_user_as_student(
    session: Session,
    *,
    user: User,
    phone: str | None = None,
    city: str | None = None,
    education: str | None = None,
) -> tuple[Student, bool]:
    """Attach or resume an active Student profile for an authenticated company user without altering User.role."""
    if user.role not in ("user", "student"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrators cannot activate a student portal profile.",
        )

    existing = session.exec(select(Student).where(Student.user_id == user.id)).first()
    if existing is not None:
        if existing.deleted_at is not None or not existing.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Student account is inactive or unavailable. Please contact Admissions.",
            )
        updated = False
        if phone and not existing.phone:
            existing.phone = phone
            updated = True
        if city and not existing.city:
            existing.city = city
            updated = True
        if education and not existing.education:
            existing.education = education
            updated = True
        if updated:
            existing.updated_at = utcnow()
            session.add(existing)
            session.flush()
            session.refresh(existing)
        return existing, False

    student = Student(
        user_id=user.id,
        enrollment_code=_generate_unique_student_code(session),
        phone=phone,
        city=city,
        education=education,
        is_active=True,
        is_sample=False,
    )
    session.add(student)
    session.flush()
    session.refresh(student)
    return student, True


def change_user_password(
    session: Session,
    *,
    user: User,
    current_password: str,
    new_password: str,
) -> User:
    """Update password after verifying current password and clear must_change_password."""
    if not user.hashed_password or not verify_password(current_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    if verify_password(new_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )
    user.hashed_password = hash_password(new_password)
    user.must_change_password = False
    user.updated_at = utcnow()
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def rotate_refresh_token(
    session: Session,
    *,
    raw_refresh_token: str,
    user_agent: str | None = None,
    ip_address: str | None = None,
    allowed_roles: tuple[str, ...] | None = None,
) -> tuple[User, str, str]:
    """Validate and rotate a refresh token, revoking the token family on reuse."""
    token_digest = hash_token(raw_refresh_token)
    rt = session.exec(
        select(RefreshToken).where(RefreshToken.token_hash == token_digest)
    ).first()

    invalid_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired session.",
    )
    if not rt:
        raise invalid_exc

    now = datetime.now(timezone.utc)
    if rt.revoked:
        # Refresh token reuse detected -> revoke entire token family immediately
        logger.warning(
            "Refresh token reuse detected; revoking token family",
            extra={"extra_data": {"user_id": str(rt.user_id), "family_id": str(rt.family_id)}},
        )
        family_tokens = session.exec(
            select(RefreshToken).where(
                RefreshToken.family_id == rt.family_id,
                RefreshToken.revoked == False,  # noqa: E712
            )
        ).all()
        for sibling in family_tokens:
            sibling.revoked = True
            sibling.revoked_at = now
            session.add(sibling)
        session.commit()
        raise invalid_exc

    if ensure_utc(rt.expires_at) <= now:
        rt.revoked = True
        rt.revoked_at = now
        session.add(rt)
        session.commit()
        raise invalid_exc

    user = session.get(User, rt.user_id)
    if not user or not user.is_active:
        raise invalid_exc
    if allowed_roles is not None and user.role not in allowed_roles:
        raise invalid_exc

    # Issue replacement refresh token in the same family
    new_access, new_refresh, new_rt = create_session_tokens(
        session,
        user=user,
        family_id=rt.family_id,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    rt.revoked = True
    rt.revoked_at = now
    rt.replaced_by_id = new_rt.id
    session.add(rt)
    session.commit()

    return user, new_access, new_refresh


def revoke_refresh_token(session: Session, *, raw_refresh_token: str | None) -> None:
    """Revoke a refresh token on logout if present."""
    if not raw_refresh_token:
        return
    token_digest = hash_token(raw_refresh_token)
    rt = session.exec(
        select(RefreshToken).where(RefreshToken.token_hash == token_digest)
    ).first()
    if rt and not rt.revoked:
        rt.revoked = True
        rt.revoked_at = utcnow()
        session.add(rt)
        session.commit()


def create_verification_token(
    session: Session,
    *,
    user: User,
    purpose: str,
    expires_minutes: int | None = None,
) -> str:
    """Create a single-use hashed verification/reset/handoff token and return raw token."""
    settings = get_settings()
    raw_token = generate_opaque_token(32)
    now = utcnow()
    ttl_minutes = expires_minutes if expires_minutes is not None else settings.VERIFICATION_TOKEN_EXPIRE_MINUTES

    # Invalidate prior unused tokens of the same purpose for this user
    existing_tokens = session.exec(
        select(VerificationToken).where(
            VerificationToken.user_id == user.id,
            VerificationToken.purpose == purpose,
            VerificationToken.used_at == None,  # noqa: E711
        )
    ).all()
    for old_tok in existing_tokens:
        old_tok.used_at = now
        session.add(old_tok)

    vt = VerificationToken(
        user_id=user.id,
        purpose=purpose,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(minutes=ttl_minutes),
    )
    session.add(vt)
    session.commit()
    return raw_token


def consume_verification_token(session: Session, *, raw_token: str, purpose: str) -> User:
    """Validate and mark a single-use verification/reset token consumed, returning its User."""
    token_digest = hash_token(raw_token)
    vt = session.exec(
        select(VerificationToken).where(
            VerificationToken.token_hash == token_digest,
            VerificationToken.purpose == purpose,
        )
    ).first()

    invalid_exc = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Verification or reset token is invalid or has expired.",
    )
    if not vt or vt.used_at is not None:
        raise invalid_exc

    now = utcnow()
    if ensure_utc(vt.expires_at) <= now:
        raise invalid_exc

    user = session.get(User, vt.user_id)
    if not user or not user.is_active:
        raise invalid_exc

    vt.used_at = now
    session.add(vt)
    session.commit()
    return user


def upsert_oauth_user(session: Session, *, profile: OAuthUserProfile) -> User:
    """Find or create a User from a verified OAuth profile and link OAuthAccount."""
    if not profile.email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OAuth provider email address must be verified.",
        )

    oauth_account = session.exec(
        select(OAuthAccount).where(
            OAuthAccount.provider == profile.provider,
            OAuthAccount.provider_user_id == profile.provider_user_id,
        )
    ).first()

    if oauth_account is not None:
        user = session.get(User, oauth_account.user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is disabled.",
            )
        changed = False
        if profile.avatar_url and not user.avatar_url:
            user.avatar_url = profile.avatar_url
            changed = True
        if not user.is_verified:
            user.is_verified = True
            changed = True
        if changed:
            user.updated_at = utcnow()
            session.add(user)
            session.commit()
            session.refresh(user)
        return user

    # Link to existing user if the verified email matches
    user = session.exec(select(User).where(User.email == profile.email)).first()
    if user is not None:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is disabled.",
            )
        user.is_verified = True
        if profile.avatar_url and not user.avatar_url:
            user.avatar_url = profile.avatar_url
        user.updated_at = utcnow()
        session.add(user)
    else:
        user = User(
            email=profile.email,
            name=profile.name,
            avatar_url=profile.avatar_url,
            hashed_password=None,
            is_active=True,
            is_verified=True,
            role="user",
        )
        session.add(user)
        session.flush()

    link = OAuthAccount(
        provider=profile.provider,
        provider_user_id=profile.provider_user_id,
        user_id=user.id,
    )
    session.add(link)
    session.commit()
    session.refresh(user)
    return user
