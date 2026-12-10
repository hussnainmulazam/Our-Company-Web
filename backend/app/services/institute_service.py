"""Business logic for AivonTech Institute courses, instructors, categories, and audit logs."""

from datetime import date
from decimal import Decimal
import csv
import io
import math
import re
import secrets
from typing import Any
import uuid

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, func, or_, select

from app.models.institute import (
    Announcement,
    Attendance,
    AuditLog,
    Batch,
    Certificate,
    Course,
    Enrollment,
    Fee,
    InstituteInquiry,
    Instructor,
    Result,
    Student,
)
from app.models.user import User, utcnow
from app.services.careers_service import _csv_safe
from app.services.certificate_pdf import generate_certificate_pdf_bytes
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
    AttendanceSheetRow,
    BatchCreate,
    BatchListData,
    BatchResponse,
    BatchSummary,
    BatchUpdate,
    CategorySummary,
    CertificateIssueRequest,
    CertificateListData,
    CertificateResponse,
    CertificateRevokeRequest,
    CourseCreate,
    CourseListData,
    CourseOverviewRow,
    CourseResponse,
    CourseUpdate,
    EnrollmentApplyRequest,
    EnrollmentCourseSummary,
    EnrollmentListData,
    EnrollmentResponse,
    FeeCreate,
    FeeListData,
    FeePaymentRecordRequest,
    FeeResponse,
    FeeSummaryTotals,
    FeeUpdate,
    InstituteInquiryCreate,
    InstituteInquiryListData,
    InstituteInquiryResponse,
    InstituteInquiryUpdate,
    InstituteOverviewData,
    InstructorCreate,
    InstructorListData,
    InstructorResponse,
    InstructorSummary,
    InstructorUpdate,
    PublicCertificateVerifyData,
    ResultCreate,
    ResultListData,
    ResultResponse,
    ResultUpdate,
    StudentAttendanceSummary,
    StudentFeesSummaryData,
    StudentProfileResponse,
    StudentProfileUpdate,
    SyllabusModule,
)

_NON_SLUG_RE = re.compile(r"[^a-z0-9]+")


def record_audit_log(
    session: Session,
    *,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID | str | None,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    """Persist an immutable audit log entry within the caller's DB transaction."""
    log = AuditLog(
        actor_id=actor.id if actor else None,
        actor_email=actor.email if actor else None,
        actor_role=actor.role if actor else None,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=details or {},
        ip_address=ip_address,
    )
    session.add(log)
    return log


def slugify(raw: str) -> str:
    """Convert raw text into a clean URL-safe lowercase hyphenated slug."""
    cleaned = _NON_SLUG_RE.sub("-", (raw or "").strip().lower()).strip("-")
    return cleaned[:190] or "course"


def generate_unique_course_slug(
    session: Session,
    source_text: str,
    *,
    exclude_course_id: uuid.UUID | None = None,
) -> str:
    """Generate a guaranteed-unique slug, checking even soft-deleted courses."""
    base = slugify(source_text)
    rows = session.exec(
        select(Course.id, Course.slug).where(
            or_(Course.slug == base, Course.slug.like(f"{base}-%"))
        )
    ).all()
    taken = {
        existing_slug
        for existing_id, existing_slug in rows
        if exclude_course_id is None or existing_id != exclude_course_id
    }
    if base not in taken:
        return base

    suffix = 2
    while f"{base[:180]}-{suffix}" in taken:
        suffix += 1
    return f"{base[:180]}-{suffix}"


def _active_enrollment_counts(session: Session, course_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    """Compute real active (non-dropped, non-deleted) enrollment counts per course."""
    if not course_ids:
        return {}
    rows = session.exec(
        select(Enrollment.course_id, func.count(Enrollment.id))
        .where(
            Enrollment.course_id.in_(course_ids),
            Enrollment.deleted_at.is_(None),
            Enrollment.status != "dropped",
        )
        .group_by(Enrollment.course_id)
    ).all()
    return {cid: int(cnt) for cid, cnt in rows if cid is not None}


def _instructor_course_counts(session: Session, instructor_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    if not instructor_ids:
        return {}
    rows = session.exec(
        select(Course.instructor_id, func.count(Course.id))
        .where(Course.instructor_id.in_(instructor_ids), Course.deleted_at.is_(None))
        .group_by(Course.instructor_id)
    ).all()
    return {iid: int(cnt) for iid, cnt in rows if iid is not None}


def _load_instructors_map(
    session: Session,
    instructor_ids: list[uuid.UUID],
) -> dict[uuid.UUID, Instructor]:
    if not instructor_ids:
        return {}
    rows = session.exec(select(Instructor).where(Instructor.id.in_(instructor_ids))).all()
    return {row.id: row for row in rows}


def serialize_instructor(inst: Instructor, *, courses_count: int = 0) -> InstructorResponse:
    return InstructorResponse(
        id=inst.id,
        full_name=inst.full_name,
        email=inst.email,
        phone=inst.phone,
        title=inst.title,
        specialization=inst.specialization,
        bio=inst.bio,
        avatar_url=inst.avatar_url,
        is_active=inst.is_active,
        is_sample=inst.is_sample,
        courses_count=courses_count,
        created_at=inst.created_at,
        updated_at=inst.updated_at,
        deleted_at=inst.deleted_at,
    )


def serialize_course(
    course: Course,
    *,
    instructor: Instructor | None = None,
    enrolled_count: int = 0,
) -> CourseResponse:
    seats_left = max(0, int(course.total_seats) - int(enrolled_count))
    instructor_summary = (
        InstructorSummary(
            id=instructor.id,
            full_name=instructor.full_name,
            title=instructor.title,
            specialization=instructor.specialization,
            bio=instructor.bio,
            avatar_url=instructor.avatar_url,
        )
        if instructor and instructor.deleted_at is None
        else None
    )
    syllabus_items = [
        SyllabusModule(**item) if isinstance(item, dict) else item
        for item in (course.syllabus or [])
    ]
    return CourseResponse(
        id=course.id,
        title=course.title,
        slug=course.slug,
        short_description=course.short_description,
        description=course.description,
        syllabus=syllabus_items,
        category=course.category,
        level=course.level,
        duration=course.duration,
        fee=float(course.fee),
        currency=course.currency,
        instructor_id=course.instructor_id,
        instructor=instructor_summary,
        thumbnail_url=course.thumbnail_url,
        total_seats=course.total_seats,
        enrolled_count=enrolled_count,
        seats_left=seats_left,
        start_date=course.start_date,
        status=course.status,  # type: ignore[arg-type]
        is_featured=course.is_featured,
        is_sample=course.is_sample,
        created_at=course.created_at,
        updated_at=course.updated_at,
        deleted_at=course.deleted_at,
    )


def get_instructor_or_404(session: Session, instructor_id: uuid.UUID) -> Instructor:
    inst = session.exec(
        select(Instructor).where(Instructor.id == instructor_id, Instructor.deleted_at.is_(None))
    ).first()
    if inst is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Instructor not found.")
    return inst


def list_instructors(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    is_active: bool | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> InstructorListData:
    filters = [Instructor.deleted_at.is_(None)]
    if search and search.strip():
        q = f"%{search.strip()}%"
        filters.append(
            or_(
                Instructor.full_name.ilike(q),
                Instructor.email.ilike(q),
                Instructor.title.ilike(q),
                Instructor.specialization.ilike(q),
            )
        )
    if is_active is not None:
        filters.append(Instructor.is_active == is_active)

    total = session.exec(select(func.count(Instructor.id)).where(*filters)).one()
    sort_columns = {
        "created_at": Instructor.created_at,
        "full_name": Instructor.full_name,
        "is_active": Instructor.is_active,
    }
    col = sort_columns.get(sort_by, Instructor.created_at)
    order_clause = col.asc() if sort_dir == "asc" else col.desc()

    offset = (page - 1) * page_size
    rows = session.exec(
        select(Instructor).where(*filters).order_by(order_clause).offset(offset).limit(page_size)
    ).all()
    counts = _instructor_course_counts(session, [row.id for row in rows])
    items = [serialize_instructor(row, courses_count=counts.get(row.id, 0)) for row in rows]
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return InstructorListData(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def create_instructor(
    session: Session,
    payload: InstructorCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> InstructorResponse:
    inst = Instructor(
        full_name=payload.full_name,
        email=str(payload.email).lower() if payload.email else None,
        phone=payload.phone,
        title=payload.title,
        specialization=payload.specialization,
        bio=payload.bio,
        avatar_url=payload.avatar_url,
        is_active=payload.is_active,
    )
    session.add(inst)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="instructor.create",
        entity_type="instructor",
        entity_id=inst.id,
        details={"full_name": inst.full_name, "is_active": inst.is_active},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(inst)
    return serialize_instructor(inst, courses_count=0)


def update_instructor(
    session: Session,
    instructor_id: uuid.UUID,
    payload: InstructorUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> InstructorResponse:
    inst = get_instructor_or_404(session, instructor_id)
    changes: dict[str, Any] = {}
    for field_name in payload.model_fields_set:
        val = getattr(payload, field_name)
        if field_name == "email" and val is not None:
            val = str(val).lower()
        setattr(inst, field_name, val)
        changes[field_name] = val

    inst.updated_at = utcnow()
    session.add(inst)
    record_audit_log(
        session,
        actor=actor,
        action="instructor.update",
        entity_type="instructor",
        entity_id=inst.id,
        details={"updated_fields": sorted(changes.keys())},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(inst)
    cnt = _instructor_course_counts(session, [inst.id]).get(inst.id, 0)
    return serialize_instructor(inst, courses_count=cnt)


def toggle_instructor_active(
    session: Session,
    instructor_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> InstructorResponse:
    inst = get_instructor_or_404(session, instructor_id)
    inst.is_active = not inst.is_active
    inst.updated_at = utcnow()
    session.add(inst)
    record_audit_log(
        session,
        actor=actor,
        action="instructor.toggle_active",
        entity_type="instructor",
        entity_id=inst.id,
        details={"is_active": inst.is_active},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(inst)
    cnt = _instructor_course_counts(session, [inst.id]).get(inst.id, 0)
    return serialize_instructor(inst, courses_count=cnt)


def soft_delete_instructor(
    session: Session,
    instructor_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    inst = get_instructor_or_404(session, instructor_id)
    now = utcnow()
    inst.deleted_at = now
    inst.is_active = False
    inst.updated_at = now
    session.add(inst)

    linked_courses = session.exec(
        select(Course).where(Course.instructor_id == inst.id, Course.deleted_at.is_(None))
    ).all()
    for course in linked_courses:
        course.instructor_id = None
        course.updated_at = now
        session.add(course)

    record_audit_log(
        session,
        actor=actor,
        action="instructor.delete",
        entity_type="instructor",
        entity_id=inst.id,
        details={"full_name": inst.full_name, "detached_courses": len(linked_courses)},
        ip_address=ip_address,
    )
    session.commit()
    return {
        "id": str(inst.id),
        "deleted_at": now.isoformat(),
        "detached_courses": len(linked_courses),
    }


def get_course_or_404(
    session: Session,
    course_id: uuid.UUID,
    *,
    active_only: bool = False,
) -> Course:
    filters = [Course.id == course_id, Course.deleted_at.is_(None)]
    if active_only:
        filters.append(Course.status == "active")
    course = session.exec(select(Course).where(*filters)).first()
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found.")
    return course


def get_admin_course_detail(session: Session, course_id: uuid.UUID) -> CourseResponse:
    """Load a single non-deleted course with instructor and real seat counts."""
    course = get_course_or_404(session, course_id)
    instructor = session.get(Instructor, course.instructor_id) if course.instructor_id else None
    enrolled_count = _active_enrollment_counts(session, [course.id]).get(course.id, 0)
    return serialize_course(course, instructor=instructor, enrolled_count=enrolled_count)


def get_public_course_by_slug_or_404(session: Session, slug: str) -> CourseResponse:
    course = session.exec(
        select(Course).where(
            Course.slug == slug,
            Course.status == "active",
            Course.deleted_at.is_(None),
        )
    ).first()
    if course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found.")

    instructor = session.get(Instructor, course.instructor_id) if course.instructor_id else None
    enrolled_count = _active_enrollment_counts(session, [course.id]).get(course.id, 0)
    return serialize_course(course, instructor=instructor, enrolled_count=enrolled_count)


def list_courses(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 12,
    search: str | None = None,
    category: str | None = None,
    level: str | None = None,
    status_filter: str | None = None,
    instructor_id: uuid.UUID | None = None,
    is_featured: bool | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    public_only: bool = False,
) -> CourseListData:
    filters = [Course.deleted_at.is_(None)]
    if public_only:
        filters.append(Course.status == "active")
    elif status_filter and status_filter.strip():
        filters.append(Course.status == status_filter.strip().lower())

    if search and search.strip():
        q = f"%{search.strip()}%"
        filters.append(
            or_(
                Course.title.ilike(q),
                Course.short_description.ilike(q),
                Course.category.ilike(q),
                Course.description.ilike(q),
                Course.slug.ilike(q),
            )
        )
    if category and category.strip():
        filters.append(Course.category.ilike(category.strip()))
    if level and level.strip():
        filters.append(Course.level == level.strip().lower())
    if instructor_id is not None:
        filters.append(Course.instructor_id == instructor_id)
    if is_featured is not None:
        filters.append(Course.is_featured == is_featured)

    total = session.exec(select(func.count(Course.id)).where(*filters)).one()
    sort_columns = {
        "created_at": Course.created_at,
        "title": Course.title,
        "fee": Course.fee,
        "start_date": Course.start_date,
        "total_seats": Course.total_seats,
    }
    col = sort_columns.get(sort_by, Course.created_at)
    order_clause = col.asc() if sort_dir == "asc" else col.desc()

    offset = (page - 1) * page_size
    rows = session.exec(
        select(Course).where(*filters).order_by(order_clause).offset(offset).limit(page_size)
    ).all()
    course_ids = [row.id for row in rows]
    instructor_ids = [row.instructor_id for row in rows if row.instructor_id is not None]

    enrolled_counts = _active_enrollment_counts(session, course_ids)
    instructors_map = _load_instructors_map(session, instructor_ids)

    items = [
        serialize_course(
            row,
            instructor=instructors_map.get(row.instructor_id) if row.instructor_id else None,
            enrolled_count=enrolled_counts.get(row.id, 0),
        )
        for row in rows
    ]
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return CourseListData(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def list_public_categories(session: Session) -> list[CategorySummary]:
    """Return distinct categories and active course counts from ACTIVE courses only."""
    rows = session.exec(
        select(Course.category, func.count(Course.id))
        .where(Course.deleted_at.is_(None), Course.status == "active")
        .group_by(Course.category)
        .order_by(Course.category.asc())
    ).all()
    return [CategorySummary(name=cat, course_count=int(cnt)) for cat, cnt in rows if cat]


def _validate_instructor_ref(session: Session, instructor_id: uuid.UUID | None) -> Instructor | None:
    if instructor_id is None:
        return None
    inst = session.exec(
        select(Instructor).where(Instructor.id == instructor_id, Instructor.deleted_at.is_(None))
    ).first()
    if inst is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected instructor does not exist or has been deleted.",
        )
    return inst


def create_course(
    session: Session,
    payload: CourseCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CourseResponse:
    instructor = _validate_instructor_ref(session, payload.instructor_id)
    slug = generate_unique_course_slug(session, payload.slug or payload.title)
    now = utcnow()
    course = Course(
        title=payload.title,
        slug=slug,
        short_description=payload.short_description,
        description=payload.description,
        syllabus=[mod.model_dump() for mod in payload.syllabus],
        category=payload.category,
        level=payload.level,
        duration=payload.duration,
        fee=payload.fee,
        currency=payload.currency,
        instructor_id=instructor.id if instructor else None,
        thumbnail_url=payload.thumbnail_url,
        total_seats=payload.total_seats,
        start_date=payload.start_date,
        status=payload.status,
        is_featured=payload.is_featured,
        created_by_id=actor.id,
        created_at=now,
        updated_at=now,
    )
    session.add(course)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="course.create",
        entity_type="course",
        entity_id=course.id,
        details={"title": course.title, "slug": course.slug, "status": course.status},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(course)
    return serialize_course(course, instructor=instructor, enrolled_count=0)


def update_course(
    session: Session,
    course_id: uuid.UUID,
    payload: CourseUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CourseResponse:
    course = get_course_or_404(session, course_id)
    updated_fields = set(payload.model_fields_set)

    if "instructor_id" in updated_fields:
        _validate_instructor_ref(session, payload.instructor_id)
        course.instructor_id = payload.instructor_id

    for field_name in (
        "title",
        "short_description",
        "description",
        "category",
        "level",
        "duration",
        "fee",
        "currency",
        "thumbnail_url",
        "total_seats",
        "start_date",
        "status",
        "is_featured",
    ):
        if field_name in updated_fields:
            val = getattr(payload, field_name)
            if val is None and field_name in {
                "title",
                "description",
                "category",
                "level",
                "duration",
                "fee",
                "currency",
                "total_seats",
                "status",
                "is_featured",
            }:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Field '{field_name}' cannot be null.",
                )
            setattr(course, field_name, val)

    if "syllabus" in updated_fields:
        course.syllabus = [mod.model_dump() for mod in (payload.syllabus or [])]

    if "slug" in updated_fields:
        slug_source = payload.slug or course.title
        course.slug = generate_unique_course_slug(
            session,
            slug_source,
            exclude_course_id=course.id,
        )

    course.updated_at = utcnow()
    session.add(course)
    record_audit_log(
        session,
        actor=actor,
        action="course.update",
        entity_type="course",
        entity_id=course.id,
        details={"updated_fields": sorted(updated_fields), "slug": course.slug, "status": course.status},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(course)
    instructor = session.get(Instructor, course.instructor_id) if course.instructor_id else None
    enrolled_count = _active_enrollment_counts(session, [course.id]).get(course.id, 0)
    return serialize_course(course, instructor=instructor, enrolled_count=enrolled_count)


def toggle_course_status(
    session: Session,
    course_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CourseResponse:
    course = get_course_or_404(session, course_id)
    prev_status = course.status
    course.status = "inactive" if course.status == "active" else "active"
    course.updated_at = utcnow()
    session.add(course)
    record_audit_log(
        session,
        actor=actor,
        action="course.toggle_status",
        entity_type="course",
        entity_id=course.id,
        details={"previous_status": prev_status, "new_status": course.status},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(course)
    instructor = session.get(Instructor, course.instructor_id) if course.instructor_id else None
    enrolled_count = _active_enrollment_counts(session, [course.id]).get(course.id, 0)
    return serialize_course(course, instructor=instructor, enrolled_count=enrolled_count)


def soft_delete_course(
    session: Session,
    course_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    course = get_course_or_404(session, course_id)
    now = utcnow()
    course.deleted_at = now
    course.status = "inactive"
    course.updated_at = now
    session.add(course)

    preserved_enrollments = session.exec(
        select(func.count(Enrollment.id)).where(
            Enrollment.course_id == course.id,
            Enrollment.deleted_at.is_(None),
        )
    ).one()

    record_audit_log(
        session,
        actor=actor,
        action="course.delete",
        entity_type="course",
        entity_id=course.id,
        details={"title": course.title, "slug": course.slug, "preserved_enrollments": int(preserved_enrollments)},
        ip_address=ip_address,
    )
    session.commit()
    return {
        "id": str(course.id),
        "deleted_at": now.isoformat(),
        "preserved_enrollments": int(preserved_enrollments),
    }


def serialize_student_profile(
    session: Session,
    *,
    user: User,
    student: Student,
) -> StudentProfileResponse:
    """Serialize own Student + User info with real DB enrollment summary counts."""
    enrollments = session.exec(
        select(Enrollment.status).where(
            Enrollment.student_id == student.id,
            Enrollment.deleted_at.is_(None),
        )
    ).all()
    enrollments_count = sum(1 for st in enrollments if st != "dropped")
    active_courses_count = sum(1 for st in enrollments if st in {"approved", "active"})
    completed_courses_count = sum(1 for st in enrollments if st == "completed")

    return StudentProfileResponse(
        id=student.id,
        user_id=user.id,
        enrollment_code=student.enrollment_code,
        name=user.name,
        email=user.email,
        phone=student.phone,
        city=student.city,
        education=student.education,
        guardian_name=student.guardian_name,
        guardian_phone=student.guardian_phone,
        date_of_birth=student.date_of_birth,
        bio=student.bio,
        is_active=student.is_active,
        enrollments_count=enrollments_count,
        active_courses_count=active_courses_count,
        completed_courses_count=completed_courses_count,
        created_at=student.created_at,
        updated_at=student.updated_at,
    )


def update_own_student_profile(
    session: Session,
    *,
    user: User,
    student: Student,
    payload: StudentProfileUpdate,
    ip_address: str | None = None,
) -> StudentProfileResponse:
    """Update strictly the authenticated student's own profile (user.id ownership enforced)."""
    if student.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    now = utcnow()
    updated_fields = set(payload.model_fields_set)

    if "name" in updated_fields:
        if not payload.name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Full name cannot be blank.",
            )
        user.name = payload.name
        user.updated_at = now
        session.add(user)

    for field_name in (
        "phone",
        "city",
        "education",
        "guardian_name",
        "guardian_phone",
        "date_of_birth",
        "bio",
    ):
        if field_name in updated_fields:
            setattr(student, field_name, getattr(payload, field_name))

    student.updated_at = now
    session.add(student)
    record_audit_log(
        session,
        actor=user,
        action="student.profile_update",
        entity_type="student",
        entity_id=student.id,
        details={"updated_fields": sorted(updated_fields)},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(user)
    session.refresh(student)
    return serialize_student_profile(session, user=user, student=student)


# ---------------------------------------------------------------------------
# Batches CRUD (Admin)
# ---------------------------------------------------------------------------


def _batch_enrolled_counts(session: Session, batch_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    if not batch_ids:
        return {}
    rows = session.exec(
        select(Enrollment.batch_id, func.count(Enrollment.id))
        .where(
            Enrollment.batch_id.in_(batch_ids),
            Enrollment.deleted_at.is_(None),
            Enrollment.status != "dropped",
        )
        .group_by(Enrollment.batch_id)
    ).all()
    return {bid: int(cnt) for bid, cnt in rows if bid is not None}


def get_batch_or_404(session: Session, batch_id: uuid.UUID) -> Batch:
    batch = session.exec(
        select(Batch).where(Batch.id == batch_id, Batch.deleted_at.is_(None))
    ).first()
    if batch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")
    return batch


def get_admin_batch_detail(session: Session, batch_id: uuid.UUID) -> BatchResponse:
    """Return hydrated non-deleted Batch detail with course, instructor, and enrolled count."""
    batch = get_batch_or_404(session, batch_id)
    course = session.get(Course, batch.course_id)
    instructor = session.get(Instructor, batch.instructor_id) if batch.instructor_id else None
    enrolled_cnt = _batch_enrolled_counts(session, [batch.id]).get(batch.id, 0)
    return serialize_batch(batch, course=course, instructor=instructor, enrolled_count=enrolled_cnt)


def serialize_batch(
    batch: Batch,
    *,
    course: Course | None,
    instructor: Instructor | None,
    enrolled_count: int = 0,
) -> BatchResponse:
    return BatchResponse(
        id=batch.id,
        course_id=batch.course_id,
        course_title=course.title if course else "Archived Course",
        course_slug=course.slug if course else "",
        instructor_id=batch.instructor_id,
        instructor_name=instructor.full_name if instructor and instructor.deleted_at is None else None,
        name=batch.name,
        timing=batch.timing,
        start_date=batch.start_date,
        end_date=batch.end_date,
        capacity=batch.capacity,
        enrolled_count=enrolled_count,
        status=batch.status,  # type: ignore[arg-type]
        is_sample=batch.is_sample,
        created_at=batch.created_at,
        updated_at=batch.updated_at,
    )


def list_batches(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    course_id: uuid.UUID | None = None,
    instructor_id: uuid.UUID | None = None,
    status_filter: str | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> BatchListData:
    filters = [Batch.deleted_at.is_(None)]
    if search and search.strip():
        q = f"%{search.strip()}%"
        filters.append(or_(Batch.name.ilike(q), Batch.timing.ilike(q)))
    if course_id is not None:
        filters.append(Batch.course_id == course_id)
    if instructor_id is not None:
        filters.append(Batch.instructor_id == instructor_id)
    if status_filter and status_filter.strip():
        filters.append(Batch.status == status_filter.strip().lower())

    total = session.exec(select(func.count(Batch.id)).where(*filters)).one()
    sort_columns = {
        "created_at": Batch.created_at,
        "name": Batch.name,
        "start_date": Batch.start_date,
        "capacity": Batch.capacity,
    }
    col = sort_columns.get(sort_by, Batch.created_at)
    order_clause = col.asc() if sort_dir == "asc" else col.desc()

    offset = (page - 1) * page_size
    rows = session.exec(
        select(Batch).where(*filters).order_by(order_clause).offset(offset).limit(page_size)
    ).all()

    course_ids = list({r.course_id for r in rows})
    instructor_ids = list({r.instructor_id for r in rows if r.instructor_id is not None})
    courses_map = (
        {c.id: c for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()}
        if course_ids
        else {}
    )
    instructors_map = _load_instructors_map(session, instructor_ids)
    enrolled_map = _batch_enrolled_counts(session, [r.id for r in rows])

    items = [
        serialize_batch(
            row,
            course=courses_map.get(row.course_id),
            instructor=instructors_map.get(row.instructor_id) if row.instructor_id else None,
            enrolled_count=enrolled_map.get(row.id, 0),
        )
        for row in rows
    ]
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return BatchListData(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def create_batch(
    session: Session,
    payload: BatchCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> BatchResponse:
    course = get_course_or_404(session, payload.course_id)
    instructor = _validate_instructor_ref(session, payload.instructor_id)
    now = utcnow()
    batch = Batch(
        course_id=course.id,
        instructor_id=instructor.id if instructor else None,
        name=payload.name,
        timing=payload.timing,
        start_date=payload.start_date,
        end_date=payload.end_date,
        capacity=payload.capacity,
        status=payload.status,
        created_at=now,
        updated_at=now,
    )
    session.add(batch)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="batch.create",
        entity_type="batch",
        entity_id=batch.id,
        details={"course_id": str(course.id), "name": batch.name},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(batch)
    return serialize_batch(batch, course=course, instructor=instructor, enrolled_count=0)


def update_batch(
    session: Session,
    batch_id: uuid.UUID,
    payload: BatchUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> BatchResponse:
    batch = get_batch_or_404(session, batch_id)
    updated_fields = set(payload.model_fields_set)

    if "course_id" in updated_fields and payload.course_id is not None:
        get_course_or_404(session, payload.course_id)
        batch.course_id = payload.course_id
    if "instructor_id" in updated_fields:
        _validate_instructor_ref(session, payload.instructor_id)
        batch.instructor_id = payload.instructor_id

    for field_name in ("name", "timing", "start_date", "end_date", "capacity", "status"):
        if field_name in updated_fields:
            val = getattr(payload, field_name)
            if val is None and field_name in {"name", "timing", "capacity", "status"}:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Field '{field_name}' cannot be null.",
                )
            setattr(batch, field_name, val)

    if batch.start_date and batch.end_date and batch.end_date < batch.start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Batch end date cannot be earlier than start date.",
        )

    batch.updated_at = utcnow()
    session.add(batch)
    record_audit_log(
        session,
        actor=actor,
        action="batch.update",
        entity_type="batch",
        entity_id=batch.id,
        details={"updated_fields": sorted(updated_fields)},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(batch)

    course = session.get(Course, batch.course_id)
    instructor = session.get(Instructor, batch.instructor_id) if batch.instructor_id else None
    enrolled_count = _batch_enrolled_counts(session, [batch.id]).get(batch.id, 0)
    return serialize_batch(batch, course=course, instructor=instructor, enrolled_count=enrolled_count)


def soft_delete_batch(
    session: Session,
    batch_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    batch = get_batch_or_404(session, batch_id)
    now = utcnow()
    batch.deleted_at = now
    batch.status = "cancelled"
    batch.updated_at = now
    session.add(batch)

    linked = session.exec(
        select(Enrollment).where(Enrollment.batch_id == batch.id, Enrollment.deleted_at.is_(None))
    ).all()
    for enrollment in linked:
        enrollment.batch_id = None
        enrollment.updated_at = now
        session.add(enrollment)

    record_audit_log(
        session,
        actor=actor,
        action="batch.delete",
        entity_type="batch",
        entity_id=batch.id,
        details={"name": batch.name, "detached_enrollments": len(linked)},
        ip_address=ip_address,
    )
    session.commit()
    return {
        "id": str(batch.id),
        "deleted_at": now.isoformat(),
        "detached_enrollments": len(linked),
    }


# ---------------------------------------------------------------------------
# Enrollments (Student Application + Admin Approval/Batch Assignment)
# ---------------------------------------------------------------------------


def _serialize_enrollments_batch(
    session: Session,
    enrollments: list[Enrollment],
) -> list[EnrollmentResponse]:
    if not enrollments:
        return []

    student_ids = list({e.student_id for e in enrollments})
    course_ids = list({e.course_id for e in enrollments})
    batch_ids = list({e.batch_id for e in enrollments if e.batch_id is not None})

    students = session.exec(select(Student).where(Student.id.in_(student_ids))).all()
    students_map = {s.id: s for s in students}
    user_ids = list({s.user_id for s in students})
    users_map = (
        {u.id: u for u in session.exec(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )
    courses_map = {
        c.id: c for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()
    }
    batches_map = (
        {b.id: b for b in session.exec(select(Batch).where(Batch.id.in_(batch_ids))).all()}
        if batch_ids
        else {}
    )
    inst_ids = list({b.instructor_id for b in batches_map.values() if b.instructor_id is not None})
    inst_map = _load_instructors_map(session, inst_ids)

    items: list[EnrollmentResponse] = []
    for enr in enrollments:
        stu = students_map.get(enr.student_id)
        usr = users_map.get(stu.user_id) if stu else None
        course = courses_map.get(enr.course_id)
        batch = batches_map.get(enr.batch_id) if enr.batch_id else None
        inst = inst_map.get(batch.instructor_id) if batch and batch.instructor_id else None

        course_summary = EnrollmentCourseSummary(
            id=course.id if course else enr.course_id,
            title=course.title if course else "Archived Course",
            slug=course.slug if course else "",
            category=course.category if course else "General",
            level=course.level if course else "beginner",
            duration=course.duration if course else "",
            fee=float(course.fee) if course else 0.0,
            currency=course.currency if course else "PKR",
            thumbnail_url=course.thumbnail_url if course else None,
            start_date=course.start_date if course else None,
        )
        batch_summary = (
            BatchSummary(
                id=batch.id,
                name=batch.name,
                timing=batch.timing,
                start_date=batch.start_date,
                end_date=batch.end_date,
                status=batch.status,  # type: ignore[arg-type]
                instructor_name=inst.full_name if inst and inst.deleted_at is None else None,
            )
            if batch and batch.deleted_at is None
            else None
        )
        items.append(
            EnrollmentResponse(
                id=enr.id,
                student_id=enr.student_id,
                student_name=usr.name if usr else "Student",
                student_email=usr.email if usr else "unknown@aivontech.com",
                enrollment_code=stu.enrollment_code if stu else "",
                course_id=enr.course_id,
                course=course_summary,
                batch_id=batch.id if batch and batch.deleted_at is None else None,
                batch=batch_summary,
                status=enr.status,  # type: ignore[arg-type]
                progress_percent=enr.progress_percent,
                application_notes=enr.application_notes,
                admin_notes=enr.admin_notes,
                applied_at=enr.applied_at,
                approved_at=enr.approved_at,
                completed_at=enr.completed_at,
                created_at=enr.created_at,
                updated_at=enr.updated_at,
            )
        )
    return items


def apply_for_course_enrollment(
    session: Session,
    *,
    user: User,
    student: Student,
    payload: EnrollmentApplyRequest,
    ip_address: str | None = None,
) -> EnrollmentResponse:
    """Apply the authenticated student to an ACTIVE course, preventing duplicate active enrollments."""
    if student.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    course = get_course_or_404(session, payload.course_id, active_only=True)

    # Guard existing non-dropped enrollment for this (student, course)
    existing = session.exec(
        select(Enrollment).where(
            Enrollment.student_id == student.id,
            Enrollment.course_id == course.id,
            Enrollment.deleted_at.is_(None),
            Enrollment.status != "dropped",
        )
    ).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have an active or pending enrollment for this course.",
        )

    enrolled_count = _active_enrollment_counts(session, [course.id]).get(course.id, 0)
    if enrolled_count >= course.total_seats:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No seats remaining in this course.",
        )

    batch_id: uuid.UUID | None = None
    if payload.batch_id is not None:
        batch = get_batch_or_404(session, payload.batch_id)
        if batch.course_id != course.id or batch.status == "cancelled":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected batch does not belong to this active course.",
            )
        batch_enrolled = _batch_enrolled_counts(session, [batch.id]).get(batch.id, 0)
        if batch_enrolled >= batch.capacity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected batch is already at full capacity.",
            )
        batch_id = batch.id

    now = utcnow()
    enrollment = Enrollment(
        student_id=student.id,
        course_id=course.id,
        batch_id=batch_id,
        status="applied",
        progress_percent=0,
        application_notes=payload.application_notes,
        applied_at=now,
        created_at=now,
        updated_at=now,
    )
    session.add(enrollment)
    try:
        session.flush()
        record_audit_log(
            session,
            actor=user,
            action="enrollment.apply",
            entity_type="enrollment",
            entity_id=enrollment.id,
            details={"course_id": str(course.id), "student_id": str(student.id)},
            ip_address=ip_address,
        )
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have an active or pending enrollment for this course.",
        ) from exc

    session.refresh(enrollment)
    return _serialize_enrollments_batch(session, [enrollment])[0]


def list_student_enrollments(
    session: Session,
    *,
    student: Student,
) -> list[EnrollmentResponse]:
    """Return all non-deleted enrollments belonging strictly to the authenticated student."""
    rows = session.exec(
        select(Enrollment)
        .where(Enrollment.student_id == student.id, Enrollment.deleted_at.is_(None))
        .order_by(Enrollment.created_at.desc())
    ).all()
    return _serialize_enrollments_batch(session, rows)


def get_student_enrollment_or_404(
    session: Session,
    *,
    student: Student,
    enrollment_id: uuid.UUID,
) -> EnrollmentResponse:
    enr = session.exec(
        select(Enrollment).where(
            Enrollment.id == enrollment_id,
            Enrollment.student_id == student.id,
            Enrollment.deleted_at.is_(None),
        )
    ).first()
    if enr is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found.")
    return _serialize_enrollments_batch(session, [enr])[0]


def list_admin_enrollments(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 15,
    search: str | None = None,
    course_id: uuid.UUID | None = None,
    batch_id: uuid.UUID | None = None,
    student_id: uuid.UUID | None = None,
    status_filter: str | None = None,
) -> EnrollmentListData:
    filters = [Enrollment.deleted_at.is_(None)]
    if course_id is not None:
        filters.append(Enrollment.course_id == course_id)
    if batch_id is not None:
        filters.append(Enrollment.batch_id == batch_id)
    if student_id is not None:
        filters.append(Enrollment.student_id == student_id)
    if status_filter and status_filter.strip():
        filters.append(Enrollment.status == status_filter.strip().lower())

    if search and search.strip():
        q = f"%{search.strip()}%"
        matching_student_ids = session.exec(
            select(Student.id)
            .join(User, User.id == Student.user_id)
            .where(
                or_(
                    User.name.ilike(q),
                    User.email.ilike(q),
                    Student.enrollment_code.ilike(q),
                )
            )
        ).all()
        matching_course_ids = session.exec(
            select(Course.id).where(Course.title.ilike(q))
        ).all()
        filters.append(
            or_(
                Enrollment.student_id.in_(matching_student_ids or [uuid.UUID(int=0)]),
                Enrollment.course_id.in_(matching_course_ids or [uuid.UUID(int=0)]),
            )
        )

    total = session.exec(select(func.count(Enrollment.id)).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(Enrollment)
        .where(*filters)
        .order_by(Enrollment.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    status_rows = session.exec(
        select(Enrollment.status, func.count(Enrollment.id))
        .where(Enrollment.deleted_at.is_(None))
        .group_by(Enrollment.status)
    ).all()
    status_counts = {st: int(cnt) for st, cnt in status_rows}

    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return EnrollmentListData(
        items=_serialize_enrollments_batch(session, rows),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        status_counts=status_counts,
    )


def update_admin_enrollment(
    session: Session,
    enrollment_id: uuid.UUID,
    payload: AdminEnrollmentUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> EnrollmentResponse:
    enr = session.exec(
        select(Enrollment).where(Enrollment.id == enrollment_id, Enrollment.deleted_at.is_(None))
    ).first()
    if enr is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found.")

    updated_fields = set(payload.model_fields_set)
    now = utcnow()

    if "batch_id" in updated_fields:
        if payload.batch_id is None:
            enr.batch_id = None
        else:
            batch = get_batch_or_404(session, payload.batch_id)
            if batch.course_id != enr.course_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assigned batch must belong to the same course as the enrollment.",
                )
            if enr.batch_id != batch.id:
                batch_enrolled = _batch_enrolled_counts(session, [batch.id]).get(batch.id, 0)
                if batch_enrolled >= batch.capacity:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Selected batch is already at full capacity.",
                    )
            enr.batch_id = batch.id

    if "status" in updated_fields and payload.status is not None:
        enr.status = payload.status
        if payload.status in {"approved", "active"} and enr.approved_at is None:
            enr.approved_at = now
        if payload.status == "completed":
            if enr.completed_at is None:
                enr.completed_at = now
            if "progress_percent" not in updated_fields:
                enr.progress_percent = 100

    if "progress_percent" in updated_fields and payload.progress_percent is not None:
        enr.progress_percent = payload.progress_percent
    if "admin_notes" in updated_fields:
        enr.admin_notes = payload.admin_notes

    enr.updated_at = now
    session.add(enr)
    try:
        session.flush()
        record_audit_log(
            session,
            actor=actor,
            action="enrollment.admin_update",
            entity_type="enrollment",
            entity_id=enr.id,
            details={
                "status": enr.status,
                "batch_id": str(enr.batch_id) if enr.batch_id else None,
                "progress_percent": enr.progress_percent,
            },
            ip_address=ip_address,
        )
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate active enrollment conflict for this student and course.",
        ) from exc

    session.refresh(enr)
    return _serialize_enrollments_batch(session, [enr])[0]


# ---------------------------------------------------------------------------
# Admin Students Directory + Toggle Active + CSV Export
# ---------------------------------------------------------------------------


def _serialize_admin_students(
    session: Session,
    pairs: list[tuple[Student, User]],
) -> list[StudentProfileResponse]:
    if not pairs:
        return []
    stu_ids = [s.id for s, _ in pairs]
    enr_rows = session.exec(
        select(Enrollment.student_id, Enrollment.status).where(
            Enrollment.student_id.in_(stu_ids),
            Enrollment.deleted_at.is_(None),
        )
    ).all()
    counts: dict[uuid.UUID, dict[str, int]] = {}
    for sid, st in enr_rows:
        bucket = counts.setdefault(sid, {"total": 0, "active": 0, "completed": 0})
        if st != "dropped":
            bucket["total"] += 1
        if st in {"approved", "active"}:
            bucket["active"] += 1
        if st == "completed":
            bucket["completed"] += 1

    return [
        StudentProfileResponse(
            id=stu.id,
            user_id=usr.id,
            enrollment_code=stu.enrollment_code,
            name=usr.name,
            email=usr.email,
            phone=stu.phone,
            city=stu.city,
            education=stu.education,
            guardian_name=stu.guardian_name,
            guardian_phone=stu.guardian_phone,
            date_of_birth=stu.date_of_birth,
            bio=stu.bio,
            is_active=stu.is_active and usr.is_active,
            enrollments_count=counts.get(stu.id, {}).get("total", 0),
            active_courses_count=counts.get(stu.id, {}).get("active", 0),
            completed_courses_count=counts.get(stu.id, {}).get("completed", 0),
            created_at=stu.created_at,
            updated_at=stu.updated_at,
        )
        for stu, usr in pairs
    ]


def list_admin_students(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    is_active: bool | None = None,
) -> AdminStudentListData:
    filters: list[Any] = [Student.deleted_at.is_(None)]
    if search and search.strip():
        q = f"%{search.strip()}%"
        filters.append(
            or_(
                User.name.ilike(q),
                User.email.ilike(q),
                Student.enrollment_code.ilike(q),
                Student.city.ilike(q),
                Student.phone.ilike(q),
            )
        )
    if is_active is not None:
        filters.append(Student.is_active == is_active)

    total = session.exec(
        select(func.count(Student.id)).join(User, User.id == Student.user_id).where(*filters)
    ).one()
    offset = (page - 1) * page_size
    pairs = session.exec(
        select(Student, User)
        .join(User, User.id == Student.user_id)
        .where(*filters)
        .order_by(Student.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return AdminStudentListData(
        items=_serialize_admin_students(session, list(pairs)),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def update_admin_student(
    session: Session,
    student_id: uuid.UUID,
    payload: AdminStudentUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> StudentProfileResponse:
    stu = session.exec(
        select(Student).where(Student.id == student_id, Student.deleted_at.is_(None))
    ).first()
    if stu is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    usr = session.get(User, stu.user_id)
    if usr is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student user account missing.")

    now = utcnow()
    updated_fields = set(payload.model_fields_set)
    if "name" in updated_fields and payload.name:
        usr.name = payload.name
        usr.updated_at = now
        session.add(usr)

    for field_name in (
        "phone",
        "city",
        "education",
        "guardian_name",
        "guardian_phone",
        "date_of_birth",
        "bio",
        "is_active",
    ):
        if field_name in updated_fields:
            setattr(stu, field_name, getattr(payload, field_name))

    stu.updated_at = now
    session.add(stu)
    record_audit_log(
        session,
        actor=actor,
        action="student.admin_update",
        entity_type="student",
        entity_id=stu.id,
        details={"updated_fields": sorted(updated_fields)},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(stu)
    session.refresh(usr)
    return _serialize_admin_students(session, [(stu, usr)])[0]


def export_students_csv(session: Session, *, search: str | None = None, is_active: bool | None = None) -> str:
    data = list_admin_students(session, page=1, page_size=5000, search=search, is_active=is_active)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Enrollment Code",
            "Name",
            "Email",
            "Phone",
            "City",
            "Education",
            "Active",
            "Total Enrollments",
            "Active Courses",
            "Completed Courses",
            "Created At",
        ]
    )
    for row in data.items:
        writer.writerow(
            [
                _csv_safe(row.enrollment_code),
                _csv_safe(row.name),
                _csv_safe(row.email),
                _csv_safe(row.phone or ""),
                _csv_safe(row.city or ""),
                _csv_safe(row.education or ""),
                _csv_safe("Yes" if row.is_active else "No"),
                _csv_safe(row.enrollments_count),
                _csv_safe(row.active_courses_count),
                _csv_safe(row.completed_courses_count),
                _csv_safe(row.created_at.isoformat()),
            ]
        )
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Attendance Management (Admin Batch Sheet + Student Self-View)
# ---------------------------------------------------------------------------


def _serialize_attendance_rows(
    session: Session,
    records: list[Attendance],
) -> list[AttendanceRecordResponse]:
    if not records:
        return []
    batch_ids = list({r.batch_id for r in records})
    student_ids = list({r.student_id for r in records})

    batches_map = {b.id: b for b in session.exec(select(Batch).where(Batch.id.in_(batch_ids))).all()}
    course_ids = list({b.course_id for b in batches_map.values()})
    courses_map = (
        {c.id: c for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()}
        if course_ids
        else {}
    )
    students_map = {
        s.id: s for s in session.exec(select(Student).where(Student.id.in_(student_ids))).all()
    }
    user_ids = list({s.user_id for s in students_map.values()})
    users_map = (
        {u.id: u for u in session.exec(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )

    items: list[AttendanceRecordResponse] = []
    for rec in records:
        batch = batches_map.get(rec.batch_id)
        course = courses_map.get(batch.course_id) if batch else None
        stu = students_map.get(rec.student_id)
        usr = users_map.get(stu.user_id) if stu else None
        items.append(
            AttendanceRecordResponse(
                id=rec.id,
                batch_id=rec.batch_id,
                batch_name=batch.name if batch else "Archived Batch",
                course_id=course.id if course else None,
                course_title=course.title if course else "Archived Course",
                student_id=rec.student_id,
                enrollment_code=stu.enrollment_code if stu else "",
                student_name=usr.name if usr else "Student",
                attendance_date=rec.attendance_date,
                status=rec.status,  # type: ignore[arg-type]
                remarks=rec.remarks,
                created_at=rec.created_at,
                updated_at=rec.updated_at,
            )
        )
    return items


def get_admin_attendance_sheet(
    session: Session,
    *,
    batch_id: uuid.UUID,
    attendance_date: date,
) -> AttendanceSheetData:
    """Return batch student roster paired with existing attendance marks for a date."""
    batch = get_batch_or_404(session, batch_id)
    course = session.get(Course, batch.course_id)

    enrollments = session.exec(
        select(Enrollment).where(
            Enrollment.batch_id == batch.id,
            Enrollment.deleted_at.is_(None),
            Enrollment.status.in_(["approved", "active", "completed"]),
        )
    ).all()
    student_ids = [e.student_id for e in enrollments]
    students_map = (
        {
            s.id: s
            for s in session.exec(
                select(Student).where(Student.id.in_(student_ids), Student.deleted_at.is_(None))
            ).all()
        }
        if student_ids
        else {}
    )
    user_ids = [s.user_id for s in students_map.values()]
    users_map = (
        {u.id: u for u in session.exec(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )

    existing_map = {
        rec.student_id: rec
        for rec in session.exec(
            select(Attendance).where(
                Attendance.batch_id == batch.id,
                Attendance.attendance_date == attendance_date,
            )
        ).all()
    }

    rows: list[AttendanceSheetRow] = []
    for enr in enrollments:
        stu = students_map.get(enr.student_id)
        if not stu:
            continue
        usr = users_map.get(stu.user_id)
        existing = existing_map.get(stu.id)
        rows.append(
            AttendanceSheetRow(
                student_id=stu.id,
                enrollment_id=enr.id,
                enrollment_code=stu.enrollment_code,
                student_name=usr.name if usr else "Student",
                student_email=usr.email if usr else "unknown@aivontech.com",
                status=existing.status if existing else None,  # type: ignore[arg-type]
                remarks=existing.remarks if existing else None,
                marked_at=existing.updated_at if existing else None,
            )
        )
    rows.sort(key=lambda r: r.student_name.lower())
    return AttendanceSheetData(
        batch_id=batch.id,
        batch_name=batch.name,
        course_title=course.title if course else "Course",
        attendance_date=attendance_date,
        rows=rows,
    )


def mark_batch_attendance_bulk(
    session: Session,
    payload: AttendanceBulkMarkRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> list[AttendanceRecordResponse]:
    """Upsert attendance records for students in a batch on a given date."""
    batch = get_batch_or_404(session, payload.batch_id)
    now = utcnow()

    target_student_ids = [entry.student_id for entry in payload.entries]
    valid_students = {
        s.id
        for s in session.exec(
            select(Student).where(Student.id.in_(target_student_ids), Student.deleted_at.is_(None))
        ).all()
    }
    enrollments_map = {
        e.student_id: e.id
        for e in session.exec(
            select(Enrollment).where(
                Enrollment.course_id == batch.course_id,
                Enrollment.student_id.in_(target_student_ids),
                Enrollment.deleted_at.is_(None),
                Enrollment.status != "dropped",
            )
        ).all()
    }
    existing_map = {
        rec.student_id: rec
        for rec in session.exec(
            select(Attendance).where(
                Attendance.batch_id == batch.id,
                Attendance.attendance_date == payload.attendance_date,
                Attendance.student_id.in_(target_student_ids),
            )
        ).all()
    }

    saved: list[Attendance] = []
    for entry in payload.entries:
        if entry.student_id not in valid_students:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Student {entry.student_id} not found.",
            )
        rec = existing_map.get(entry.student_id)
        if rec is None:
            rec = Attendance(
                batch_id=batch.id,
                student_id=entry.student_id,
                enrollment_id=enrollments_map.get(entry.student_id),
                attendance_date=payload.attendance_date,
                status=entry.status,
                remarks=entry.remarks,
                marked_by_id=actor.id,
                created_at=now,
                updated_at=now,
            )
        else:
            rec.status = entry.status
            rec.remarks = entry.remarks
            rec.marked_by_id = actor.id
            rec.updated_at = now
            if rec.enrollment_id is None:
                rec.enrollment_id = enrollments_map.get(entry.student_id)
        session.add(rec)
        saved.append(rec)

    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="attendance.bulk_mark",
        entity_type="attendance",
        entity_id=batch.id,
        details={
            "batch_id": str(batch.id),
            "attendance_date": payload.attendance_date.isoformat(),
            "count": len(saved),
        },
        ip_address=ip_address,
    )
    session.commit()
    for rec in saved:
        session.refresh(rec)
    return _serialize_attendance_rows(session, saved)


def list_admin_attendance(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    batch_id: uuid.UUID | None = None,
    student_id: uuid.UUID | None = None,
    status_filter: str | None = None,
    attendance_date: date | None = None,
) -> AttendanceListData:
    filters: list[Any] = []
    if batch_id is not None:
        filters.append(Attendance.batch_id == batch_id)
    if student_id is not None:
        filters.append(Attendance.student_id == student_id)
    if status_filter and status_filter.strip():
        filters.append(Attendance.status == status_filter.strip().lower())
    if attendance_date is not None:
        filters.append(Attendance.attendance_date == attendance_date)

    total = session.exec(select(func.count(Attendance.id)).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(Attendance)
        .where(*filters)
        .order_by(Attendance.attendance_date.desc(), Attendance.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return AttendanceListData(
        items=_serialize_attendance_rows(session, list(rows)),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_student_attendance_summary(
    session: Session,
    *,
    student: Student,
    batch_id: uuid.UUID | None = None,
) -> StudentAttendanceSummary:
    """Return attendance summary & records strictly for the authenticated student."""
    filters: list[Any] = [Attendance.student_id == student.id]
    if batch_id is not None:
        filters.append(Attendance.batch_id == batch_id)
    rows = session.exec(
        select(Attendance).where(*filters).order_by(Attendance.attendance_date.desc())
    ).all()

    total_classes = len(rows)
    present_count = sum(1 for r in rows if r.status == "present")
    late_count = sum(1 for r in rows if r.status == "late")
    absent_count = sum(1 for r in rows if r.status == "absent")
    excused_count = sum(1 for r in rows if r.status == "excused")
    effective_present = present_count + late_count
    pct = round((effective_present / total_classes) * 100.0, 1) if total_classes > 0 else 0.0

    return StudentAttendanceSummary(
        total_classes=total_classes,
        present_count=present_count,
        late_count=late_count,
        absent_count=absent_count,
        excused_count=excused_count,
        attendance_percentage=pct,
        records=_serialize_attendance_rows(session, list(rows)),
    )


# ---------------------------------------------------------------------------
# Results / Marks Management
# ---------------------------------------------------------------------------


def _compute_grade(marks_obtained: Decimal, max_marks: Decimal) -> str:
    if max_marks <= Decimal("0"):
        return "N/A"
    pct = (marks_obtained / max_marks) * Decimal("100")
    if pct >= Decimal("90"):
        return "A+"
    if pct >= Decimal("80"):
        return "A"
    if pct >= Decimal("70"):
        return "B"
    if pct >= Decimal("60"):
        return "C"
    if pct >= Decimal("50"):
        return "D"
    return "F"


def _serialize_results(session: Session, rows: list[Result]) -> list[ResultResponse]:
    if not rows:
        return []
    student_ids = list({r.student_id for r in rows})
    course_ids = list({r.course_id for r in rows})

    students_map = {
        s.id: s for s in session.exec(select(Student).where(Student.id.in_(student_ids))).all()
    }
    user_ids = list({s.user_id for s in students_map.values()})
    users_map = (
        {u.id: u for u in session.exec(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )
    courses_map = {
        c.id: c for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()
    }

    items: list[ResultResponse] = []
    for res in rows:
        stu = students_map.get(res.student_id)
        usr = users_map.get(stu.user_id) if stu else None
        course = courses_map.get(res.course_id)
        pct = (
            round((float(res.marks_obtained) / float(res.max_marks)) * 100.0, 1)
            if float(res.max_marks) > 0
            else 0.0
        )
        items.append(
            ResultResponse(
                id=res.id,
                student_id=res.student_id,
                enrollment_code=stu.enrollment_code if stu else "",
                student_name=usr.name if usr else "Student",
                course_id=res.course_id,
                course_title=course.title if course else "Archived Course",
                course_slug=course.slug if course else "",
                enrollment_id=res.enrollment_id,
                assessment_title=res.assessment_title,
                assessment_type=res.assessment_type,  # type: ignore[arg-type]
                marks_obtained=float(res.marks_obtained),
                max_marks=float(res.max_marks),
                percentage=pct,
                grade=res.grade,
                remarks=res.remarks,
                evaluated_at=res.evaluated_at,
                created_at=res.created_at,
                updated_at=res.updated_at,
            )
        )
    return items


def list_admin_results(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    assessment_type: str | None = None,
) -> ResultListData:
    filters: list[Any] = [Result.deleted_at.is_(None)]
    if student_id is not None:
        filters.append(Result.student_id == student_id)
    if course_id is not None:
        filters.append(Result.course_id == course_id)
    if assessment_type and assessment_type.strip():
        filters.append(Result.assessment_type == assessment_type.strip().lower())
    if search and search.strip():
        q = f"%{search.strip()}%"
        matching_students = session.exec(
            select(Student.id)
            .join(User, User.id == Student.user_id)
            .where(or_(User.name.ilike(q), Student.enrollment_code.ilike(q)))
        ).all()
        matching_courses = session.exec(select(Course.id).where(Course.title.ilike(q))).all()
        filters.append(
            or_(
                Result.assessment_title.ilike(q),
                Result.student_id.in_(matching_students or [uuid.UUID(int=0)]),
                Result.course_id.in_(matching_courses or [uuid.UUID(int=0)]),
            )
        )

    total = session.exec(select(func.count(Result.id)).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(Result).where(*filters).order_by(Result.evaluated_at.desc()).offset(offset).limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return ResultListData(
        items=_serialize_results(session, list(rows)),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def create_result(
    session: Session,
    payload: ResultCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> ResultResponse:
    stu = session.exec(
        select(Student).where(Student.id == payload.student_id, Student.deleted_at.is_(None))
    ).first()
    if stu is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    get_course_or_404(session, payload.course_id)

    enr_id = payload.enrollment_id
    if enr_id is None:
        enr = session.exec(
            select(Enrollment).where(
                Enrollment.student_id == stu.id,
                Enrollment.course_id == payload.course_id,
                Enrollment.deleted_at.is_(None),
                Enrollment.status != "dropped",
            )
        ).first()
        enr_id = enr.id if enr else None

    now = utcnow()
    grade = payload.grade or _compute_grade(payload.marks_obtained, payload.max_marks)
    rec = Result(
        student_id=stu.id,
        course_id=payload.course_id,
        enrollment_id=enr_id,
        assessment_title=payload.assessment_title,
        assessment_type=payload.assessment_type,
        marks_obtained=payload.marks_obtained,
        max_marks=payload.max_marks,
        grade=grade,
        remarks=payload.remarks,
        evaluated_by_id=actor.id,
        evaluated_at=now,
        created_at=now,
        updated_at=now,
    )
    session.add(rec)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="result.create",
        entity_type="result",
        entity_id=rec.id,
        details={
            "student_id": str(stu.id),
            "course_id": str(payload.course_id),
            "marks_obtained": str(rec.marks_obtained),
            "max_marks": str(rec.max_marks),
        },
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(rec)
    return _serialize_results(session, [rec])[0]


def update_result(
    session: Session,
    result_id: uuid.UUID,
    payload: ResultUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> ResultResponse:
    rec = session.exec(
        select(Result).where(Result.id == result_id, Result.deleted_at.is_(None))
    ).first()
    if rec is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result record not found.")

    updated_fields = set(payload.model_fields_set)
    for field_name in ("assessment_title", "assessment_type", "marks_obtained", "max_marks", "grade", "remarks"):
        if field_name in updated_fields:
            val = getattr(payload, field_name)
            if val is None and field_name in {"assessment_title", "assessment_type", "marks_obtained", "max_marks"}:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Field '{field_name}' cannot be null.",
                )
            setattr(rec, field_name, val)

    if rec.marks_obtained > rec.max_marks:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Marks obtained cannot exceed maximum marks.",
        )

    if ("marks_obtained" in updated_fields or "max_marks" in updated_fields) and "grade" not in updated_fields:
        rec.grade = _compute_grade(rec.marks_obtained, rec.max_marks)

    rec.updated_at = utcnow()
    session.add(rec)
    record_audit_log(
        session,
        actor=actor,
        action="result.update",
        entity_type="result",
        entity_id=rec.id,
        details={"updated_fields": sorted(updated_fields)},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(rec)
    return _serialize_results(session, [rec])[0]


def soft_delete_result(
    session: Session,
    result_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    rec = session.exec(
        select(Result).where(Result.id == result_id, Result.deleted_at.is_(None))
    ).first()
    if rec is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result record not found.")
    now = utcnow()
    rec.deleted_at = now
    rec.updated_at = now
    session.add(rec)
    record_audit_log(
        session,
        actor=actor,
        action="result.delete",
        entity_type="result",
        entity_id=rec.id,
        details={"assessment_title": rec.assessment_title},
        ip_address=ip_address,
    )
    session.commit()
    return {"id": str(rec.id), "deleted_at": now.isoformat()}


def list_student_results(
    session: Session,
    *,
    student: Student,
    course_id: uuid.UUID | None = None,
) -> list[ResultResponse]:
    """Return assessment results strictly belonging to the authenticated student."""
    filters: list[Any] = [Result.student_id == student.id, Result.deleted_at.is_(None)]
    if course_id is not None:
        filters.append(Result.course_id == course_id)
    rows = session.exec(
        select(Result).where(*filters).order_by(Result.evaluated_at.desc())
    ).all()
    return _serialize_results(session, list(rows))


# ---------------------------------------------------------------------------
# Fees Management (Status strictly auto-calculated from total_amount & paid_amount)
# ---------------------------------------------------------------------------


def _serialize_fees(session: Session, rows: list[Fee]) -> list[FeeResponse]:
    if not rows:
        return []
    student_ids = list({f.student_id for f in rows})
    course_ids = list({f.course_id for f in rows})
    students_map = {
        s.id: s for s in session.exec(select(Student).where(Student.id.in_(student_ids))).all()
    }
    user_ids = list({s.user_id for s in students_map.values()})
    users_map = (
        {u.id: u for u in session.exec(select(User).where(User.id.in_(user_ids))).all()}
        if user_ids
        else {}
    )
    courses_map = {
        c.id: c for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()
    }

    items: list[FeeResponse] = []
    for fee in rows:
        stu = students_map.get(fee.student_id)
        usr = users_map.get(stu.user_id) if stu else None
        course = courses_map.get(fee.course_id)
        total_f = float(fee.total_amount)
        paid_f = float(fee.paid_amount)
        pending_f = max(0.0, round(total_f - paid_f, 2))
        items.append(
            FeeResponse(
                id=fee.id,
                student_id=fee.student_id,
                enrollment_code=stu.enrollment_code if stu else "",
                student_name=usr.name if usr else "Student",
                student_email=usr.email if usr else "unknown@aivontech.com",
                course_id=fee.course_id,
                course_title=course.title if course else "Archived Course",
                course_slug=course.slug if course else "",
                enrollment_id=fee.enrollment_id,
                total_amount=total_f,
                paid_amount=paid_f,
                pending_amount=pending_f,
                currency=fee.currency,
                status=fee.status,  # type: ignore[arg-type]
                due_date=fee.due_date,
                paid_at=fee.paid_at,
                payment_method=fee.payment_method,
                reference_number=fee.reference_number,
                notes=fee.notes,
                created_at=fee.created_at,
                updated_at=fee.updated_at,
            )
        )
    return items


def _compute_fee_summary(rows: list[Fee]) -> FeeSummaryTotals:
    total_billed = sum(float(r.total_amount) for r in rows)
    total_collected = sum(float(r.paid_amount) for r in rows)
    total_pending = max(0.0, round(total_billed - total_collected, 2))
    counts = {"pending": 0, "partial": 0, "paid": 0}
    for r in rows:
        counts[r.status] = counts.get(r.status, 0) + 1
    return FeeSummaryTotals(
        total_billed=round(total_billed, 2),
        total_collected=round(total_collected, 2),
        total_pending=total_pending,
        counts_by_status=counts,
    )


def list_admin_fees(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    status_filter: str | None = None,
) -> FeeListData:
    filters: list[Any] = [Fee.deleted_at.is_(None)]
    if student_id is not None:
        filters.append(Fee.student_id == student_id)
    if course_id is not None:
        filters.append(Fee.course_id == course_id)
    if status_filter and status_filter.strip():
        filters.append(Fee.status == status_filter.strip().lower())
    if search and search.strip():
        q = f"%{search.strip()}%"
        matching_students = session.exec(
            select(Student.id)
            .join(User, User.id == Student.user_id)
            .where(or_(User.name.ilike(q), User.email.ilike(q), Student.enrollment_code.ilike(q)))
        ).all()
        matching_courses = session.exec(select(Course.id).where(Course.title.ilike(q))).all()
        filters.append(
            or_(
                Fee.reference_number.ilike(q),
                Fee.student_id.in_(matching_students or [uuid.UUID(int=0)]),
                Fee.course_id.in_(matching_courses or [uuid.UUID(int=0)]),
            )
        )

    all_matching_for_summary = session.exec(select(Fee).where(Fee.deleted_at.is_(None))).all()
    summary = _compute_fee_summary(list(all_matching_for_summary))

    total = session.exec(select(func.count(Fee.id)).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(Fee).where(*filters).order_by(Fee.created_at.desc()).offset(offset).limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return FeeListData(
        items=_serialize_fees(session, list(rows)),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        summary=summary,
    )


def create_fee(
    session: Session,
    payload: FeeCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> FeeResponse:
    stu = session.exec(
        select(Student).where(Student.id == payload.student_id, Student.deleted_at.is_(None))
    ).first()
    if stu is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    get_course_or_404(session, payload.course_id)

    enr_id = payload.enrollment_id
    if enr_id is None:
        enr = session.exec(
            select(Enrollment).where(
                Enrollment.student_id == stu.id,
                Enrollment.course_id == payload.course_id,
                Enrollment.deleted_at.is_(None),
                Enrollment.status != "dropped",
            )
        ).first()
        enr_id = enr.id if enr else None

    now = utcnow()
    fee = Fee(
        student_id=stu.id,
        course_id=payload.course_id,
        enrollment_id=enr_id,
        total_amount=payload.total_amount,
        paid_amount=payload.paid_amount,
        currency=payload.currency,
        due_date=payload.due_date,
        payment_method=payload.payment_method,
        reference_number=payload.reference_number,
        notes=payload.notes,
        recorded_by_id=actor.id,
        created_at=now,
        updated_at=now,
    )
    fee.sync_status()
    session.add(fee)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="fee.create",
        entity_type="fee",
        entity_id=fee.id,
        details={
            "student_id": str(stu.id),
            "course_id": str(payload.course_id),
            "total_amount": str(fee.total_amount),
            "paid_amount": str(fee.paid_amount),
            "status": fee.status,
        },
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(fee)
    return _serialize_fees(session, [fee])[0]


def update_fee(
    session: Session,
    fee_id: uuid.UUID,
    payload: FeeUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> FeeResponse:
    fee = session.exec(select(Fee).where(Fee.id == fee_id, Fee.deleted_at.is_(None))).first()
    if fee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fee record not found.")

    updated_fields = set(payload.model_fields_set)
    for field_name in (
        "total_amount",
        "paid_amount",
        "currency",
        "due_date",
        "payment_method",
        "reference_number",
        "notes",
    ):
        if field_name in updated_fields:
            val = getattr(payload, field_name)
            if val is None and field_name in {"total_amount", "paid_amount", "currency"}:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Field '{field_name}' cannot be null.",
                )
            setattr(fee, field_name, val)

    if fee.paid_amount > fee.total_amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Paid amount cannot exceed total fee amount.",
        )

    fee.sync_status()
    if fee.status != "paid":
        fee.paid_at = None
    fee.recorded_by_id = actor.id
    fee.updated_at = utcnow()
    session.add(fee)
    record_audit_log(
        session,
        actor=actor,
        action="fee.update",
        entity_type="fee",
        entity_id=fee.id,
        details={"status": fee.status, "paid_amount": str(fee.paid_amount), "total_amount": str(fee.total_amount)},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(fee)
    return _serialize_fees(session, [fee])[0]


def record_fee_payment(
    session: Session,
    fee_id: uuid.UUID,
    payload: FeePaymentRecordRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> FeeResponse:
    fee = session.exec(select(Fee).where(Fee.id == fee_id, Fee.deleted_at.is_(None))).first()
    if fee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fee record not found.")

    new_paid = Decimal(str(fee.paid_amount)) + Decimal(str(payload.amount))
    if new_paid > Decimal(str(fee.total_amount)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment exceeds remaining pending fee balance.",
        )

    fee.paid_amount = new_paid
    if payload.payment_method:
        fee.payment_method = payload.payment_method
    if payload.reference_number:
        fee.reference_number = payload.reference_number
    if payload.notes:
        fee.notes = payload.notes
    fee.recorded_by_id = actor.id
    fee.updated_at = utcnow()
    fee.sync_status()

    session.add(fee)
    record_audit_log(
        session,
        actor=actor,
        action="fee.payment_record",
        entity_type="fee",
        entity_id=fee.id,
        details={
            "payment_amount": str(payload.amount),
            "new_paid_amount": str(fee.paid_amount),
            "status": fee.status,
        },
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(fee)
    return _serialize_fees(session, [fee])[0]


def soft_delete_fee(
    session: Session,
    fee_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    fee = session.exec(select(Fee).where(Fee.id == fee_id, Fee.deleted_at.is_(None))).first()
    if fee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fee record not found.")
    now = utcnow()
    fee.deleted_at = now
    fee.updated_at = now
    session.add(fee)
    record_audit_log(
        session,
        actor=actor,
        action="fee.delete",
        entity_type="fee",
        entity_id=fee.id,
        details={"student_id": str(fee.student_id), "total_amount": str(fee.total_amount)},
        ip_address=ip_address,
    )
    session.commit()
    return {"id": str(fee.id), "deleted_at": now.isoformat()}


def list_student_fees(
    session: Session,
    *,
    student: Student,
) -> StudentFeesSummaryData:
    """Return fee ledger and auto-calculated balance summary strictly for authenticated student."""
    rows = session.exec(
        select(Fee).where(Fee.student_id == student.id, Fee.deleted_at.is_(None)).order_by(Fee.created_at.desc())
    ).all()
    return StudentFeesSummaryData(
        summary=_compute_fee_summary(list(rows)),
        items=_serialize_fees(session, list(rows)),
    )


# ---------------------------------------------------------------------------
# Module 7: Announcements, Certificates & Public Certificate Verification
# ---------------------------------------------------------------------------


def _serialize_announcements(
    session: Session,
    rows: list[Announcement],
) -> list[AnnouncementResponse]:
    if not rows:
        return []
    course_ids = {r.course_id for r in rows if r.course_id is not None}
    courses = (
        {
            c.id: c
            for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()
        }
        if course_ids
        else {}
    )
    items: list[AnnouncementResponse] = []
    for r in rows:
        course = courses.get(r.course_id) if r.course_id else None
        items.append(
            AnnouncementResponse(
                id=r.id,
                course_id=r.course_id,
                course_title=course.title if course else None,
                course_slug=course.slug if course else None,
                title=r.title,
                content=r.content,
                priority=r.priority,  # type: ignore[arg-type]
                is_published=r.is_published,
                published_at=r.published_at,
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )
    return items


def list_admin_announcements(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    course_id: uuid.UUID | None = None,
    priority: str | None = None,
    is_published: bool | None = None,
) -> AnnouncementListData:
    filters: list[Any] = [Announcement.deleted_at.is_(None)]
    if search and search.strip():
        like = f"%{search.strip()}%"
        filters.append(or_(Announcement.title.ilike(like), Announcement.content.ilike(like)))
    if course_id is not None:
        filters.append(Announcement.course_id == course_id)
    if priority:
        filters.append(Announcement.priority == priority.strip().lower())
    if is_published is not None:
        filters.append(Announcement.is_published == is_published)

    total = session.exec(select(func.count()).select_from(Announcement).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(Announcement)
        .where(*filters)
        .order_by(Announcement.published_at.desc(), Announcement.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size)) if page_size > 0 else 1
    return AnnouncementListData(
        items=_serialize_announcements(session, list(rows)),
        total=int(total),
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def create_announcement(
    session: Session,
    payload: AnnouncementCreate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> AnnouncementResponse:
    if payload.course_id is not None:
        course = session.exec(
            select(Course).where(Course.id == payload.course_id, Course.deleted_at.is_(None))
        ).first()
        if course is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target course not found.")

    now = utcnow()
    row = Announcement(
        course_id=payload.course_id,
        title=payload.title,
        content=payload.content,
        priority=payload.priority,
        is_published=payload.is_published,
        published_at=payload.published_at or now,
        created_by_id=actor.id,
        created_at=now,
        updated_at=now,
    )
    session.add(row)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="announcement.create",
        entity_type="announcement",
        entity_id=row.id,
        details={"title": row.title, "priority": row.priority, "is_published": row.is_published},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(row)
    return _serialize_announcements(session, [row])[0]


def update_announcement(
    session: Session,
    announcement_id: uuid.UUID,
    payload: AnnouncementUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> AnnouncementResponse:
    row = session.exec(
        select(Announcement).where(Announcement.id == announcement_id, Announcement.deleted_at.is_(None))
    ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Announcement not found.")

    if "course_id" in payload.model_fields_set:
        if payload.course_id is not None:
            course = session.exec(
                select(Course).where(Course.id == payload.course_id, Course.deleted_at.is_(None))
            ).first()
            if course is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target course not found.")
        row.course_id = payload.course_id

    if payload.title is not None:
        row.title = payload.title
    if payload.content is not None:
        row.content = payload.content
    if payload.priority is not None:
        row.priority = payload.priority
    if payload.is_published is not None:
        row.is_published = payload.is_published
    if payload.published_at is not None:
        row.published_at = payload.published_at
    row.updated_at = utcnow()
    session.add(row)
    record_audit_log(
        session,
        actor=actor,
        action="announcement.update",
        entity_type="announcement",
        entity_id=row.id,
        details={"title": row.title, "priority": row.priority, "is_published": row.is_published},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(row)
    return _serialize_announcements(session, [row])[0]


def soft_delete_announcement(
    session: Session,
    announcement_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    row = session.exec(
        select(Announcement).where(Announcement.id == announcement_id, Announcement.deleted_at.is_(None))
    ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Announcement not found.")
    now = utcnow()
    row.deleted_at = now
    row.updated_at = now
    session.add(row)
    record_audit_log(
        session,
        actor=actor,
        action="announcement.delete",
        entity_type="announcement",
        entity_id=row.id,
        details={"title": row.title},
        ip_address=ip_address,
    )
    session.commit()
    return {"id": str(row.id), "deleted_at": now.isoformat()}


def list_student_announcements(
    session: Session,
    *,
    student: Student,
) -> list[AnnouncementResponse]:
    """Return published global notices or notices targeted at courses where student is enrolled."""
    enrolled_course_ids = session.exec(
        select(Enrollment.course_id).where(
            Enrollment.student_id == student.id,
            Enrollment.deleted_at.is_(None),
            Enrollment.status != "dropped",
        )
    ).all()
    course_ids = list({cid for cid in enrolled_course_ids})

    filters: list[Any] = [
        Announcement.deleted_at.is_(None),
        Announcement.is_published == True,  # noqa: E712
    ]
    if course_ids:
        filters.append(or_(Announcement.course_id.is_(None), Announcement.course_id.in_(course_ids)))
    else:
        filters.append(Announcement.course_id.is_(None))

    rows = session.exec(
        select(Announcement)
        .where(*filters)
        .order_by(Announcement.published_at.desc(), Announcement.created_at.desc())
        .limit(50)
    ).all()
    return _serialize_announcements(session, list(rows))


def _serialize_certificates(
    session: Session,
    rows: list[Certificate],
) -> list[CertificateResponse]:
    if not rows:
        return []
    student_ids = {r.student_id for r in rows}
    course_ids = {r.course_id for r in rows}
    students = {
        s.id: s for s in session.exec(select(Student).where(Student.id.in_(student_ids))).all()
    }
    user_ids = {s.user_id for s in students.values()}
    users = {u.id: u for u in session.exec(select(User).where(User.id.in_(user_ids))).all()}
    courses = {
        c.id: c for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()
    }
    items: list[CertificateResponse] = []
    for r in rows:
        stu = students.get(r.student_id)
        usr = users.get(stu.user_id) if stu else None
        course = courses.get(r.course_id)
        items.append(
            CertificateResponse(
                id=r.id,
                student_id=r.student_id,
                enrollment_code=stu.enrollment_code if stu else "",
                student_name=usr.name if usr else "Student",
                student_email=usr.email if usr else "student@aivontech.local",
                course_id=r.course_id,
                course_title=course.title if course else "Course",
                course_slug=course.slug if course else "",
                enrollment_id=r.enrollment_id,
                certificate_number=r.certificate_number,
                verification_code=r.verification_code,
                grade=r.grade,
                issued_at=r.issued_at,
                is_revoked=r.is_revoked,
                revoked_reason=r.revoked_reason,
                verify_path=f"/institute/verify/{r.verification_code}",
                download_path=f"/api/v1/institute/student/certificates/{r.id}/download",
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )
    return items


def _generate_unique_cert_number(session: Session) -> str:
    year = utcnow().year
    for _ in range(12):
        candidate = f"AIV-CERT-{year}-{secrets.token_hex(3).upper()}"
        exists = session.exec(
            select(Certificate.id).where(Certificate.certificate_number == candidate)
        ).first()
        if exists is None:
            return candidate
    return f"AIV-CERT-{year}-{uuid.uuid4().hex[:8].upper()}"


def _generate_unique_verification_code(session: Session) -> str:
    for _ in range(12):
        candidate = f"AIV-VER-{secrets.token_hex(5).upper()}"
        exists = session.exec(
            select(Certificate.id).where(Certificate.verification_code == candidate)
        ).first()
        if exists is None:
            return candidate
    return f"AIV-VER-{uuid.uuid4().hex[:12].upper()}"


def list_admin_certificates(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    course_id: uuid.UUID | None = None,
    is_revoked: bool | None = None,
) -> CertificateListData:
    filters: list[Any] = [Certificate.deleted_at.is_(None)]
    if course_id is not None:
        filters.append(Certificate.course_id == course_id)
    if is_revoked is not None:
        filters.append(Certificate.is_revoked == is_revoked)
    if search and search.strip():
        like = f"%{search.strip()}%"
        matching_students = select(Student.id).join(User, User.id == Student.user_id).where(
            or_(
                User.name.ilike(like),
                User.email.ilike(like),
                Student.enrollment_code.ilike(like),
            )
        )
        filters.append(
            or_(
                Certificate.certificate_number.ilike(like),
                Certificate.verification_code.ilike(like),
                Certificate.student_id.in_(matching_students),
            )
        )

    total = session.exec(select(func.count()).select_from(Certificate).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(Certificate)
        .where(*filters)
        .order_by(Certificate.issued_at.desc(), Certificate.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size)) if page_size > 0 else 1
    return CertificateListData(
        items=_serialize_certificates(session, list(rows)),
        total=int(total),
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def issue_certificate(
    session: Session,
    payload: CertificateIssueRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CertificateResponse:
    enrollment = session.exec(
        select(Enrollment).where(
            Enrollment.id == payload.enrollment_id,
            Enrollment.deleted_at.is_(None),
        )
    ).first()
    if enrollment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found.")
    if enrollment.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Certificates can only be issued for completed enrollments.",
        )

    student = session.exec(
        select(Student).where(Student.id == enrollment.student_id, Student.deleted_at.is_(None))
    ).first()
    course = session.exec(
        select(Course).where(Course.id == enrollment.course_id, Course.deleted_at.is_(None))
    ).first()
    if student is None or course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student or course not found.")

    grade = payload.grade
    if not grade:
        latest_res = session.exec(
            select(Result)
            .where(
                Result.student_id == student.id,
                Result.course_id == course.id,
                Result.deleted_at.is_(None),
            )
            .order_by(Result.evaluated_at.desc())
        ).first()
        grade = latest_res.grade if latest_res else None

    existing = session.exec(
        select(Certificate).where(Certificate.enrollment_id == enrollment.id)
    ).first()
    now = utcnow()
    if existing is not None and existing.deleted_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A certificate has already been issued for this enrollment.",
        )

    if existing is not None:
        existing.deleted_at = None
        existing.is_revoked = False
        existing.revoked_reason = None
        existing.grade = grade
        existing.issued_at = now
        existing.issued_by_id = actor.id
        existing.updated_at = now
        cert = existing
    else:
        cert = Certificate(
            student_id=student.id,
            course_id=course.id,
            enrollment_id=enrollment.id,
            certificate_number=_generate_unique_cert_number(session),
            verification_code=_generate_unique_verification_code(session),
            grade=grade,
            issued_at=now,
            issued_by_id=actor.id,
            is_revoked=False,
            created_at=now,
            updated_at=now,
        )

    session.add(cert)
    session.flush()
    record_audit_log(
        session,
        actor=actor,
        action="certificate.issue",
        entity_type="certificate",
        entity_id=cert.id,
        details={
            "student_id": str(student.id),
            "course_id": str(course.id),
            "enrollment_id": str(enrollment.id),
            "certificate_number": cert.certificate_number,
            "verification_code": cert.verification_code,
        },
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(cert)
    return _serialize_certificates(session, [cert])[0]


def update_certificate_revocation(
    session: Session,
    certificate_id: uuid.UUID,
    payload: CertificateRevokeRequest,
    *,
    actor: User,
    ip_address: str | None = None,
) -> CertificateResponse:
    cert = session.exec(
        select(Certificate).where(Certificate.id == certificate_id, Certificate.deleted_at.is_(None))
    ).first()
    if cert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found.")

    cert.is_revoked = payload.is_revoked
    cert.revoked_reason = payload.revoked_reason if payload.is_revoked else None
    cert.updated_at = utcnow()
    session.add(cert)
    record_audit_log(
        session,
        actor=actor,
        action="certificate.revoke" if payload.is_revoked else "certificate.reinstate",
        entity_type="certificate",
        entity_id=cert.id,
        details={"is_revoked": cert.is_revoked, "revoked_reason": cert.revoked_reason},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(cert)
    return _serialize_certificates(session, [cert])[0]


def soft_delete_certificate(
    session: Session,
    certificate_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    cert = session.exec(
        select(Certificate).where(Certificate.id == certificate_id, Certificate.deleted_at.is_(None))
    ).first()
    if cert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found.")
    now = utcnow()
    cert.deleted_at = now
    cert.updated_at = now
    session.add(cert)
    record_audit_log(
        session,
        actor=actor,
        action="certificate.delete",
        entity_type="certificate",
        entity_id=cert.id,
        details={"certificate_number": cert.certificate_number},
        ip_address=ip_address,
    )
    session.commit()
    return {"id": str(cert.id), "deleted_at": now.isoformat()}


def list_student_certificates(
    session: Session,
    *,
    student: Student,
) -> list[CertificateResponse]:
    """Return certificates strictly owned by the authenticated student."""
    rows = session.exec(
        select(Certificate)
        .where(Certificate.student_id == student.id, Certificate.deleted_at.is_(None))
        .order_by(Certificate.issued_at.desc())
    ).all()
    return _serialize_certificates(session, list(rows))


def download_student_certificate_pdf(
    session: Session,
    *,
    student: Student,
    certificate_id: uuid.UUID,
    frontend_base_url: str,
) -> tuple[bytes, str]:
    """Verify student ownership by student.id before generating downloadable PDF certificate."""
    cert = session.exec(
        select(Certificate).where(
            Certificate.id == certificate_id,
            Certificate.student_id == student.id,
            Certificate.deleted_at.is_(None),
        )
    ).first()
    if cert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found.")
    if cert.is_revoked:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Revoked certificates cannot be downloaded.",
        )

    user = session.get(User, student.user_id)
    course = session.get(Course, cert.course_id)
    verify_url = f"{frontend_base_url.rstrip('/')}/institute/verify/{cert.verification_code}"
    pdf_bytes = generate_certificate_pdf_bytes(
        student_name=user.name if user else "Student",
        enrollment_code=student.enrollment_code,
        course_title=course.title if course else "Course",
        course_category=course.category if course else "General",
        course_duration=course.duration if course else "Program",
        course_level=course.level if course else "intermediate",
        certificate_number=cert.certificate_number,
        verification_code=cert.verification_code,
        issued_date=cert.issued_at.strftime("%Y-%m-%d"),
        grade=cert.grade,
        verify_url=verify_url,
    )
    safe_code = re.sub(r"[^A-Za-z0-9_-]", "", cert.certificate_number) or "certificate"
    return pdf_bytes, f"{safe_code}.pdf"


def verify_public_certificate(
    session: Session,
    code: str,
) -> PublicCertificateVerifyData:
    """Public verification lookup returning only non-PII credential details."""
    normalized = (code or "").strip().upper()
    if not normalized:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found.")

    cert = session.exec(
        select(Certificate).where(
            Certificate.deleted_at.is_(None),
            or_(
                func.upper(Certificate.verification_code) == normalized,
                func.upper(Certificate.certificate_number) == normalized,
            ),
        )
    ).first()
    if cert is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No matching certificate found for this verification code.",
        )

    student = session.get(Student, cert.student_id)
    user = session.get(User, student.user_id) if student else None
    course = session.get(Course, cert.course_id)
    return PublicCertificateVerifyData(
        valid=not cert.is_revoked,
        certificate_number=cert.certificate_number,
        verification_code=cert.verification_code,
        student_name=user.name if user else "AivonTech Graduate",
        enrollment_code=student.enrollment_code if student else "",
        course_title=course.title if course else "AivonTech Institute Program",
        course_slug=course.slug if course else "",
        course_category=course.category if course else "Institute",
        course_duration=course.duration if course else "Program",
        grade=cert.grade,
        issued_at=cert.issued_at,
        is_revoked=cert.is_revoked,
        revoked_reason=cert.revoked_reason,
    )


# ---------------------------------------------------------------------------
# Module 8: Public Enquiries & Admin Institute Overview Dashboard
# ---------------------------------------------------------------------------


def _serialize_inquiries(
    session: Session,
    rows: list[InstituteInquiry],
) -> list[InstituteInquiryResponse]:
    if not rows:
        return []
    course_ids = {r.course_id for r in rows if r.course_id is not None}
    courses = (
        {
            c.id: c
            for c in session.exec(select(Course).where(Course.id.in_(course_ids))).all()
        }
        if course_ids
        else {}
    )
    items: list[InstituteInquiryResponse] = []
    for r in rows:
        course = courses.get(r.course_id) if r.course_id else None
        items.append(
            InstituteInquiryResponse(
                id=r.id,
                full_name=r.full_name,
                email=r.email,
                phone=r.phone,
                course_id=r.course_id,
                course_title=course.title if course else None,
                course_slug=course.slug if course else None,
                message=r.message,
                status=r.status,  # type: ignore[arg-type]
                admin_notes=r.admin_notes,
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )
    return items


def submit_public_inquiry(
    session: Session,
    payload: InstituteInquiryCreate,
    *,
    ip_address: str | None = None,
) -> InstituteInquiryResponse:
    """Persist public admissions/course enquiry after honeypot and course checks."""
    if payload.website_hp and payload.website_hp.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid form submission.",
        )

    if payload.course_id is not None:
        course = session.exec(
            select(Course).where(
                Course.id == payload.course_id,
                Course.status == "active",
                Course.deleted_at.is_(None),
            )
        ).first()
        if course is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected course not found or inactive.",
            )

    now = utcnow()
    row = InstituteInquiry(
        full_name=payload.full_name,
        email=str(payload.email).strip().lower(),
        phone=payload.phone,
        course_id=payload.course_id,
        message=payload.message,
        status="new",
        created_at=now,
        updated_at=now,
    )
    session.add(row)
    session.flush()
    record_audit_log(
        session,
        actor=None,
        action="inquiry.submit",
        entity_type="institute_inquiry",
        entity_id=row.id,
        details={"email": row.email, "course_id": str(row.course_id) if row.course_id else None},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(row)
    return _serialize_inquiries(session, [row])[0]


def list_admin_inquiries(
    session: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    status_filter: str | None = None,
    course_id: uuid.UUID | None = None,
) -> InstituteInquiryListData:
    all_active = session.exec(
        select(InstituteInquiry).where(InstituteInquiry.deleted_at.is_(None))
    ).all()
    counts_by_status: dict[str, int] = {
        "new": 0,
        "contacted": 0,
        "resolved": 0,
        "closed": 0,
    }
    for row in all_active:
        counts_by_status[row.status] = counts_by_status.get(row.status, 0) + 1

    filters: list[Any] = [InstituteInquiry.deleted_at.is_(None)]
    if search and search.strip():
        like = f"%{search.strip()}%"
        filters.append(
            or_(
                InstituteInquiry.full_name.ilike(like),
                InstituteInquiry.email.ilike(like),
                InstituteInquiry.message.ilike(like),
            )
        )
    if status_filter:
        filters.append(InstituteInquiry.status == status_filter.strip().lower())
    if course_id is not None:
        filters.append(InstituteInquiry.course_id == course_id)

    total = session.exec(select(func.count()).select_from(InstituteInquiry).where(*filters)).one()
    offset = (page - 1) * page_size
    rows = session.exec(
        select(InstituteInquiry)
        .where(*filters)
        .order_by(InstituteInquiry.created_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    total_pages = max(1, math.ceil(total / page_size)) if page_size > 0 else 1
    return InstituteInquiryListData(
        items=_serialize_inquiries(session, list(rows)),
        total=int(total),
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        counts_by_status=counts_by_status,
    )


def update_admin_inquiry(
    session: Session,
    inquiry_id: uuid.UUID,
    payload: InstituteInquiryUpdate,
    *,
    actor: User,
    ip_address: str | None = None,
) -> InstituteInquiryResponse:
    row = session.exec(
        select(InstituteInquiry).where(
            InstituteInquiry.id == inquiry_id,
            InstituteInquiry.deleted_at.is_(None),
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enquiry not found.")

    if payload.status is not None:
        row.status = payload.status
    if "admin_notes" in payload.model_fields_set:
        row.admin_notes = payload.admin_notes
    row.updated_at = utcnow()
    session.add(row)
    record_audit_log(
        session,
        actor=actor,
        action="inquiry.update",
        entity_type="institute_inquiry",
        entity_id=row.id,
        details={"status": row.status},
        ip_address=ip_address,
    )
    session.commit()
    session.refresh(row)
    return _serialize_inquiries(session, [row])[0]


def soft_delete_admin_inquiry(
    session: Session,
    inquiry_id: uuid.UUID,
    *,
    actor: User,
    ip_address: str | None = None,
) -> dict[str, Any]:
    row = session.exec(
        select(InstituteInquiry).where(
            InstituteInquiry.id == inquiry_id,
            InstituteInquiry.deleted_at.is_(None),
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enquiry not found.")

    now = utcnow()
    row.deleted_at = now
    row.updated_at = now
    session.add(row)
    record_audit_log(
        session,
        actor=actor,
        action="inquiry.delete",
        entity_type="institute_inquiry",
        entity_id=row.id,
        details={"email": row.email},
        ip_address=ip_address,
    )
    session.commit()
    return {"id": str(row.id), "deleted_at": now.isoformat()}


def get_admin_institute_overview(session: Session) -> InstituteOverviewData:
    """Compute real-time Institute KPI totals, per-status counts, and per-course counts."""
    students = session.exec(select(Student).where(Student.deleted_at.is_(None))).all()
    student_user_ids = {s.user_id for s in students}
    student_users = (
        {
            u.id: u
            for u in session.exec(select(User).where(User.id.in_(student_user_ids))).all()
        }
        if student_user_ids
        else {}
    )
    active_students = sum(
        1
        for s in students
        if student_users.get(s.user_id) is not None and student_users[s.user_id].is_active
    )

    courses = session.exec(
        select(Course)
        .where(Course.deleted_at.is_(None))
        .order_by(Course.created_at.desc())
    ).all()
    courses_by_status: dict[str, int] = {"draft": 0, "active": 0, "inactive": 0}
    for c in courses:
        courses_by_status[c.status] = courses_by_status.get(c.status, 0) + 1

    total_instructors = session.exec(
        select(func.count()).select_from(Instructor).where(Instructor.deleted_at.is_(None))
    ).one()
    active_batches = session.exec(
        select(func.count())
        .select_from(Batch)
        .where(Batch.deleted_at.is_(None), Batch.status == "active")
    ).one()

    enrollments = session.exec(select(Enrollment).where(Enrollment.deleted_at.is_(None))).all()
    enrollments_by_status: dict[str, int] = {
        "applied": 0,
        "approved": 0,
        "active": 0,
        "completed": 0,
        "dropped": 0,
    }
    per_course_counts: dict[uuid.UUID, dict[str, int]] = {}
    for e in enrollments:
        enrollments_by_status[e.status] = enrollments_by_status.get(e.status, 0) + 1
        bucket = per_course_counts.setdefault(
            e.course_id,
            {"applied": 0, "approved": 0, "active": 0, "completed": 0, "dropped": 0},
        )
        bucket[e.status] = bucket.get(e.status, 0) + 1

    enrollments_per_course: list[CourseOverviewRow] = []
    for c in courses:
        bucket = per_course_counts.get(
            c.id,
            {"applied": 0, "approved": 0, "active": 0, "completed": 0, "dropped": 0},
        )
        seats_taken = bucket["applied"] + bucket["approved"] + bucket["active"]
        seats_left = max(0, c.total_seats - seats_taken)
        enrollments_per_course.append(
            CourseOverviewRow(
                course_id=c.id,
                course_title=c.title,
                course_slug=c.slug,
                course_status=c.status,  # type: ignore[arg-type]
                total_seats=c.total_seats,
                seats_left=seats_left,
                total_enrollments=sum(bucket.values()),
                applied_count=bucket["applied"],
                approved_count=bucket["approved"],
                active_count=bucket["active"],
                completed_count=bucket["completed"],
                dropped_count=bucket["dropped"],
            )
        )

    fees = session.exec(select(Fee).where(Fee.deleted_at.is_(None))).all()
    fee_summary = _compute_fee_summary(list(fees))
    fees_by_status = {
        "pending": fee_summary.counts_by_status.get("pending", 0),
        "partial": fee_summary.counts_by_status.get("partial", 0),
        "paid": fee_summary.counts_by_status.get("paid", 0),
    }

    inquiries = session.exec(
        select(InstituteInquiry).where(InstituteInquiry.deleted_at.is_(None))
    ).all()
    inquiries_by_status: dict[str, int] = {"new": 0, "contacted": 0, "resolved": 0, "closed": 0}
    for inq in inquiries:
        inquiries_by_status[inq.status] = inquiries_by_status.get(inq.status, 0) + 1

    certificates_issued = session.exec(
        select(func.count())
        .select_from(Certificate)
        .where(Certificate.deleted_at.is_(None), Certificate.is_revoked == False)  # noqa: E712
    ).one()

    return InstituteOverviewData(
        total_students=len(students),
        active_students=active_students,
        total_courses=len(courses),
        active_courses=courses_by_status.get("active", 0),
        total_instructors=int(total_instructors),
        active_batches=int(active_batches),
        total_enrollments=len(enrollments),
        active_enrollments=enrollments_by_status.get("active", 0),
        new_applications=enrollments_by_status.get("applied", 0),
        completed_enrollments=enrollments_by_status.get("completed", 0),
        fees_billed=fee_summary.total_billed,
        fees_collected=fee_summary.total_collected,
        fees_pending=fee_summary.total_pending,
        total_inquiries=len(inquiries),
        pending_inquiries=inquiries_by_status.get("new", 0),
        certificates_issued=int(certificates_issued),
        courses_by_status=courses_by_status,
        enrollments_by_status=enrollments_by_status,
        fees_by_status=fees_by_status,
        inquiries_by_status=inquiries_by_status,
        enrollments_per_course=enrollments_per_course,
    )
