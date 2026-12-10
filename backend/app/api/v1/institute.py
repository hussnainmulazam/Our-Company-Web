"""AivonTech Institute router: public catalog, isolated student auth/portal, and admin CRUD."""

from datetime import date
from urllib.parse import urlparse
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile, status
from sqlmodel import Session, select

from app.api.v1.auth import _client_meta
from app.core.config import get_settings
from app.core.deps import (
    get_current_student,
    get_current_student_user,
    get_current_user,
    get_optional_student_user,
    require_role,
)
from app.core.rate_limit import limiter, login_tracker
from app.db.session import get_session
from app.models.institute import Student
from app.models.user import User
from app.schemas.auth import UserPublic
from app.schemas.common import ApiResponse
from app.schemas.institute import (
    AdminEnrollmentUpdate,
    AdminStudentListData,
    AdminStudentUpdate,
    AnnouncementCreate,
    AnnouncementListData,
    AnnouncementResponse,
    AnnouncementUpdate,
    AttendanceBulkMarkRequest,
    AttendanceListData,
    AttendanceRecordResponse,
    AttendanceSheetData,
    BatchCreate,
    BatchListData,
    BatchResponse,
    BatchUpdate,
    CategorySummary,
    CertificateIssueRequest,
    CertificateListData,
    CertificateResponse,
    CertificateRevokeRequest,
    CourseCreate,
    CourseListData,
    CourseResponse,
    CourseUpdate,
    EnrollmentApplyRequest,
    EnrollmentListData,
    EnrollmentResponse,
    FeeCreate,
    FeeListData,
    FeePaymentRecordRequest,
    FeeResponse,
    FeeUpdate,
    InstituteInquiryCreate,
    InstituteInquiryListData,
    InstituteInquiryResponse,
    InstituteInquiryUpdate,
    InstituteOverviewData,
    InstructorCreate,
    InstructorListData,
    InstructorResponse,
    InstructorUpdate,
    PublicCertificateVerifyData,
    ResultCreate,
    ResultListData,
    ResultResponse,
    ResultUpdate,
    StudentActivateRequest,
    StudentAttendanceSummary,
    StudentAuthData,
    StudentFeesSummaryData,
    StudentLoginRequest,
    StudentProfileResponse,
    StudentProfileUpdate,
    StudentSessionData,
    StudentSignupRequest,
    ThumbnailUploadData,
)
from app.services.auth_service import (
    activate_existing_company_user_as_student,
    authenticate_student_user,
    clear_student_auth_cookies,
    create_session_tokens,
    revoke_refresh_token,
    rotate_refresh_token,
    set_student_auth_cookies,
    signup_student,
)
from app.services.institute_service import (
    apply_for_course_enrollment,
    create_announcement,
    create_batch,
    create_course,
    create_fee,
    create_instructor,
    create_result,
    download_student_certificate_pdf,
    export_students_csv,
    get_admin_batch_detail,
    get_admin_course_detail,
    get_admin_attendance_sheet,
    get_admin_institute_overview,
    get_instructor_or_404,
    get_public_course_by_slug_or_404,
    get_student_attendance_summary,
    get_student_enrollment_or_404,
    issue_certificate,
    list_admin_announcements,
    list_admin_attendance,
    list_admin_certificates,
    list_admin_enrollments,
    list_admin_fees,
    list_admin_inquiries,
    list_admin_results,
    list_admin_students,
    list_batches,
    list_courses,
    list_instructors,
    list_public_categories,
    list_student_announcements,
    list_student_certificates,
    list_student_enrollments,
    list_student_fees,
    list_student_results,
    mark_batch_attendance_bulk,
    record_audit_log,
    record_fee_payment,
    serialize_instructor,
    serialize_student_profile,
    soft_delete_announcement,
    soft_delete_batch,
    soft_delete_certificate,
    soft_delete_course,
    soft_delete_fee,
    soft_delete_admin_inquiry,
    soft_delete_instructor,
    soft_delete_result,
    submit_public_inquiry,
    toggle_course_status,
    toggle_instructor_active,
    update_admin_enrollment,
    update_admin_inquiry,
    update_admin_student,
    update_announcement,
    update_batch,
    update_certificate_revocation,
    update_course,
    update_fee,
    update_instructor,
    update_own_student_profile,
    update_result,
    verify_public_certificate,
)
from app.services.storage import load_thumbnail_bytes, save_thumbnail_upload

router = APIRouter(prefix="/institute", tags=["institute"])
auth_router = APIRouter(prefix="/auth", tags=["institute-auth"])
student_router = APIRouter(prefix="/student", tags=["institute-student"])
admin_router = APIRouter(prefix="/admin", tags=["institute-admin"])


def _verify_csrf_origin(request: Request) -> None:
    """Block cross-origin browser form/fetch mutations when an untrusted Origin/Referer is sent."""
    settings = get_settings()
    allowed_origins = {
        *(origin.rstrip("/").lower() for origin in settings.CORS_ORIGINS),
        settings.FRONTEND_URL.rstrip("/").lower(),
        settings.BACKEND_URL.rstrip("/").lower(),
    }
    origin = request.headers.get("origin")
    if origin:
        if origin.rstrip("/").lower() not in allowed_origins:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin request rejected.",
            )
        return

    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer)
        if parsed.scheme and parsed.netloc:
            ref_origin = f"{parsed.scheme}://{parsed.netloc}".lower()
            if ref_origin not in allowed_origins:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Cross-origin request rejected.",
                )


# ---------------------------------------------------------------------------
# Isolated Student Auth Endpoints (separate cookies: never overwrite admin)
# ---------------------------------------------------------------------------


@auth_router.post(
    "/signup",
    response_model=ApiResponse[StudentAuthData],
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("5/minute")
def student_signup(
    request: Request,
    payload: StudentSignupRequest,
    response: Response,
    session: Session = Depends(get_session),
) -> ApiResponse[StudentAuthData]:
    """Public student registration. Strictly assigns role='student' and isolated cookies."""
    _verify_csrf_origin(request)
    if payload.website_hp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid form submission.",
        )

    user_agent, ip = _client_meta(request)
    user, student = signup_student(
        session,
        email=payload.email,
        name=payload.name,
        password=payload.password,
        phone=payload.phone,
        city=payload.city,
        education=payload.education,
        ip_address=ip,
    )
    access_token, refresh_token, _ = create_session_tokens(
        session,
        user=user,
        user_agent=user_agent,
        ip_address=ip,
    )
    set_student_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
    profile = serialize_student_profile(session, user=user, student=student)
    return ApiResponse(
        success=True,
        message="Student account created. Welcome to AivonTech Institute!",
        data=StudentAuthData(user=UserPublic.model_validate(user), student=profile),
    )


@auth_router.post("/login", response_model=ApiResponse[StudentAuthData])
def student_login(
    request: Request,
    payload: StudentLoginRequest,
    response: Response,
    session: Session = Depends(get_session),
) -> ApiResponse[StudentAuthData]:
    """Authenticate an Institute student into isolated student-only cookies."""
    _verify_csrf_origin(request)
    user_agent, ip = _client_meta(request)
    login_tracker.ensure_not_locked(ip, payload.email)
    try:
        user, student = authenticate_student_user(
            session, email=payload.email, password=payload.password
        )
    except HTTPException as exc:
        login_tracker.record_failure(ip, payload.email)
        record_audit_log(
            session,
            actor=None,
            action="student.login_failed",
            entity_type="student",
            entity_id=None,
            details={"email": payload.email, "status_code": exc.status_code},
            ip_address=ip,
        )
        session.commit()
        raise
    login_tracker.clear(ip, payload.email)

    access_token, refresh_token, _ = create_session_tokens(
        session,
        user=user,
        user_agent=user_agent,
        ip_address=ip,
    )
    record_audit_log(
        session,
        actor=user,
        action="student.login",
        entity_type="student",
        entity_id=student.id,
        details={"enrollment_code": student.enrollment_code},
        ip_address=ip,
    )
    session.commit()
    set_student_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
    profile = serialize_student_profile(session, user=user, student=student)
    return ApiResponse(
        success=True,
        message="Signed in to AivonTech Institute.",
        data=StudentAuthData(user=UserPublic.model_validate(user), student=profile),
    )


@auth_router.post("/activate-student", response_model=ApiResponse[StudentAuthData])
@limiter.limit("10/minute")
def student_activate_existing_account(
    request: Request,
    response: Response,
    payload: StudentActivateRequest | None = None,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentAuthData]:
    """Activate an Institute Student profile for an authenticated AivonTech company account without altering User.role."""
    _verify_csrf_origin(request)
    user_agent, ip = _client_meta(request)
    student, created = activate_existing_company_user_as_student(
        session,
        user=current_user,
        phone=payload.phone if payload else None,
        city=payload.city if payload else None,
        education=payload.education if payload else None,
    )
    access_token, refresh_token, _ = create_session_tokens(
        session,
        user=current_user,
        user_agent=user_agent,
        ip_address=ip,
    )
    record_audit_log(
        session,
        actor=current_user,
        action="student.activate" if created else "student.login",
        entity_type="student",
        entity_id=student.id,
        details={
            "enrollment_code": student.enrollment_code,
            "via": "company_session",
            "created": created,
        },
        ip_address=ip,
    )
    session.commit()
    session.refresh(student)
    set_student_auth_cookies(response, access_token=access_token, refresh_token=refresh_token)
    profile = serialize_student_profile(session, user=current_user, student=student)
    return ApiResponse(
        success=True,
        message=(
            "Student profile activated for your AivonTech account."
            if created
            else "Signed in to AivonTech Institute."
        ),
        data=StudentAuthData(user=UserPublic.model_validate(current_user), student=profile),
    )


@auth_router.get("/session", response_model=ApiResponse[StudentSessionData])
def student_session_status(
    current_user: User | None = Depends(get_optional_student_user),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentSessionData]:
    """Return non-throwing student session state from student-only cookie."""
    if not current_user:
        return ApiResponse(
            success=True,
            message="No active student session.",
            data=StudentSessionData(authenticated=False, user=None, student=None),
        )
    student = session.exec(
        select(Student).where(
            Student.user_id == current_user.id,
            Student.deleted_at.is_(None),
            Student.is_active == True,  # noqa: E712
        )
    ).first()
    if student is None:
        return ApiResponse(
            success=True,
            message="No active student profile.",
            data=StudentSessionData(authenticated=False, user=None, student=None),
        )
    profile = serialize_student_profile(session, user=current_user, student=student)
    return ApiResponse(
        success=True,
        message="Student session active.",
        data=StudentSessionData(
            authenticated=True,
            user=UserPublic.model_validate(current_user),
            student=profile,
        ),
    )


@auth_router.post("/refresh", response_model=ApiResponse[StudentSessionData])
def student_refresh_session(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> ApiResponse[StudentSessionData]:
    """Rotate ONLY the student refresh token cookie."""
    _verify_csrf_origin(request)
    settings = get_settings()
    raw_refresh = request.cookies.get(settings.STUDENT_REFRESH_COOKIE_NAME)
    if not raw_refresh:
        clear_student_auth_cookies(response)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing.")

    user_agent, ip = _client_meta(request)
    try:
        user, new_access, new_refresh = rotate_refresh_token(
            session,
            raw_refresh_token=raw_refresh,
            user_agent=user_agent,
            ip_address=ip,
            allowed_roles=("student", "user"),
        )
    except HTTPException:
        clear_student_auth_cookies(response)
        raise

    student = session.exec(
        select(Student).where(
            Student.user_id == user.id,
            Student.deleted_at.is_(None),
            Student.is_active == True,  # noqa: E712
        )
    ).first()
    if student is None:
        clear_student_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active student profile not found.",
        )

    set_student_auth_cookies(response, access_token=new_access, refresh_token=new_refresh)
    profile = serialize_student_profile(session, user=user, student=student)
    return ApiResponse(
        success=True,
        message="Student session refreshed.",
        data=StudentSessionData(
            authenticated=True,
            user=UserPublic.model_validate(user),
            student=profile,
        ),
    )


@auth_router.post("/logout", response_model=ApiResponse[dict])
def student_logout(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    """Logout ONLY the student session (admin/company cookies stay untouched)."""
    _verify_csrf_origin(request)
    settings = get_settings()
    raw_refresh = request.cookies.get(settings.STUDENT_REFRESH_COOKIE_NAME)
    revoke_refresh_token(session, raw_refresh_token=raw_refresh)
    clear_student_auth_cookies(response)
    return ApiResponse(
        success=True,
        message="Signed out of AivonTech Institute.",
        data={"logged_out": True},
    )


# ---------------------------------------------------------------------------
# Authenticated Student Portal Routes (strict ownership: current_user.id)
# ---------------------------------------------------------------------------


@student_router.get("/me", response_model=ApiResponse[StudentProfileResponse])
def student_get_me(
    current_user: User = Depends(get_current_student_user),
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentProfileResponse]:
    """Return authenticated student's own profile and real DB summary counts."""
    data = serialize_student_profile(session, user=current_user, student=student)
    return ApiResponse(success=True, message="Student profile loaded.", data=data)


@student_router.patch("/me", response_model=ApiResponse[StudentProfileResponse])
def student_update_me(
    request: Request,
    payload: StudentProfileUpdate,
    current_user: User = Depends(get_current_student_user),
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentProfileResponse]:
    """Update strictly the authenticated student's own profile."""
    _verify_csrf_origin(request)
    _, ip = _client_meta(request)
    data = update_own_student_profile(
        session,
        user=current_user,
        student=student,
        payload=payload,
        ip_address=ip,
    )
    return ApiResponse(success=True, message="Student profile updated.", data=data)


@student_router.get("/enrollments", response_model=ApiResponse[list[EnrollmentResponse]])
def student_list_enrollments(
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[list[EnrollmentResponse]]:
    """List strictly the authenticated student's own course enrollments."""
    data = list_student_enrollments(session, student=student)
    return ApiResponse(success=True, message="Enrollments loaded.", data=data)


@student_router.post(
    "/enrollments",
    response_model=ApiResponse[EnrollmentResponse],
    status_code=status.HTTP_201_CREATED,
)
def student_apply_enrollment(
    request: Request,
    payload: EnrollmentApplyRequest,
    current_user: User = Depends(get_current_student_user),
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[EnrollmentResponse]:
    """Enroll / apply the authenticated student into an active course."""
    _verify_csrf_origin(request)
    _, ip = _client_meta(request)
    data = apply_for_course_enrollment(
        session,
        user=current_user,
        student=student,
        payload=payload,
        ip_address=ip,
    )
    return ApiResponse(
        success=True,
        message=f"Application submitted for '{data.course.title}'.",
        data=data,
    )


@student_router.get(
    "/enrollments/{enrollment_id}",
    response_model=ApiResponse[EnrollmentResponse],
)
def student_get_enrollment(
    enrollment_id: uuid.UUID,
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[EnrollmentResponse]:
    """Get a single enrollment strictly owned by the authenticated student."""
    data = get_student_enrollment_or_404(session, student=student, enrollment_id=enrollment_id)
    return ApiResponse(success=True, message="Enrollment loaded.", data=data)


@student_router.get("/attendance", response_model=ApiResponse[StudentAttendanceSummary])
def student_get_attendance(
    batch_id: uuid.UUID | None = Query(default=None),
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentAttendanceSummary]:
    """Return attendance summary & records strictly for the authenticated student."""
    data = get_student_attendance_summary(session, student=student, batch_id=batch_id)
    return ApiResponse(success=True, message="Attendance loaded.", data=data)


@student_router.get("/results", response_model=ApiResponse[list[ResultResponse]])
def student_get_results(
    course_id: uuid.UUID | None = Query(default=None),
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[list[ResultResponse]]:
    """Return graded assessment marks strictly for the authenticated student."""
    data = list_student_results(session, student=student, course_id=course_id)
    return ApiResponse(success=True, message="Results loaded.", data=data)


@student_router.get("/fees", response_model=ApiResponse[StudentFeesSummaryData])
def student_get_fees(
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentFeesSummaryData]:
    """Return fee ledger and balance strictly for the authenticated student."""
    data = list_student_fees(session, student=student)
    return ApiResponse(success=True, message="Fees loaded.", data=data)


@student_router.get("/announcements", response_model=ApiResponse[list[AnnouncementResponse]])
def student_get_announcements(
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[list[AnnouncementResponse]]:
    """Return published global or enrolled-course announcements for the authenticated student."""
    data = list_student_announcements(session, student=student)
    return ApiResponse(success=True, message="Announcements loaded.", data=data)


@student_router.get("/certificates", response_model=ApiResponse[list[CertificateResponse]])
def student_get_certificates(
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> ApiResponse[list[CertificateResponse]]:
    """Return completion certificates strictly owned by the authenticated student."""
    data = list_student_certificates(session, student=student)
    return ApiResponse(success=True, message="Certificates loaded.", data=data)


@student_router.get("/certificates/{certificate_id}/download")
def student_download_certificate(
    certificate_id: uuid.UUID,
    student: Student = Depends(get_current_student),
    session: Session = Depends(get_session),
) -> Response:
    """Download a PDF certificate strictly owned by the authenticated student."""
    settings = get_settings()
    pdf_bytes, filename = download_student_certificate_pdf(
        session,
        student=student,
        certificate_id=certificate_id,
        frontend_base_url=settings.FRONTEND_URL,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


# ---------------------------------------------------------------------------
# Public Institute Endpoints (ACTIVE courses only, never draft/inactive/deleted)
# ---------------------------------------------------------------------------


@router.get("/verify/{code}", response_model=ApiResponse[PublicCertificateVerifyData])
def public_verify_certificate(
    code: str,
    session: Session = Depends(get_session),
) -> ApiResponse[PublicCertificateVerifyData]:
    """Public certificate authenticity check by verification code or certificate number."""
    data = verify_public_certificate(session, code)
    msg = (
        "Certificate verified as authentic."
        if data.valid
        else "Certificate found but has been revoked."
    )
    return ApiResponse(success=True, message=msg, data=data)


@router.post(
    "/inquiries",
    response_model=ApiResponse[InstituteInquiryResponse],
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/hour")
def public_submit_inquiry(
    request: Request,
    payload: InstituteInquiryCreate,
    session: Session = Depends(get_session),
) -> ApiResponse[InstituteInquiryResponse]:
    """Submit a public course or admissions enquiry on AivonTech Institute."""
    _, ip = _client_meta(request)
    data = submit_public_inquiry(session, payload, ip_address=ip)
    return ApiResponse(
        success=True,
        message="Thank you! Your enquiry has been received by AivonTech Institute admissions.",
        data=data,
    )


@router.get("/courses", response_model=ApiResponse[CourseListData])
def public_list_courses(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    level: str | None = Query(default=None),
    is_featured: bool | None = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    session: Session = Depends(get_session),
) -> ApiResponse[CourseListData]:
    """List publicly visible ACTIVE institute courses with computed seats left."""
    data = list_courses(
        session,
        page=page,
        page_size=page_size,
        search=search,
        category=category,
        level=level,
        is_featured=is_featured,
        sort_by=sort_by,
        sort_dir=sort_dir,
        public_only=True,
    )
    return ApiResponse(success=True, message="Courses loaded.", data=data)


@router.get("/categories", response_model=ApiResponse[list[CategorySummary]])
def public_list_categories(
    session: Session = Depends(get_session),
) -> ApiResponse[list[CategorySummary]]:
    """Return distinct categories computed from ACTIVE non-deleted courses."""
    data = list_public_categories(session)
    return ApiResponse(success=True, message="Categories loaded.", data=data)


@router.get("/courses/{slug}", response_model=ApiResponse[CourseResponse])
def public_course_detail(
    slug: str,
    session: Session = Depends(get_session),
) -> ApiResponse[CourseResponse]:
    """Fetch a single ACTIVE course detail by slug (draft/inactive/deleted return 404)."""
    data = get_public_course_by_slug_or_404(session, slug)
    return ApiResponse(success=True, message="Course loaded.", data=data)


@router.get("/media/thumbnails/{filename}")
def public_thumbnail_media(filename: str) -> Response:
    """Serve validated course/instructor thumbnail image with safe headers."""
    result = load_thumbnail_bytes(filename)
    if result is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thumbnail not found.")
    content, media_type = result
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=86400",
        },
    )


# ---------------------------------------------------------------------------
# Admin Institute Endpoints (require_role("admin"), audit_logs recorded)
# ---------------------------------------------------------------------------


@admin_router.post(
    "/uploads/thumbnail",
    response_model=ApiResponse[ThumbnailUploadData],
    status_code=status.HTTP_201_CREATED,
)
async def admin_upload_thumbnail(
    request: Request,
    file: UploadFile = File(...),
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[ThumbnailUploadData]:
    """Upload a JPG/PNG/WEBP thumbnail (<= 2 MB) with sanitized filename."""
    _, ip = _client_meta(request)
    safe_name, stored_filename, mime_type, size_bytes = await save_thumbnail_upload(file)
    thumbnail_url = f"/api/v1/institute/media/thumbnails/{stored_filename}"

    record_audit_log(
        session,
        actor=actor,
        action="course_thumbnail.upload",
        entity_type="media",
        entity_id=stored_filename,
        details={"original_name": safe_name, "size_bytes": size_bytes, "mime_type": mime_type},
        ip_address=ip,
    )
    session.commit()

    return ApiResponse(
        success=True,
        message="Thumbnail uploaded successfully.",
        data=ThumbnailUploadData(
            thumbnail_url=thumbnail_url,
            filename=safe_name,
            mime_type=mime_type,
            size_bytes=size_bytes,
        ),
    )


@admin_router.get("/instructors", response_model=ApiResponse[InstructorListData])
def admin_list_instructors(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstructorListData]:
    data = list_instructors(
        session,
        page=page,
        page_size=page_size,
        search=search,
        is_active=is_active,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )
    return ApiResponse(success=True, message="Instructors loaded.", data=data)


@admin_router.post(
    "/instructors",
    response_model=ApiResponse[InstructorResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_create_instructor(
    request: Request,
    payload: InstructorCreate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstructorResponse]:
    _, ip = _client_meta(request)
    data = create_instructor(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Instructor '{data.full_name}' created successfully.",
        data=data,
    )


@admin_router.get("/instructors/{instructor_id}", response_model=ApiResponse[InstructorResponse])
def admin_get_instructor(
    instructor_id: uuid.UUID,
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstructorResponse]:
    inst = get_instructor_or_404(session, instructor_id)
    return ApiResponse(success=True, message="Instructor loaded.", data=serialize_instructor(inst))


@admin_router.patch("/instructors/{instructor_id}", response_model=ApiResponse[InstructorResponse])
def admin_update_instructor(
    request: Request,
    instructor_id: uuid.UUID,
    payload: InstructorUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstructorResponse]:
    _, ip = _client_meta(request)
    data = update_instructor(session, instructor_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Instructor '{data.full_name}' updated successfully.",
        data=data,
    )


@admin_router.patch(
    "/instructors/{instructor_id}/toggle-active",
    response_model=ApiResponse[InstructorResponse],
)
def admin_toggle_instructor(
    request: Request,
    instructor_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstructorResponse]:
    _, ip = _client_meta(request)
    data = toggle_instructor_active(session, instructor_id, actor=actor, ip_address=ip)
    state_label = "active" if data.is_active else "inactive"
    return ApiResponse(
        success=True,
        message=f"Instructor '{data.full_name}' marked as {state_label}.",
        data=data,
    )


@admin_router.delete("/instructors/{instructor_id}", response_model=ApiResponse[dict])
def admin_delete_instructor(
    request: Request,
    instructor_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_instructor(session, instructor_id, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message="Instructor deleted safely.",
        data=result,
    )


@admin_router.get("/courses", response_model=ApiResponse[CourseListData])
def admin_list_courses(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    level: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    instructor_id: uuid.UUID | None = Query(default=None),
    is_featured: bool | None = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CourseListData]:
    data = list_courses(
        session,
        page=page,
        page_size=page_size,
        search=search,
        category=category,
        level=level,
        status_filter=status_filter,
        instructor_id=instructor_id,
        is_featured=is_featured,
        sort_by=sort_by,
        sort_dir=sort_dir,
        public_only=False,
    )
    return ApiResponse(success=True, message="Courses loaded.", data=data)


@admin_router.post(
    "/courses",
    response_model=ApiResponse[CourseResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_create_course(
    request: Request,
    payload: CourseCreate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CourseResponse]:
    _, ip = _client_meta(request)
    data = create_course(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Course '{data.title}' created successfully.",
        data=data,
    )


@admin_router.get("/courses/{course_id}", response_model=ApiResponse[CourseResponse])
def admin_get_course(
    course_id: uuid.UUID,
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CourseResponse]:
    return ApiResponse(
        success=True,
        message="Course loaded.",
        data=get_admin_course_detail(session, course_id),
    )


@admin_router.patch("/courses/{course_id}", response_model=ApiResponse[CourseResponse])
def admin_update_course(
    request: Request,
    course_id: uuid.UUID,
    payload: CourseUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CourseResponse]:
    _, ip = _client_meta(request)
    data = update_course(session, course_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Course '{data.title}' updated successfully.",
        data=data,
    )


@admin_router.patch(
    "/courses/{course_id}/toggle-status",
    response_model=ApiResponse[CourseResponse],
)
def admin_toggle_course_status(
    request: Request,
    course_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CourseResponse]:
    _, ip = _client_meta(request)
    data = toggle_course_status(session, course_id, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Course '{data.title}' status changed to {data.status}.",
        data=data,
    )


@admin_router.delete("/courses/{course_id}", response_model=ApiResponse[dict])
def admin_delete_course(
    request: Request,
    course_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_course(session, course_id, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message="Course deleted safely.",
        data=result,
    )


@admin_router.get("/batches", response_model=ApiResponse[BatchListData])
def admin_list_batches(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    instructor_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[BatchListData]:
    data = list_batches(
        session,
        page=page,
        page_size=page_size,
        search=search,
        course_id=course_id,
        instructor_id=instructor_id,
        status_filter=status_filter,
        sort_by=sort_by,
        sort_dir=sort_dir,
    )
    return ApiResponse(success=True, message="Batches loaded.", data=data)


@admin_router.post(
    "/batches",
    response_model=ApiResponse[BatchResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_create_batch(
    request: Request,
    payload: BatchCreate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[BatchResponse]:
    _, ip = _client_meta(request)
    data = create_batch(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Batch '{data.name}' created successfully.", data=data)


@admin_router.get("/batches/{batch_id}", response_model=ApiResponse[BatchResponse])
def admin_get_batch(
    batch_id: uuid.UUID,
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[BatchResponse]:
    return ApiResponse(
        success=True,
        message="Batch loaded.",
        data=get_admin_batch_detail(session, batch_id),
    )


@admin_router.patch("/batches/{batch_id}", response_model=ApiResponse[BatchResponse])
def admin_update_batch(
    request: Request,
    batch_id: uuid.UUID,
    payload: BatchUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[BatchResponse]:
    _, ip = _client_meta(request)
    data = update_batch(session, batch_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Batch '{data.name}' updated successfully.", data=data)


@admin_router.delete("/batches/{batch_id}", response_model=ApiResponse[dict])
def admin_delete_batch(
    request: Request,
    batch_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_batch(session, batch_id, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message="Batch deleted safely.", data=result)


@admin_router.get("/enrollments", response_model=ApiResponse[EnrollmentListData])
def admin_list_enrollments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=100),
    search: str | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    batch_id: uuid.UUID | None = Query(default=None),
    student_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[EnrollmentListData]:
    data = list_admin_enrollments(
        session,
        page=page,
        page_size=page_size,
        search=search,
        course_id=course_id,
        batch_id=batch_id,
        student_id=student_id,
        status_filter=status_filter,
    )
    return ApiResponse(success=True, message="Enrollments loaded.", data=data)


@admin_router.patch("/enrollments/{enrollment_id}", response_model=ApiResponse[EnrollmentResponse])
def admin_update_enrollment(
    request: Request,
    enrollment_id: uuid.UUID,
    payload: AdminEnrollmentUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[EnrollmentResponse]:
    _, ip = _client_meta(request)
    data = update_admin_enrollment(session, enrollment_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Enrollment updated to '{data.status}'.",
        data=data,
    )


@admin_router.get("/students", response_model=ApiResponse[AdminStudentListData])
def admin_list_students(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[AdminStudentListData]:
    data = list_admin_students(
        session,
        page=page,
        page_size=page_size,
        search=search,
        is_active=is_active,
    )
    return ApiResponse(success=True, message="Students loaded.", data=data)


@admin_router.get("/students/export")
def admin_export_students_csv(
    search: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> Response:
    csv_text = export_students_csv(session, search=search, is_active=is_active)
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="aivontech-institute-students.csv"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@admin_router.patch("/students/{student_id}", response_model=ApiResponse[StudentProfileResponse])
def admin_update_student(
    request: Request,
    student_id: uuid.UUID,
    payload: AdminStudentUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[StudentProfileResponse]:
    _, ip = _client_meta(request)
    data = update_admin_student(session, student_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Student '{data.name}' updated.", data=data)


@admin_router.get("/attendance/sheet", response_model=ApiResponse[AttendanceSheetData])
def admin_attendance_sheet(
    batch_id: uuid.UUID = Query(...),
    attendance_date: date = Query(...),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[AttendanceSheetData]:
    data = get_admin_attendance_sheet(session, batch_id=batch_id, attendance_date=attendance_date)
    return ApiResponse(success=True, message="Attendance sheet loaded.", data=data)


@admin_router.post("/attendance/bulk", response_model=ApiResponse[list[AttendanceRecordResponse]])
def admin_mark_attendance_bulk(
    request: Request,
    payload: AttendanceBulkMarkRequest,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[list[AttendanceRecordResponse]]:
    _, ip = _client_meta(request)
    data = mark_batch_attendance_bulk(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Saved attendance for {len(data)} student(s).",
        data=data,
    )


@admin_router.get("/attendance", response_model=ApiResponse[AttendanceListData])
def admin_list_attendance(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    batch_id: uuid.UUID | None = Query(default=None),
    student_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    attendance_date: date | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[AttendanceListData]:
    data = list_admin_attendance(
        session,
        page=page,
        page_size=page_size,
        batch_id=batch_id,
        student_id=student_id,
        status_filter=status_filter,
        attendance_date=attendance_date,
    )
    return ApiResponse(success=True, message="Attendance records loaded.", data=data)


@admin_router.get("/results", response_model=ApiResponse[ResultListData])
def admin_list_results(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    student_id: uuid.UUID | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    assessment_type: str | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[ResultListData]:
    data = list_admin_results(
        session,
        page=page,
        page_size=page_size,
        search=search,
        student_id=student_id,
        course_id=course_id,
        assessment_type=assessment_type,
    )
    return ApiResponse(success=True, message="Results loaded.", data=data)


@admin_router.post(
    "/results",
    response_model=ApiResponse[ResultResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_create_result(
    request: Request,
    payload: ResultCreate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[ResultResponse]:
    _, ip = _client_meta(request)
    data = create_result(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Result '{data.assessment_title}' recorded ({data.grade}).",
        data=data,
    )


@admin_router.patch("/results/{result_id}", response_model=ApiResponse[ResultResponse])
def admin_update_result(
    request: Request,
    result_id: uuid.UUID,
    payload: ResultUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[ResultResponse]:
    _, ip = _client_meta(request)
    data = update_result(session, result_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Result '{data.assessment_title}' updated.", data=data)


@admin_router.delete("/results/{result_id}", response_model=ApiResponse[dict])
def admin_delete_result(
    request: Request,
    result_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_result(session, result_id, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message="Result deleted safely.", data=result)


@admin_router.get("/fees", response_model=ApiResponse[FeeListData])
def admin_list_fees(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    student_id: uuid.UUID | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[FeeListData]:
    data = list_admin_fees(
        session,
        page=page,
        page_size=page_size,
        search=search,
        student_id=student_id,
        course_id=course_id,
        status_filter=status_filter,
    )
    return ApiResponse(success=True, message="Fees loaded.", data=data)


@admin_router.post(
    "/fees",
    response_model=ApiResponse[FeeResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_create_fee(
    request: Request,
    payload: FeeCreate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[FeeResponse]:
    _, ip = _client_meta(request)
    data = create_fee(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Fee invoice created ({data.status}).",
        data=data,
    )


@admin_router.patch("/fees/{fee_id}", response_model=ApiResponse[FeeResponse])
def admin_update_fee(
    request: Request,
    fee_id: uuid.UUID,
    payload: FeeUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[FeeResponse]:
    _, ip = _client_meta(request)
    data = update_fee(session, fee_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Fee updated ({data.status}).", data=data)


@admin_router.post("/fees/{fee_id}/payments", response_model=ApiResponse[FeeResponse])
def admin_record_fee_payment(
    request: Request,
    fee_id: uuid.UUID,
    payload: FeePaymentRecordRequest,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[FeeResponse]:
    _, ip = _client_meta(request)
    data = record_fee_payment(session, fee_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Payment recorded. Fee status is now '{data.status}'.",
        data=data,
    )


@admin_router.delete("/fees/{fee_id}", response_model=ApiResponse[dict])
def admin_delete_fee(
    request: Request,
    fee_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_fee(session, fee_id, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message="Fee record deleted safely.", data=result)


@admin_router.get("/announcements", response_model=ApiResponse[AnnouncementListData])
def admin_list_announcements(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    priority: str | None = Query(default=None),
    is_published: bool | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[AnnouncementListData]:
    data = list_admin_announcements(
        session,
        page=page,
        page_size=page_size,
        search=search,
        course_id=course_id,
        priority=priority,
        is_published=is_published,
    )
    return ApiResponse(success=True, message="Announcements loaded.", data=data)


@admin_router.post(
    "/announcements",
    response_model=ApiResponse[AnnouncementResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_create_announcement(
    request: Request,
    payload: AnnouncementCreate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[AnnouncementResponse]:
    _, ip = _client_meta(request)
    data = create_announcement(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Announcement '{data.title}' created.",
        data=data,
    )


@admin_router.patch("/announcements/{announcement_id}", response_model=ApiResponse[AnnouncementResponse])
def admin_update_announcement(
    request: Request,
    announcement_id: uuid.UUID,
    payload: AnnouncementUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[AnnouncementResponse]:
    _, ip = _client_meta(request)
    data = update_announcement(session, announcement_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Announcement '{data.title}' updated.", data=data)


@admin_router.delete("/announcements/{announcement_id}", response_model=ApiResponse[dict])
def admin_delete_announcement(
    request: Request,
    announcement_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_announcement(session, announcement_id, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message="Announcement deleted safely.", data=result)


@admin_router.get("/certificates", response_model=ApiResponse[CertificateListData])
def admin_list_certificates(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    course_id: uuid.UUID | None = Query(default=None),
    is_revoked: bool | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CertificateListData]:
    data = list_admin_certificates(
        session,
        page=page,
        page_size=page_size,
        search=search,
        course_id=course_id,
        is_revoked=is_revoked,
    )
    return ApiResponse(success=True, message="Certificates loaded.", data=data)


@admin_router.post(
    "/certificates",
    response_model=ApiResponse[CertificateResponse],
    status_code=status.HTTP_201_CREATED,
)
def admin_issue_certificate(
    request: Request,
    payload: CertificateIssueRequest,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CertificateResponse]:
    _, ip = _client_meta(request)
    data = issue_certificate(session, payload, actor=actor, ip_address=ip)
    return ApiResponse(
        success=True,
        message=f"Certificate {data.certificate_number} issued.",
        data=data,
    )


@admin_router.patch(
    "/certificates/{certificate_id}/revoke",
    response_model=ApiResponse[CertificateResponse],
)
def admin_revoke_certificate(
    request: Request,
    certificate_id: uuid.UUID,
    payload: CertificateRevokeRequest,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[CertificateResponse]:
    _, ip = _client_meta(request)
    data = update_certificate_revocation(session, certificate_id, payload, actor=actor, ip_address=ip)
    msg = "Certificate revoked." if data.is_revoked else "Certificate reinstated."
    return ApiResponse(success=True, message=msg, data=data)


@admin_router.delete("/certificates/{certificate_id}", response_model=ApiResponse[dict])
def admin_delete_certificate(
    request: Request,
    certificate_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_certificate(session, certificate_id, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message="Certificate deleted safely.", data=result)


@admin_router.get("/overview", response_model=ApiResponse[InstituteOverviewData])
def admin_institute_overview(
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstituteOverviewData]:
    data = get_admin_institute_overview(session)
    return ApiResponse(success=True, message="Institute overview loaded.", data=data)


@admin_router.get("/inquiries", response_model=ApiResponse[InstituteInquiryListData])
def admin_list_inquiries(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    course_id: uuid.UUID | None = Query(default=None),
    _: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstituteInquiryListData]:
    data = list_admin_inquiries(
        session,
        page=page,
        page_size=page_size,
        search=search,
        status_filter=status_filter,
        course_id=course_id,
    )
    return ApiResponse(success=True, message="Enquiries loaded.", data=data)


@admin_router.patch("/inquiries/{inquiry_id}", response_model=ApiResponse[InstituteInquiryResponse])
def admin_update_inquiry(
    request: Request,
    inquiry_id: uuid.UUID,
    payload: InstituteInquiryUpdate,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[InstituteInquiryResponse]:
    _, ip = _client_meta(request)
    data = update_admin_inquiry(session, inquiry_id, payload, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message=f"Enquiry marked '{data.status}'.", data=data)


@admin_router.delete("/inquiries/{inquiry_id}", response_model=ApiResponse[dict])
def admin_delete_inquiry(
    request: Request,
    inquiry_id: uuid.UUID,
    actor: User = Depends(require_role("admin")),
    session: Session = Depends(get_session),
) -> ApiResponse[dict]:
    _, ip = _client_meta(request)
    result = soft_delete_admin_inquiry(session, inquiry_id, actor=actor, ip_address=ip)
    return ApiResponse(success=True, message="Enquiry deleted safely.", data=result)


router.include_router(auth_router)
router.include_router(student_router)
router.include_router(admin_router)
