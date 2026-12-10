"""Authentication router: email/password, rotating refresh cookies, OAuth, and verification."""

import logging
from urllib.parse import quote, urlparse

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.deps import get_current_user, get_optional_user
from app.core.rate_limit import limiter, login_tracker
from app.core.security import hash_password
from app.db.session import get_session
from app.models.user import User, utcnow
from app.schemas.auth import (
    AuthResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    SessionStatusResponse,
    SignupRequest,
    UserPublic,
    VerifyEmailRequest,
)
from app.schemas.common import MessageResponse
from app.services.auth_service import (
    authenticate_admin_user,
    authenticate_user,
    change_user_password,
    clear_auth_cookies,
    consume_verification_token,
    create_session_tokens,
    create_verification_token,
    revoke_refresh_token,
    rotate_refresh_token,
    set_auth_cookies,
    signup_user,
    upsert_oauth_user,
)
from app.services.email import send_password_reset_email, send_verification_email
from app.services.oauth import (
    OAUTH_PROVIDER_REGISTRY,
    extract_oauth_profile,
    get_oauth_client,
    get_provider_redirect_uri,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])


def _client_meta(request: Request) -> tuple[str | None, str | None]:
    user_agent = request.headers.get("user-agent")
    forwarded = request.headers.get("x-forwarded-for")
    ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else None)
    return user_agent, ip


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def signup(
    request: Request,
    payload: SignupRequest,
    response: Response,
    session: Session = Depends(get_session),
) -> AuthResponse:
    """Register a new user with Argon2 password hashing and dispatch verification email."""
    user = signup_user(
        session,
        email=payload.email,
        name=payload.name,
        password=payload.password,
    )
    raw_verify_token = create_verification_token(session, user=user, purpose="email_verify")
    try:
        await send_verification_email(to_email=user.email, name=user.name, token=raw_verify_token)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed to dispatch verification email on signup: %s", exc)

    user_agent, ip = _client_meta(request)
    access_token, refresh_token, _ = create_session_tokens(
        session, user=user, user_agent=user_agent, ip_address=ip
    )
    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
    return AuthResponse(user=UserPublic.model_validate(user), message="Account created. Please verify your email.")


@router.post("/login", response_model=AuthResponse)
def login(
    request: Request,
    payload: LoginRequest,
    response: Response,
    session: Session = Depends(get_session),
) -> AuthResponse:
    """Authenticate via email and password with brute-force protection."""
    user_agent, ip = _client_meta(request)
    login_tracker.ensure_not_locked(ip, payload.email)
    try:
        user = authenticate_user(session, email=payload.email, password=payload.password)
    except HTTPException:
        login_tracker.record_failure(ip, payload.email)
        raise
    login_tracker.clear(ip, payload.email)

    access_token, refresh_token, _ = create_session_tokens(
        session, user=user, user_agent=user_agent, ip_address=ip
    )
    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
    return AuthResponse(user=UserPublic.model_validate(user), message="Signed in successfully.")


@router.post("/admin/login", response_model=AuthResponse)
def admin_login(
    request: Request,
    payload: LoginRequest,
    response: Response,
    session: Session = Depends(get_session),
) -> AuthResponse:
    """Authenticate strictly as an admin with 5-attempt/15-min brute-force protection."""
    user_agent, ip = _client_meta(request)
    login_tracker.ensure_not_locked(ip, payload.email)
    try:
        user = authenticate_admin_user(session, email=payload.email, password=payload.password)
    except HTTPException:
        login_tracker.record_failure(ip, payload.email)
        raise
    login_tracker.clear(ip, payload.email)

    access_token, refresh_token, _ = create_session_tokens(
        session, user=user, user_agent=user_agent, ip_address=ip
    )
    set_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
    return AuthResponse(user=UserPublic.model_validate(user), message="Signed in successfully.")


@router.post("/change-password", response_model=AuthResponse)
@limiter.limit("10/minute")
def change_password(
    request: Request,
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> AuthResponse:
    """Change the authenticated user's password and clear first-login forced-change flag."""
    updated = change_user_password(
        session,
        user=current_user,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return AuthResponse(
        user=UserPublic.model_validate(updated),
        message="Password updated successfully.",
    )


@router.post("/refresh", response_model=AuthResponse)
@limiter.limit("20/minute")
def refresh_session(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> AuthResponse:
    """Rotate refresh token cookie and issue a fresh short-lived access token cookie."""
    settings = get_settings()
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if not raw_refresh:
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session.",
        )

    user_agent, ip = _client_meta(request)
    try:
        user, new_access, new_refresh = rotate_refresh_token(
            session,
            raw_refresh_token=raw_refresh,
            user_agent=user_agent,
            ip_address=ip,
        )
    except HTTPException:
        clear_auth_cookies(response)
        raise

    set_auth_cookies(response, access_token=new_access, refresh_token=new_refresh)
    return AuthResponse(user=UserPublic.model_validate(user), message="Session refreshed.")


@router.post("/logout", response_model=MessageResponse)
@limiter.limit("30/minute")
def logout(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> MessageResponse:
    """Revoke current refresh token and clear authentication cookies."""
    settings = get_settings()
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    revoke_refresh_token(session, raw_refresh_token=raw_refresh)
    clear_auth_cookies(response)
    return MessageResponse(message="Signed out successfully.")


@router.get("/session", response_model=SessionStatusResponse)
def read_auth_session(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> SessionStatusResponse:
    """Non-throwing session probe returning 200 for UI state without 401 console noise."""
    user = get_optional_user(request, session)
    if user is not None:
        return SessionStatusResponse(authenticated=True, user=UserPublic.model_validate(user))

    settings = get_settings()
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if raw_refresh:
        user_agent, ip = _client_meta(request)
        try:
            user, new_access, new_refresh = rotate_refresh_token(
                session,
                raw_refresh_token=raw_refresh,
                user_agent=user_agent,
                ip_address=ip,
            )
            set_auth_cookies(response, access_token=new_access, refresh_token=new_refresh)
            return SessionStatusResponse(authenticated=True, user=UserPublic.model_validate(user))
        except HTTPException:
            clear_auth_cookies(response)

    return SessionStatusResponse(authenticated=False, user=None)


@router.get("/me", response_model=UserPublic)
def read_auth_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated user."""
    return UserPublic.model_validate(current_user)


@router.post("/verify-email", response_model=MessageResponse)
@limiter.limit("10/minute")
def verify_email(
    request: Request,
    payload: VerifyEmailRequest,
    session: Session = Depends(get_session),
) -> MessageResponse:
    """Consume an email verification token and mark the user verified."""
    user = consume_verification_token(session, raw_token=payload.token, purpose="email_verify")
    if not user.is_verified:
        user.is_verified = True
        user.updated_at = utcnow()
        session.add(user)
        session.commit()
    return MessageResponse(message="Email verified successfully.")


@router.post("/resend-verification", response_model=MessageResponse)
@limiter.limit("3/minute")
async def resend_verification(
    request: Request,
    payload: ResendVerificationRequest,
    session: Session = Depends(get_session),
) -> MessageResponse:
    """Send a fresh email verification link without revealing account existence."""
    user = session.exec(select(User).where(User.email == payload.email)).first()
    if user and user.is_active and not user.is_verified:
        raw_token = create_verification_token(session, user=user, purpose="email_verify")
        try:
            await send_verification_email(to_email=user.email, name=user.name, token=raw_token)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to resend verification email: %s", exc)
    return MessageResponse(message="If your account requires verification, a link has been sent.")


@router.post("/forgot-password", response_model=MessageResponse)
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    session: Session = Depends(get_session),
) -> MessageResponse:
    """Initiate a 1-hour password reset token flow without user enumeration."""
    user = session.exec(select(User).where(User.email == payload.email)).first()
    if user and user.is_active:
        raw_token = create_verification_token(session, user=user, purpose="password_reset")
        try:
            await send_password_reset_email(to_email=user.email, name=user.name, token=raw_token)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to dispatch password reset email: %s", exc)
    return MessageResponse(message="If an account with that email exists, a password reset link has been sent.")


@router.post("/reset-password", response_model=MessageResponse)
@limiter.limit("5/minute")
def reset_password(
    request: Request,
    payload: ResetPasswordRequest,
    response: Response,
    session: Session = Depends(get_session),
) -> MessageResponse:
    """Validate password reset token, update Argon2 hash, and clear active cookies."""
    user = consume_verification_token(session, raw_token=payload.token, purpose="password_reset")
    user.hashed_password = hash_password(payload.new_password)
    user.updated_at = utcnow()
    session.add(user)
    session.commit()
    clear_auth_cookies(response)
    return MessageResponse(message="Password has been reset successfully. Please sign in.")


def _safe_institute_next(next_path: str | None) -> str | None:
    """Allow only internal /institute* post-OAuth redirects (blocks open redirects)."""
    if not next_path:
        return None
    candidate = next_path.strip()
    if (
        not candidate.startswith("/institute")
        or candidate.startswith("//")
        or "\\" in candidate
        or "\r" in candidate
        or "\n" in candidate
    ):
        return None
    parsed = urlparse(candidate)
    if parsed.scheme or parsed.netloc:
        return None
    if not (parsed.path == "/institute" or parsed.path.startswith("/institute/")):
        return None
    return candidate


@router.get("/{provider}/login")
@limiter.limit("20/minute")
async def oauth_login(
    provider: str,
    request: Request,
    next: str | None = Query(default=None, max_length=256),
):
    """Redirect user to configured OAuth 2.0 / OIDC provider with state + PKCE."""
    if provider not in OAUTH_PROVIDER_REGISTRY:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unsupported OAuth provider.")

    client = get_oauth_client(provider)
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{provider.capitalize()} OAuth is not configured on this server.",
        )

    safe_next = _safe_institute_next(next)
    if "session" in request.scope:
        if safe_next:
            request.session["oauth_next"] = safe_next
        else:
            request.session.pop("oauth_next", None)

    redirect_uri = get_provider_redirect_uri(provider)
    return await client.authorize_redirect(request, redirect_uri)


async def handle_oauth_callback(
    provider: str,
    request: Request,
    session: Session,
):
    """Shared OAuth callback handler for /{provider}/callback and root redirect_uri."""
    settings = get_settings()
    if provider not in OAUTH_PROVIDER_REGISTRY:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unsupported OAuth provider.")

    client = get_oauth_client(provider)
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{provider.capitalize()} OAuth is not configured on this server.",
        )

    oauth_next = (
        _safe_institute_next(request.session.pop("oauth_next", None))
        if "session" in request.scope
        else None
    )

    frontend_base = settings.FRONTEND_URL.rstrip("/")
    try:
        token = await client.authorize_access_token(request)
        userinfo = token.get("userinfo")
        if not userinfo:
            spec = OAUTH_PROVIDER_REGISTRY[provider]
            if spec.userinfo_endpoint:
                resp = await client.get(spec.userinfo_endpoint, token=token)
                userinfo = resp.json()
            else:
                userinfo = await client.userinfo(token=token)

        profile = extract_oauth_profile(provider, token, userinfo)
        user = upsert_oauth_user(session, profile=profile)
    except HTTPException as exc:
        return RedirectResponse(
            url=f"{frontend_base}/login?error={quote(str(exc.detail))}",
            status_code=status.HTTP_302_FOUND,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("OAuth callback failed for provider=%s: %s", provider, exc)
        return RedirectResponse(
            url=f"{frontend_base}/login?error=oauth_authentication_failed",
            status_code=status.HTTP_302_FOUND,
        )

    callback_uri = get_provider_redirect_uri(provider)
    frontend_host = (urlparse(frontend_base).hostname or "").lower()
    callback_host = (urlparse(callback_uri).hostname or "").lower()

    if frontend_host and callback_host and frontend_host != callback_host:
        handoff_code = create_verification_token(
            session,
            user=user,
            purpose="oauth_handoff",
            expires_minutes=2,
        )
        next_suffix = f"&next={quote(oauth_next, safe='')}" if oauth_next else ""
        return RedirectResponse(
            url=f"{frontend_base}{settings.API_V1_PREFIX}/auth/oauth/exchange?code={quote(handoff_code)}{next_suffix}",
            status_code=status.HTTP_302_FOUND,
        )

    user_agent, ip = _client_meta(request)
    access_token, refresh_token, _ = create_session_tokens(
        session, user=user, user_agent=user_agent, ip_address=ip
    )
    default_path = "/admin?workspace=choose" if user.role == "admin" else "/dashboard"
    target_path = oauth_next or default_path
    redirect_response = RedirectResponse(
        url=f"{frontend_base}{target_path}", status_code=status.HTTP_302_FOUND
    )
    set_auth_cookies(redirect_response, access_token=access_token, refresh_token=refresh_token)
    return redirect_response


@router.get("/oauth/exchange")
@limiter.limit("20/minute")
def exchange_oauth_handoff(
    request: Request,
    code: str = Query(min_length=16, max_length=256),
    next: str | None = Query(default=None, max_length=256),
    session: Session = Depends(get_session),
):
    """Exchange a single-use OAuth handoff token on the frontend domain to set first-party cookies."""
    settings = get_settings()
    frontend_base = settings.FRONTEND_URL.rstrip("/")
    try:
        user = consume_verification_token(session, raw_token=code, purpose="oauth_handoff")
    except HTTPException:
        return RedirectResponse(
            url=f"{frontend_base}/login?error=oauth_authentication_failed",
            status_code=status.HTTP_302_FOUND,
        )

    user_agent, ip = _client_meta(request)
    access_token, refresh_token, _ = create_session_tokens(
        session, user=user, user_agent=user_agent, ip_address=ip
    )
    default_path = "/admin?workspace=choose" if user.role == "admin" else "/dashboard"
    target_path = _safe_institute_next(next) or default_path
    redirect_response = RedirectResponse(
        url=f"{frontend_base}{target_path}", status_code=status.HTTP_302_FOUND
    )
    set_auth_cookies(redirect_response, access_token=access_token, refresh_token=refresh_token)
    return redirect_response


@router.get("/{provider}/callback")
@limiter.limit("20/minute")
async def oauth_callback(
    provider: str,
    request: Request,
    session: Session = Depends(get_session),
):
    """Handle OAuth callback, verify token/PKCE, upsert & link user, set cookies, and redirect."""
    return await handle_oauth_callback(provider, request, session)
