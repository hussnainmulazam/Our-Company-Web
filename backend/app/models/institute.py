"""SQLModel database models for AivonTech Institute and audit logging."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Optional
import uuid

import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, Relationship, SQLModel

from app.models.user import utcnow

_JSON_TYPE = sa.JSON().with_variant(JSONB(), "postgresql")

COURSE_STATUSES = ("draft", "active", "inactive")
COURSE_LEVELS = ("beginner", "intermediate", "advanced")
BATCH_STATUSES = ("upcoming", "active", "completed", "cancelled")
ENROLLMENT_STATUSES = ("applied", "approved", "active", "completed", "dropped")
ATTENDANCE_STATUSES = ("present", "absent", "late", "excused")
FEE_STATUSES = ("pending", "partial", "paid")
ANNOUNCEMENT_PRIORITIES = ("normal", "important", "urgent")
INQUIRY_STATUSES = ("new", "contacted", "enrolled", "closed")


def compute_fee_status(
    total_amount: Decimal | float | int | str,
    paid_amount: Decimal | float | int | str,
) -> str:
    """Auto-calculate fee status strictly from total_amount and paid_amount."""
    total = Decimal(str(total_amount or "0"))
    paid = Decimal(str(paid_amount or "0"))
    if total <= Decimal("0") or paid >= total:
        return "paid"
    if paid > Decimal("0"):
        return "partial"
    return "pending"


class Instructor(SQLModel, table=True):
    """Institute faculty / instructor profile."""

    __tablename__ = "instructors"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    full_name: str = Field(max_length=160)
    email: Optional[str] = Field(default=None, max_length=255, index=True)
    phone: Optional[str] = Field(default=None, max_length=40)
    title: Optional[str] = Field(default=None, max_length=160)
    specialization: Optional[str] = Field(default=None, max_length=200)
    bio: Optional[str] = Field(default=None, sa_column=sa.Column(sa.Text(), nullable=True))
    avatar_url: Optional[str] = Field(default=None, max_length=1024)
    is_active: bool = Field(default=True, index=True)
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )

    courses: list["Course"] = Relationship(back_populates="instructor")
    batches: list["Batch"] = Relationship(back_populates="instructor")


class Course(SQLModel, table=True):
    """Training course offered by AivonTech Institute."""

    __tablename__ = "courses"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    title: str = Field(max_length=200)
    slug: str = Field(max_length=220, unique=True, index=True)
    short_description: Optional[str] = Field(default=None, max_length=500)
    description: str = Field(sa_column=sa.Column(sa.Text(), nullable=False))
    syllabus: list[dict[str, Any]] = Field(
        default_factory=list,
        sa_column=sa.Column(_JSON_TYPE, nullable=False),
    )
    category: str = Field(max_length=120, index=True)
    level: str = Field(default="beginner", max_length=40, index=True)
    duration: str = Field(max_length=100)
    fee: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=sa.Column(sa.Numeric(10, 2), nullable=False),
    )
    currency: str = Field(default="PKR", max_length=10)
    instructor_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("instructors.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    thumbnail_url: Optional[str] = Field(default=None, max_length=1024)
    total_seats: int = Field(default=30)
    start_date: Optional[date] = Field(
        default=None,
        sa_column=sa.Column(sa.Date(), nullable=True),
    )
    status: str = Field(default="draft", max_length=20, index=True)
    is_featured: bool = Field(default=False, index=True)
    is_sample: bool = Field(default=False, index=True)
    created_by_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )

    instructor: Optional["Instructor"] = Relationship(back_populates="courses")
    batches: list["Batch"] = Relationship(back_populates="course")
    enrollments: list["Enrollment"] = Relationship(back_populates="course")


class Batch(SQLModel, table=True):
    """Scheduled cohort / batch for an institute course."""

    __tablename__ = "batches"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    course_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    instructor_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("instructors.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    name: str = Field(max_length=160)
    timing: str = Field(max_length=160)
    start_date: Optional[date] = Field(
        default=None,
        sa_column=sa.Column(sa.Date(), nullable=True),
    )
    end_date: Optional[date] = Field(
        default=None,
        sa_column=sa.Column(sa.Date(), nullable=True),
    )
    capacity: int = Field(default=30)
    status: str = Field(default="upcoming", max_length=20, index=True)
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )

    course: Optional["Course"] = Relationship(back_populates="batches")
    instructor: Optional["Instructor"] = Relationship(back_populates="batches")
    enrollments: list["Enrollment"] = Relationship(back_populates="batch")
    attendance_records: list["Attendance"] = Relationship(back_populates="batch")


class Student(SQLModel, table=True):
    """Student profile strictly linked 1:1 to a user account with role='student'."""

    __tablename__ = "students"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
            index=True,
        ),
    )
    enrollment_code: str = Field(max_length=40, unique=True, index=True)
    phone: Optional[str] = Field(default=None, max_length=40)
    city: Optional[str] = Field(default=None, max_length=120)
    education: Optional[str] = Field(default=None, max_length=200)
    guardian_name: Optional[str] = Field(default=None, max_length=160)
    guardian_phone: Optional[str] = Field(default=None, max_length=40)
    date_of_birth: Optional[date] = Field(
        default=None,
        sa_column=sa.Column(sa.Date(), nullable=True),
    )
    bio: Optional[str] = Field(default=None, sa_column=sa.Column(sa.Text(), nullable=True))
    is_active: bool = Field(default=True, index=True)
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )

    enrollments: list["Enrollment"] = Relationship(back_populates="student")


class Enrollment(SQLModel, table=True):
    """Student course enrollment with unique active (student_id, course_id) guard."""

    __tablename__ = "enrollments"
    __table_args__ = (
        sa.Index(
            "uq_active_enrollment_student_course",
            "student_id",
            "course_id",
            unique=True,
            postgresql_where=sa.text("status != 'dropped' AND deleted_at IS NULL"),
            sqlite_where=sa.text("status != 'dropped' AND deleted_at IS NULL"),
        ),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    student_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("students.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    course_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    batch_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("batches.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    status: str = Field(default="applied", max_length=20, index=True)
    progress_percent: int = Field(default=0)
    application_notes: Optional[str] = Field(
        default=None,
        sa_column=sa.Column(sa.Text(), nullable=True),
    )
    admin_notes: Optional[str] = Field(
        default=None,
        sa_column=sa.Column(sa.Text(), nullable=True),
    )
    applied_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    approved_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True),
    )
    completed_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True),
    )
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )

    student: Optional["Student"] = Relationship(back_populates="enrollments")
    course: Optional["Course"] = Relationship(back_populates="enrollments")
    batch: Optional["Batch"] = Relationship(back_populates="enrollments")


class Attendance(SQLModel, table=True):
    """Per-batch daily attendance record for a student."""

    __tablename__ = "attendance"
    __table_args__ = (
        sa.UniqueConstraint(
            "batch_id",
            "student_id",
            "attendance_date",
            name="uq_attendance_batch_student_date",
        ),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    batch_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("batches.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    student_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("students.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    enrollment_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("enrollments.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    attendance_date: date = Field(
        sa_column=sa.Column(sa.Date(), nullable=False, index=True),
    )
    status: str = Field(default="present", max_length=20, index=True)
    remarks: Optional[str] = Field(default=None, max_length=300)
    marked_by_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )

    batch: Optional["Batch"] = Relationship(back_populates="attendance_records")


class Result(SQLModel, table=True):
    """Assessment marks and grade for a student in a course."""

    __tablename__ = "results"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    student_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("students.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    course_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    enrollment_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("enrollments.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    assessment_title: str = Field(max_length=160)
    assessment_type: str = Field(default="exam", max_length=40)
    marks_obtained: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=sa.Column(sa.Numeric(8, 2), nullable=False),
    )
    max_marks: Decimal = Field(
        default=Decimal("100.00"),
        sa_column=sa.Column(sa.Numeric(8, 2), nullable=False),
    )
    grade: Optional[str] = Field(default=None, max_length=16)
    remarks: Optional[str] = Field(default=None, max_length=500)
    evaluated_by_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    evaluated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )


class Fee(SQLModel, table=True):
    """Course fee ledger entry; status is always auto-calculated server-side."""

    __tablename__ = "fees"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    student_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("students.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    course_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    enrollment_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("enrollments.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    total_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=sa.Column(sa.Numeric(10, 2), nullable=False),
    )
    paid_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=sa.Column(sa.Numeric(10, 2), nullable=False),
    )
    currency: str = Field(default="PKR", max_length=10)
    status: str = Field(default="pending", max_length=20, index=True)
    due_date: Optional[date] = Field(
        default=None,
        sa_column=sa.Column(sa.Date(), nullable=True),
    )
    paid_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True),
    )
    payment_method: Optional[str] = Field(default=None, max_length=60)
    reference_number: Optional[str] = Field(default=None, max_length=120)
    notes: Optional[str] = Field(default=None, sa_column=sa.Column(sa.Text(), nullable=True))
    recorded_by_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )

    def sync_status(self) -> str:
        """Recompute status from total_amount and paid_amount."""
        self.status = compute_fee_status(self.total_amount, self.paid_amount)
        if self.status == "paid" and self.paid_at is None:
            self.paid_at = utcnow()
        return self.status

    def model_post_init(self, __context: Any) -> None:
        self.status = compute_fee_status(self.total_amount, self.paid_amount)


@event.listens_for(Fee, "before_insert")
@event.listens_for(Fee, "before_update")
def _sync_fee_status_before_persist(_mapper: Any, _connection: Any, target: Fee) -> None:
    """Enforce auto-calculated fee status even if mutated directly before commit."""
    target.sync_status()


class Announcement(SQLModel, table=True):
    """Notice published by admins for institute students (global or per-course)."""

    __tablename__ = "announcements"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    course_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    title: str = Field(max_length=200)
    content: str = Field(sa_column=sa.Column(sa.Text(), nullable=False))
    priority: str = Field(default="normal", max_length=20, index=True)
    is_published: bool = Field(default=True, index=True)
    published_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    created_by_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )


class Certificate(SQLModel, table=True):
    """Issued completion certificate with public verification code."""

    __tablename__ = "certificates"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    student_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("students.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    course_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
    )
    enrollment_id: uuid.UUID = Field(
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("enrollments.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
            index=True,
        ),
    )
    certificate_number: str = Field(max_length=80, unique=True, index=True)
    verification_code: str = Field(max_length=80, unique=True, index=True)
    grade: Optional[str] = Field(default=None, max_length=20)
    issued_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    issued_by_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    is_revoked: bool = Field(default=False, index=True)
    revoked_reason: Optional[str] = Field(default=None, max_length=300)
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )


class InstituteInquiry(SQLModel, table=True):
    """Public course / admission enquiry submitted on the Institute section."""

    __tablename__ = "institute_inquiries"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    full_name: str = Field(max_length=160)
    email: str = Field(max_length=255, index=True)
    phone: Optional[str] = Field(default=None, max_length=40)
    course_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("courses.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    message: str = Field(sa_column=sa.Column(sa.Text(), nullable=False))
    status: str = Field(default="new", max_length=20, index=True)
    admin_notes: Optional[str] = Field(
        default=None,
        sa_column=sa.Column(sa.Text(), nullable=True),
    )
    is_sample: bool = Field(default=False, index=True)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False, index=True),
    )
    updated_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False),
    )
    deleted_at: Optional[datetime] = Field(
        default=None,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=True, index=True),
    )


class AuditLog(SQLModel, table=True):
    """Immutable security and admin action audit trail."""

    __tablename__ = "audit_logs"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    actor_id: Optional[uuid.UUID] = Field(
        default=None,
        sa_column=sa.Column(
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
            index=True,
        ),
    )
    actor_email: Optional[str] = Field(default=None, max_length=255)
    actor_role: Optional[str] = Field(default=None, max_length=32)
    action: str = Field(max_length=120, index=True)
    entity_type: str = Field(max_length=80, index=True)
    entity_id: Optional[str] = Field(default=None, max_length=80, index=True)
    details: dict[str, Any] = Field(
        default_factory=dict,
        sa_column=sa.Column(_JSON_TYPE, nullable=False),
    )
    ip_address: Optional[str] = Field(default=None, max_length=64)
    created_at: datetime = Field(
        default_factory=utcnow,
        sa_column=sa.Column(sa.DateTime(timezone=True), nullable=False, index=True),
    )
