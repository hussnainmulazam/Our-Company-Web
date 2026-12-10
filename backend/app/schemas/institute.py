"""Pydantic request and response schemas for AivonTech Institute."""

from datetime import date, datetime
from decimal import Decimal
import re
from typing import Literal
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.core.security import validate_password_strength
from app.schemas.auth import UserPublic
from app.schemas.careers import sanitize_text

CourseStatus = Literal["draft", "active", "inactive"]
CourseLevel = Literal["beginner", "intermediate", "advanced"]
BatchStatus = Literal["upcoming", "active", "completed", "cancelled"]
EnrollmentStatus = Literal["applied", "approved", "active", "completed", "dropped"]
AttendanceStatus = Literal["present", "absent", "late", "excused"]
AssessmentType = Literal["quiz", "assignment", "midterm", "project", "exam", "final"]
FeeStatus = Literal["pending", "partial", "paid"]
AnnouncementPriority = Literal["normal", "important", "urgent"]
InquiryStatus = Literal["new", "contacted", "resolved", "closed"]

_SAFE_MEDIA_PATH_RE = re.compile(r"^/(?!/)[^\s<>\"']+$")


def sanitize_media_url(value: str | None) -> str | None:
    """Allow safe relative paths (/...) or http(s) URLs; reject unsafe URI schemes."""
    if value is None:
        return None
    cleaned = sanitize_text(value)
    if not cleaned:
        return None
    if _SAFE_MEDIA_PATH_RE.match(cleaned):
        return cleaned
    lowered = cleaned.lower()
    if lowered.startswith("http://") or lowered.startswith("https://"):
        return cleaned
    raise ValueError("URL must start with '/', 'http://', or 'https://'.")


class SyllabusModule(BaseModel):
    module: int = Field(ge=1, le=200)
    title: str = Field(min_length=2, max_length=200)
    topics: list[str] = Field(default_factory=list)
    duration: str | None = Field(default=None, max_length=80)

    @field_validator("title", mode="before")
    @classmethod
    def _clean_title(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Module title must be at least 2 characters.")
        return cleaned

    @field_validator("duration", mode="before")
    @classmethod
    def _clean_duration(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @field_validator("topics", mode="before")
    @classmethod
    def _clean_topics(cls, v: object) -> list[str]:
        if v is None:
            return []
        if isinstance(v, str):
            raw = [line.strip(" -*\t") for line in v.splitlines()]
        elif isinstance(v, list):
            raw = [str(item) for item in v]
        else:
            raise ValueError("Topics must be a list of strings.")
        cleaned = [sanitize_text(item) for item in raw]
        return [item[:240] for item in cleaned if item]


class InstructorCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=40)
    title: str | None = Field(default=None, max_length=160)
    specialization: str | None = Field(default=None, max_length=200)
    bio: str | None = Field(default=None, max_length=4000)
    avatar_url: str | None = Field(default=None, max_length=1024)
    is_active: bool = True

    @field_validator("email", mode="before")
    @classmethod
    def _blank_email_to_none(cls, v: object) -> object:
        if isinstance(v, str) and not v.strip():
            return None
        return v

    @field_validator("full_name", mode="before")
    @classmethod
    def _clean_full_name(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Instructor full name must be at least 2 characters.")
        return cleaned

    @field_validator("phone", "title", "specialization", "bio", mode="before")
    @classmethod
    def _clean_optional_text(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @field_validator("avatar_url", mode="before")
    @classmethod
    def _validate_avatar(cls, v: str | None) -> str | None:
        return sanitize_media_url(v)


class InstructorUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=40)
    title: str | None = Field(default=None, max_length=160)
    specialization: str | None = Field(default=None, max_length=200)
    bio: str | None = Field(default=None, max_length=4000)
    avatar_url: str | None = Field(default=None, max_length=1024)
    is_active: bool | None = None

    @field_validator("email", mode="before")
    @classmethod
    def _blank_email_to_none(cls, v: object) -> object:
        if isinstance(v, str) and not v.strip():
            return None
        return v

    @field_validator("full_name", mode="before")
    @classmethod
    def _clean_full_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Instructor full name must be at least 2 characters.")
        return cleaned

    @field_validator("phone", "title", "specialization", "bio", mode="before")
    @classmethod
    def _clean_optional_text(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @field_validator("avatar_url", mode="before")
    @classmethod
    def _validate_avatar(cls, v: str | None) -> str | None:
        return sanitize_media_url(v)


class InstructorSummary(BaseModel):
    id: uuid.UUID
    full_name: str
    title: str | None = None
    specialization: str | None = None
    bio: str | None = None
    avatar_url: str | None = None


class InstructorResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str | None = None
    phone: str | None = None
    title: str | None = None
    specialization: str | None = None
    bio: str | None = None
    avatar_url: str | None = None
    is_active: bool
    is_sample: bool
    courses_count: int = 0
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class InstructorListData(BaseModel):
    items: list[InstructorResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CourseCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    slug: str | None = Field(default=None, max_length=220)
    short_description: str | None = Field(default=None, max_length=500)
    description: str = Field(min_length=10, max_length=12000)
    syllabus: list[SyllabusModule] = Field(default_factory=list)
    category: str = Field(min_length=2, max_length=120)
    level: CourseLevel = "beginner"
    duration: str = Field(min_length=2, max_length=100)
    fee: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"), le=Decimal("9999999.99"))
    currency: str = Field(default="PKR", min_length=2, max_length=10)
    instructor_id: uuid.UUID | None = None
    thumbnail_url: str | None = Field(default=None, max_length=1024)
    total_seats: int = Field(default=30, ge=1, le=5000)
    start_date: date | None = None
    status: CourseStatus = "draft"
    is_featured: bool = False

    @field_validator("title", "category", "duration", mode="before")
    @classmethod
    def _clean_required_text(cls, v: str) -> str:
        return sanitize_text(v) or ""

    @field_validator("description", mode="before")
    @classmethod
    def _clean_description(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 10:
            raise ValueError("Course description must be at least 10 characters.")
        return cleaned

    @field_validator("short_description", "slug", mode="before")
    @classmethod
    def _clean_optional_strings(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @field_validator("currency", mode="before")
    @classmethod
    def _clean_currency(cls, v: str | None) -> str:
        cleaned = (sanitize_text(v) or "PKR").upper()
        return cleaned

    @field_validator("level", "status", mode="before")
    @classmethod
    def _normalize_lower(cls, v: str | None) -> str:
        return (v or "").strip().lower()

    @field_validator("thumbnail_url", mode="before")
    @classmethod
    def _validate_thumbnail(cls, v: str | None) -> str | None:
        return sanitize_media_url(v)

    @model_validator(mode="after")
    def _validate_length_constraints(self) -> "CourseCreate":
        if len(self.title) < 3:
            raise ValueError("Course title must be at least 3 characters.")
        if len(self.category) < 2:
            raise ValueError("Course category is required.")
        if len(self.duration) < 2:
            raise ValueError("Course duration is required.")
        return self


class CourseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    slug: str | None = Field(default=None, max_length=220)
    short_description: str | None = Field(default=None, max_length=500)
    description: str | None = Field(default=None, min_length=10, max_length=12000)
    syllabus: list[SyllabusModule] | None = None
    category: str | None = Field(default=None, min_length=2, max_length=120)
    level: CourseLevel | None = None
    duration: str | None = Field(default=None, min_length=2, max_length=100)
    fee: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("9999999.99"))
    currency: str | None = Field(default=None, min_length=2, max_length=10)
    instructor_id: uuid.UUID | None = None
    thumbnail_url: str | None = Field(default=None, max_length=1024)
    total_seats: int | None = Field(default=None, ge=1, le=5000)
    start_date: date | None = None
    status: CourseStatus | None = None
    is_featured: bool | None = None

    @field_validator("title", "category", "duration", "description", "short_description", "slug", mode="before")
    @classmethod
    def _clean_text_fields(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return sanitize_text(v) or None

    @field_validator("currency", mode="before")
    @classmethod
    def _clean_currency(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = sanitize_text(v)
        return cleaned.upper() if cleaned else None

    @field_validator("level", "status", mode="before")
    @classmethod
    def _normalize_lower(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip().lower()

    @field_validator("thumbnail_url", mode="before")
    @classmethod
    def _validate_thumbnail(cls, v: str | None) -> str | None:
        return sanitize_media_url(v)


class CourseResponse(BaseModel):
    id: uuid.UUID
    title: str
    slug: str
    short_description: str | None = None
    description: str
    syllabus: list[SyllabusModule]
    category: str
    level: str
    duration: str
    fee: float
    currency: str
    instructor_id: uuid.UUID | None = None
    instructor: InstructorSummary | None = None
    thumbnail_url: str | None = None
    total_seats: int
    enrolled_count: int
    seats_left: int
    start_date: date | None = None
    status: CourseStatus
    is_featured: bool
    is_sample: bool
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class CourseListData(BaseModel):
    items: list[CourseResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CategorySummary(BaseModel):
    name: str
    course_count: int


class ThumbnailUploadData(BaseModel):
    thumbnail_url: str
    filename: str
    mime_type: str
    size_bytes: int


class StudentSignupRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, max_length=40)
    city: str | None = Field(default=None, max_length=120)
    education: str | None = Field(default=None, max_length=200)
    website_hp: str | None = Field(default=None, max_length=200)

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("name", mode="before")
    @classmethod
    def _clean_name(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("phone", "city", "education", mode="before")
    @classmethod
    def _clean_optional_fields(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @field_validator("password")
    @classmethod
    def _check_password(cls, v: str) -> str:
        return validate_password_strength(v)


class StudentLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class StudentActivateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    phone: str | None = Field(default=None, max_length=40)
    city: str | None = Field(default=None, max_length=120)
    education: str | None = Field(default=None, max_length=200)

    @field_validator("phone", "city", "education", mode="before")
    @classmethod
    def _clean_optional_fields(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class StudentProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=40)
    city: str | None = Field(default=None, max_length=120)
    education: str | None = Field(default=None, max_length=200)
    guardian_name: str | None = Field(default=None, max_length=160)
    guardian_phone: str | None = Field(default=None, max_length=40)
    date_of_birth: date | None = None
    bio: str | None = Field(default=None, max_length=2000)

    @field_validator("name", mode="before")
    @classmethod
    def _clean_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator(
        "phone",
        "city",
        "education",
        "guardian_name",
        "guardian_phone",
        "bio",
        mode="before",
    )
    @classmethod
    def _clean_optional_text(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class StudentProfileResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    enrollment_code: str
    name: str
    email: EmailStr
    phone: str | None = None
    city: str | None = None
    education: str | None = None
    guardian_name: str | None = None
    guardian_phone: str | None = None
    date_of_birth: date | None = None
    bio: str | None = None
    is_active: bool
    enrollments_count: int = 0
    active_courses_count: int = 0
    completed_courses_count: int = 0
    created_at: datetime
    updated_at: datetime


class StudentAuthData(BaseModel):
    user: UserPublic
    student: StudentProfileResponse


class StudentSessionData(BaseModel):
    authenticated: bool
    user: UserPublic | None = None
    student: StudentProfileResponse | None = None


class BatchCreate(BaseModel):
    course_id: uuid.UUID
    instructor_id: uuid.UUID | None = None
    name: str = Field(min_length=2, max_length=160)
    timing: str = Field(min_length=2, max_length=160)
    start_date: date | None = None
    end_date: date | None = None
    capacity: int = Field(default=30, ge=1, le=5000)
    status: BatchStatus = "upcoming"

    @field_validator("name", "timing", mode="before")
    @classmethod
    def _clean_required(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Field must be at least 2 characters.")
        return cleaned

    @field_validator("status", mode="before")
    @classmethod
    def _normalize_status(cls, v: str | None) -> str:
        return (v or "upcoming").strip().lower()

    @model_validator(mode="after")
    def _validate_dates(self) -> "BatchCreate":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("Batch end date cannot be earlier than start date.")
        return self


class BatchUpdate(BaseModel):
    course_id: uuid.UUID | None = None
    instructor_id: uuid.UUID | None = None
    name: str | None = Field(default=None, min_length=2, max_length=160)
    timing: str | None = Field(default=None, min_length=2, max_length=160)
    start_date: date | None = None
    end_date: date | None = None
    capacity: int | None = Field(default=None, ge=1, le=5000)
    status: BatchStatus | None = None

    @field_validator("name", "timing", mode="before")
    @classmethod
    def _clean_optional(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Field must be at least 2 characters.")
        return cleaned

    @field_validator("status", mode="before")
    @classmethod
    def _normalize_status(cls, v: str | None) -> str | None:
        return v.strip().lower() if v is not None else None

    @model_validator(mode="after")
    def _validate_dates(self) -> "BatchUpdate":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("Batch end date cannot be earlier than start date.")
        return self


class BatchSummary(BaseModel):
    id: uuid.UUID
    name: str
    timing: str
    start_date: date | None = None
    end_date: date | None = None
    status: BatchStatus
    instructor_name: str | None = None


class BatchResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    course_title: str
    course_slug: str
    instructor_id: uuid.UUID | None = None
    instructor_name: str | None = None
    name: str
    timing: str
    start_date: date | None = None
    end_date: date | None = None
    capacity: int
    enrolled_count: int = 0
    status: BatchStatus
    is_sample: bool
    created_at: datetime
    updated_at: datetime


class BatchListData(BaseModel):
    items: list[BatchResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class EnrollmentApplyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    course_id: uuid.UUID
    batch_id: uuid.UUID | None = None
    application_notes: str | None = Field(default=None, max_length=2000)

    @field_validator("application_notes", mode="before")
    @classmethod
    def _clean_notes(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class AdminEnrollmentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: EnrollmentStatus | None = None
    batch_id: uuid.UUID | None = None
    progress_percent: int | None = Field(default=None, ge=0, le=100)
    admin_notes: str | None = Field(default=None, max_length=2000)

    @field_validator("status", mode="before")
    @classmethod
    def _normalize_status(cls, v: str | None) -> str | None:
        return v.strip().lower() if v is not None else None

    @field_validator("admin_notes", mode="before")
    @classmethod
    def _clean_notes(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class EnrollmentCourseSummary(BaseModel):
    id: uuid.UUID
    title: str
    slug: str
    category: str
    level: str
    duration: str
    fee: float
    currency: str
    thumbnail_url: str | None = None
    start_date: date | None = None


class EnrollmentResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    student_name: str
    student_email: EmailStr
    enrollment_code: str
    course_id: uuid.UUID
    course: EnrollmentCourseSummary
    batch_id: uuid.UUID | None = None
    batch: BatchSummary | None = None
    status: EnrollmentStatus
    progress_percent: int
    application_notes: str | None = None
    admin_notes: str | None = None
    applied_at: datetime
    approved_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class EnrollmentListData(BaseModel):
    items: list[EnrollmentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    status_counts: dict[str, int] = Field(default_factory=dict)


class AdminStudentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=40)
    city: str | None = Field(default=None, max_length=120)
    education: str | None = Field(default=None, max_length=200)
    guardian_name: str | None = Field(default=None, max_length=160)
    guardian_phone: str | None = Field(default=None, max_length=40)
    date_of_birth: date | None = None
    bio: str | None = Field(default=None, max_length=2000)
    is_active: bool | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _clean_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator(
        "phone",
        "city",
        "education",
        "guardian_name",
        "guardian_phone",
        "bio",
        mode="before",
    )
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class AdminStudentListData(BaseModel):
    items: list[StudentProfileResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


# ---------------------------------------------------------------------------
# Module 6: Attendance, Results, and Auto-Calculated Fees
# ---------------------------------------------------------------------------


class AttendanceMarkItem(BaseModel):
    student_id: uuid.UUID
    status: AttendanceStatus = "present"
    remarks: str | None = Field(default=None, max_length=300)

    @field_validator("status", mode="before")
    @classmethod
    def _norm_status(cls, v: str | None) -> str:
        return (v or "present").strip().lower()

    @field_validator("remarks", mode="before")
    @classmethod
    def _clean_remarks(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class AttendanceBulkMarkRequest(BaseModel):
    batch_id: uuid.UUID
    attendance_date: date
    entries: list[AttendanceMarkItem] = Field(min_length=1, max_length=500)


class AttendanceSheetRow(BaseModel):
    student_id: uuid.UUID
    enrollment_id: uuid.UUID
    enrollment_code: str
    student_name: str
    student_email: EmailStr
    status: AttendanceStatus | None = None
    remarks: str | None = None
    marked_at: datetime | None = None


class AttendanceSheetData(BaseModel):
    batch_id: uuid.UUID
    batch_name: str
    course_title: str
    attendance_date: date
    rows: list[AttendanceSheetRow]


class AttendanceRecordResponse(BaseModel):
    id: uuid.UUID
    batch_id: uuid.UUID
    batch_name: str
    course_id: uuid.UUID | None = None
    course_title: str
    student_id: uuid.UUID
    enrollment_code: str
    student_name: str
    attendance_date: date
    status: AttendanceStatus
    remarks: str | None = None
    created_at: datetime
    updated_at: datetime


class AttendanceListData(BaseModel):
    items: list[AttendanceRecordResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class StudentAttendanceSummary(BaseModel):
    total_classes: int
    present_count: int
    late_count: int
    absent_count: int
    excused_count: int
    attendance_percentage: float
    records: list[AttendanceRecordResponse]


class ResultCreate(BaseModel):
    student_id: uuid.UUID
    course_id: uuid.UUID
    enrollment_id: uuid.UUID | None = None
    assessment_title: str = Field(min_length=2, max_length=160)
    assessment_type: AssessmentType = "exam"
    marks_obtained: Decimal = Field(ge=Decimal("0.00"), le=Decimal("99999.99"))
    max_marks: Decimal = Field(gt=Decimal("0.00"), le=Decimal("99999.99"))
    grade: str | None = Field(default=None, max_length=16)
    remarks: str | None = Field(default=None, max_length=500)

    @field_validator("assessment_type", mode="before")
    @classmethod
    def _norm_type(cls, v: str | None) -> str:
        return (v or "exam").strip().lower()

    @field_validator("assessment_title", mode="before")
    @classmethod
    def _clean_title(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if len(cleaned) < 2:
            raise ValueError("Assessment title must be at least 2 characters.")
        return cleaned

    @field_validator("grade", "remarks", mode="before")
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @model_validator(mode="after")
    def _validate_marks_range(self) -> "ResultCreate":
        if self.marks_obtained > self.max_marks:
            raise ValueError("Marks obtained cannot exceed maximum marks.")
        return self


class ResultUpdate(BaseModel):
    assessment_title: str | None = Field(default=None, min_length=2, max_length=160)
    assessment_type: AssessmentType | None = None
    marks_obtained: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("99999.99"))
    max_marks: Decimal | None = Field(default=None, gt=Decimal("0.00"), le=Decimal("99999.99"))
    grade: str | None = Field(default=None, max_length=16)
    remarks: str | None = Field(default=None, max_length=500)

    @field_validator("assessment_type", mode="before")
    @classmethod
    def _norm_type(cls, v: str | None) -> str | None:
        return v.strip().lower() if v is not None else None

    @field_validator("assessment_title", "grade", "remarks", mode="before")
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return sanitize_text(v) or None


class ResultResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    enrollment_code: str
    student_name: str
    course_id: uuid.UUID
    course_title: str
    course_slug: str
    enrollment_id: uuid.UUID | None = None
    assessment_title: str
    assessment_type: AssessmentType
    marks_obtained: float
    max_marks: float
    percentage: float
    grade: str | None = None
    remarks: str | None = None
    evaluated_at: datetime
    created_at: datetime
    updated_at: datetime


class ResultListData(BaseModel):
    items: list[ResultResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class FeeCreate(BaseModel):
    # Extra fields (including any manual 'status' attempt) are strictly ignored:
    # Fee status is ALWAYS computed server-side from total_amount & paid_amount.
    model_config = ConfigDict(extra="ignore")

    student_id: uuid.UUID
    course_id: uuid.UUID
    enrollment_id: uuid.UUID | None = None
    total_amount: Decimal = Field(ge=Decimal("0.00"), le=Decimal("9999999.99"))
    paid_amount: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"), le=Decimal("9999999.99"))
    currency: str = Field(default="PKR", min_length=2, max_length=10)
    due_date: date | None = None
    payment_method: str | None = Field(default=None, max_length=60)
    reference_number: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("currency", mode="before")
    @classmethod
    def _norm_currency(cls, v: str | None) -> str:
        return (sanitize_text(v) or "PKR").upper()

    @field_validator("payment_method", "reference_number", "notes", mode="before")
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None

    @model_validator(mode="after")
    def _validate_amounts(self) -> "FeeCreate":
        if self.paid_amount > self.total_amount:
            raise ValueError("Paid amount cannot exceed total fee amount.")
        return self


class FeeUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    total_amount: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("9999999.99"))
    paid_amount: Decimal | None = Field(default=None, ge=Decimal("0.00"), le=Decimal("9999999.99"))
    currency: str | None = Field(default=None, min_length=2, max_length=10)
    due_date: date | None = None
    payment_method: str | None = Field(default=None, max_length=60)
    reference_number: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("currency", mode="before")
    @classmethod
    def _norm_currency(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = sanitize_text(v)
        return cleaned.upper() if cleaned else None

    @field_validator("payment_method", "reference_number", "notes", mode="before")
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class FeePaymentRecordRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    amount: Decimal = Field(gt=Decimal("0.00"), le=Decimal("9999999.99"))
    payment_method: str | None = Field(default=None, max_length=60)
    reference_number: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("payment_method", "reference_number", "notes", mode="before")
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class FeeResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    enrollment_code: str
    student_name: str
    student_email: EmailStr
    course_id: uuid.UUID
    course_title: str
    course_slug: str
    enrollment_id: uuid.UUID | None = None
    total_amount: float
    paid_amount: float
    pending_amount: float
    currency: str
    status: FeeStatus
    due_date: date | None = None
    paid_at: datetime | None = None
    payment_method: str | None = None
    reference_number: str | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class FeeSummaryTotals(BaseModel):
    total_billed: float
    total_collected: float
    total_pending: float
    counts_by_status: dict[str, int]


class FeeListData(BaseModel):
    items: list[FeeResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    summary: FeeSummaryTotals


class StudentFeesSummaryData(BaseModel):
    summary: FeeSummaryTotals
    items: list[FeeResponse]


# ---------------------------------------------------------------------------
# Module 7: Announcements, Certificates & Public Certificate Verification
# ---------------------------------------------------------------------------


class AnnouncementCreate(BaseModel):
    course_id: uuid.UUID | None = None
    title: str = Field(min_length=3, max_length=200)
    content: str = Field(min_length=5, max_length=8000)
    priority: AnnouncementPriority = "normal"
    is_published: bool = True
    published_at: datetime | None = None

    @field_validator("priority", mode="before")
    @classmethod
    def _norm_priority(cls, v: str | None) -> str:
        return (v or "normal").strip().lower()

    @field_validator("title", "content", mode="before")
    @classmethod
    def _clean_text(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class AnnouncementUpdate(BaseModel):
    course_id: uuid.UUID | None = None
    title: str | None = Field(default=None, min_length=3, max_length=200)
    content: str | None = Field(default=None, min_length=5, max_length=8000)
    priority: AnnouncementPriority | None = None
    is_published: bool | None = None
    published_at: datetime | None = None

    @field_validator("priority", mode="before")
    @classmethod
    def _norm_priority(cls, v: str | None) -> str | None:
        return v.strip().lower() if v is not None else None

    @field_validator("title", "content", mode="before")
    @classmethod
    def _clean_opt(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return sanitize_text(v) or None


class AnnouncementResponse(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID | None = None
    course_title: str | None = None
    course_slug: str | None = None
    title: str
    content: str
    priority: AnnouncementPriority
    is_published: bool
    published_at: datetime
    created_at: datetime
    updated_at: datetime


class AnnouncementListData(BaseModel):
    items: list[AnnouncementResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class CertificateIssueRequest(BaseModel):
    enrollment_id: uuid.UUID
    grade: str | None = Field(default=None, max_length=20)

    @field_validator("grade", mode="before")
    @classmethod
    def _clean_grade(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class CertificateRevokeRequest(BaseModel):
    is_revoked: bool
    revoked_reason: str | None = Field(default=None, max_length=300)

    @field_validator("revoked_reason", mode="before")
    @classmethod
    def _clean_reason(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class CertificateResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    enrollment_code: str
    student_name: str
    student_email: EmailStr
    course_id: uuid.UUID
    course_title: str
    course_slug: str
    enrollment_id: uuid.UUID
    certificate_number: str
    verification_code: str
    grade: str | None = None
    issued_at: datetime
    is_revoked: bool
    revoked_reason: str | None = None


# ---------------------------------------------------------------------------
# Module 8: Public Enquiries & Admin Institute Overview Dashboard
# ---------------------------------------------------------------------------


class InstituteInquiryCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    course_id: uuid.UUID | None = None
    message: str = Field(min_length=10, max_length=4000)
    website_hp: str | None = Field(default=None, max_length=200)

    @field_validator("email", mode="before")
    @classmethod
    def _norm_email(cls, v: str) -> str:
        return (v or "").strip().lower()

    @field_validator("full_name", "message", mode="before")
    @classmethod
    def _clean_req(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("phone", mode="before")
    @classmethod
    def _clean_phone(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class InstituteInquiryUpdate(BaseModel):
    status: InquiryStatus | None = None
    admin_notes: str | None = Field(default=None, max_length=4000)

    @field_validator("status", mode="before")
    @classmethod
    def _norm_status(cls, v: str | None) -> str | None:
        return v.strip().lower() if v is not None else None

    @field_validator("admin_notes", mode="before")
    @classmethod
    def _clean_notes(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return sanitize_text(v) or None


class InstituteInquiryResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    email: EmailStr
    phone: str | None = None
    course_id: uuid.UUID | None = None
    course_title: str | None = None
    course_slug: str | None = None
    message: str
    status: InquiryStatus
    admin_notes: str | None = None
    created_at: datetime
    updated_at: datetime


class InstituteInquiryListData(BaseModel):
    items: list[InstituteInquiryResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    counts_by_status: dict[str, int]


class CourseOverviewRow(BaseModel):
    course_id: uuid.UUID
    course_title: str
    course_slug: str
    course_status: CourseStatus
    total_seats: int
    seats_left: int
    total_enrollments: int
    applied_count: int
    approved_count: int
    active_count: int
    completed_count: int
    dropped_count: int


class InstituteOverviewData(BaseModel):
    total_students: int
    active_students: int
    total_courses: int
    active_courses: int
    total_instructors: int
    active_batches: int
    total_enrollments: int
    active_enrollments: int
    new_applications: int
    completed_enrollments: int
    fees_billed: float
    fees_collected: float
    fees_pending: float
    total_inquiries: int
    pending_inquiries: int
    certificates_issued: int
    courses_by_status: dict[str, int]
    enrollments_by_status: dict[str, int]
    fees_by_status: dict[str, int]
    inquiries_by_status: dict[str, int]
    enrollments_per_course: list[CourseOverviewRow]
    verify_path: str
    download_path: str
    created_at: datetime
    updated_at: datetime


class CertificateListData(BaseModel):
    items: list[CertificateResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PublicCertificateVerifyData(BaseModel):
    valid: bool
    certificate_number: str
    verification_code: str
    student_name: str
    enrollment_code: str
    course_title: str
    course_slug: str
    course_category: str
    course_duration: str
    grade: str | None = None
    issued_at: datetime
    is_revoked: bool
    revoked_reason: str | None = None


# ---------------------------------------------------------------------------
# Module 8: Public Enquiries & Admin Institute Overview Dashboard
# ---------------------------------------------------------------------------


class InstituteInquiryCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=40)
    course_id: uuid.UUID | None = None
    message: str = Field(min_length=10, max_length=4000)
    website_hp: str | None = Field(default=None, max_length=200)

    @field_validator("email", mode="before")
    @classmethod
    def _norm_email(cls, v: str) -> str:
        return (v or "").strip().lower()

    @field_validator("full_name", "message", mode="before")
    @classmethod
    def _clean_req(cls, v: str) -> str:
        cleaned = sanitize_text(v) or ""
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("phone", mode="before")
    @classmethod
    def _clean_phone(cls, v: str | None) -> str | None:
        return sanitize_text(v) or None


class InstituteInquiryUpdate(BaseModel):
    status: InquiryStatus | None = None
    admin_notes: str | None = Field(default=None, max_length=4000)

    @field_validator("status", mode="before")
    @classmethod
    def _norm_status(cls, v: str | None) -> str | None:
        return v.strip().lower() if v is not None else None

    @field_validator("admin_notes", mode="before")
    @classmethod
    def _clean_notes(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return sanitize_text(v) or None


class InstituteInquiryResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    email: EmailStr
    phone: str | None = None
    course_id: uuid.UUID | None = None
    course_title: str | None = None
    course_slug: str | None = None
    message: str
    status: InquiryStatus
    admin_notes: str | None = None
    created_at: datetime
    updated_at: datetime


class InstituteInquiryListData(BaseModel):
    items: list[InstituteInquiryResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    counts_by_status: dict[str, int]


class CourseOverviewRow(BaseModel):
    course_id: uuid.UUID
    course_title: str
    course_slug: str
    course_status: CourseStatus
    total_seats: int
    seats_left: int
    total_enrollments: int
    applied_count: int
    approved_count: int
    active_count: int
    completed_count: int
    dropped_count: int


class InstituteOverviewData(BaseModel):
    total_students: int
    active_students: int
    total_courses: int
    active_courses: int
    total_instructors: int
    active_batches: int
    total_enrollments: int
    active_enrollments: int
    new_applications: int
    completed_enrollments: int
    fees_billed: float
    fees_collected: float
    fees_pending: float
    total_inquiries: int
    pending_inquiries: int
    certificates_issued: int
    courses_by_status: dict[str, int]
    enrollments_by_status: dict[str, int]
    fees_by_status: dict[str, int]
    inquiries_by_status: dict[str, int]
    enrollments_per_course: list[CourseOverviewRow]
