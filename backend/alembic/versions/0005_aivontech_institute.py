"""Add AivonTech Institute tables and audit_logs.

Revision ID: 0005_aivontech_institute
Revises: 0004_admin_jobs_and_apps
Create Date: 2026-12-08 00:00:00.000000

"""
from typing import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0005_aivontech_institute"
down_revision: str | Sequence[str] | None = "0004_admin_jobs_and_apps"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_JSON_TYPE = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "instructors",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=40), nullable=True),
        sa.Column("title", sa.String(length=160), nullable=True),
        sa.Column("specialization", sa.String(length=200), nullable=True),
        sa.Column("bio", sa.Text(), nullable=True),
        sa.Column("avatar_url", sa.String(length=1024), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_instructors_email", "instructors", ["email"], unique=False)
    op.create_index("ix_instructors_is_active", "instructors", ["is_active"], unique=False)
    op.create_index("ix_instructors_is_sample", "instructors", ["is_sample"], unique=False)
    op.create_index("ix_instructors_deleted_at", "instructors", ["deleted_at"], unique=False)

    op.create_table(
        "courses",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("slug", sa.String(length=220), nullable=False),
        sa.Column("short_description", sa.String(length=500), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("syllabus", _JSON_TYPE, nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("level", sa.String(length=40), nullable=False),
        sa.Column("duration", sa.String(length=100), nullable=False),
        sa.Column("fee", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False),
        sa.Column("instructor_id", sa.Uuid(), nullable=True),
        sa.Column("thumbnail_url", sa.String(length=1024), nullable=True),
        sa.Column("total_seats", sa.Integer(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("is_featured", sa.Boolean(), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_by_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["instructor_id"], ["instructors.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_courses_slug", "courses", ["slug"], unique=True)
    op.create_index("ix_courses_category", "courses", ["category"], unique=False)
    op.create_index("ix_courses_level", "courses", ["level"], unique=False)
    op.create_index("ix_courses_instructor_id", "courses", ["instructor_id"], unique=False)
    op.create_index("ix_courses_status", "courses", ["status"], unique=False)
    op.create_index("ix_courses_is_featured", "courses", ["is_featured"], unique=False)
    op.create_index("ix_courses_is_sample", "courses", ["is_sample"], unique=False)
    op.create_index("ix_courses_deleted_at", "courses", ["deleted_at"], unique=False)

    op.create_table(
        "batches",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("instructor_id", sa.Uuid(), nullable=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("timing", sa.String(length=160), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["instructor_id"], ["instructors.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_batches_course_id", "batches", ["course_id"], unique=False)
    op.create_index("ix_batches_instructor_id", "batches", ["instructor_id"], unique=False)
    op.create_index("ix_batches_status", "batches", ["status"], unique=False)
    op.create_index("ix_batches_is_sample", "batches", ["is_sample"], unique=False)
    op.create_index("ix_batches_deleted_at", "batches", ["deleted_at"], unique=False)

    op.create_table(
        "students",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("enrollment_code", sa.String(length=40), nullable=False),
        sa.Column("phone", sa.String(length=40), nullable=True),
        sa.Column("city", sa.String(length=120), nullable=True),
        sa.Column("education", sa.String(length=200), nullable=True),
        sa.Column("guardian_name", sa.String(length=160), nullable=True),
        sa.Column("guardian_phone", sa.String(length=40), nullable=True),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("bio", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_students_user_id", "students", ["user_id"], unique=True)
    op.create_index("ix_students_enrollment_code", "students", ["enrollment_code"], unique=True)
    op.create_index("ix_students_is_active", "students", ["is_active"], unique=False)
    op.create_index("ix_students_is_sample", "students", ["is_sample"], unique=False)
    op.create_index("ix_students_deleted_at", "students", ["deleted_at"], unique=False)

    op.create_table(
        "enrollments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("progress_percent", sa.Integer(), nullable=False),
        sa.Column("application_notes", sa.Text(), nullable=True),
        sa.Column("admin_notes", sa.Text(), nullable=True),
        sa.Column("applied_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["batch_id"], ["batches.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_enrollments_student_id", "enrollments", ["student_id"], unique=False)
    op.create_index("ix_enrollments_course_id", "enrollments", ["course_id"], unique=False)
    op.create_index("ix_enrollments_batch_id", "enrollments", ["batch_id"], unique=False)
    op.create_index("ix_enrollments_status", "enrollments", ["status"], unique=False)
    op.create_index("ix_enrollments_is_sample", "enrollments", ["is_sample"], unique=False)
    op.create_index("ix_enrollments_deleted_at", "enrollments", ["deleted_at"], unique=False)
    op.create_index(
        "uq_active_enrollment_student_course",
        "enrollments",
        ["student_id", "course_id"],
        unique=True,
        postgresql_where=sa.text("status != 'dropped' AND deleted_at IS NULL"),
        sqlite_where=sa.text("status != 'dropped' AND deleted_at IS NULL"),
    )

    op.create_table(
        "attendance",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("enrollment_id", sa.Uuid(), nullable=True),
        sa.Column("attendance_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("remarks", sa.String(length=300), nullable=True),
        sa.Column("marked_by_id", sa.Uuid(), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["batch_id"], ["batches.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["enrollment_id"], ["enrollments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["marked_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "batch_id",
            "student_id",
            "attendance_date",
            name="uq_attendance_batch_student_date",
        ),
    )
    op.create_index("ix_attendance_batch_id", "attendance", ["batch_id"], unique=False)
    op.create_index("ix_attendance_student_id", "attendance", ["student_id"], unique=False)
    op.create_index("ix_attendance_enrollment_id", "attendance", ["enrollment_id"], unique=False)
    op.create_index("ix_attendance_attendance_date", "attendance", ["attendance_date"], unique=False)
    op.create_index("ix_attendance_status", "attendance", ["status"], unique=False)
    op.create_index("ix_attendance_is_sample", "attendance", ["is_sample"], unique=False)

    op.create_table(
        "results",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("enrollment_id", sa.Uuid(), nullable=True),
        sa.Column("assessment_title", sa.String(length=160), nullable=False),
        sa.Column("assessment_type", sa.String(length=40), nullable=False),
        sa.Column("marks_obtained", sa.Numeric(precision=8, scale=2), nullable=False),
        sa.Column("max_marks", sa.Numeric(precision=8, scale=2), nullable=False),
        sa.Column("grade", sa.String(length=16), nullable=True),
        sa.Column("remarks", sa.String(length=500), nullable=True),
        sa.Column("evaluated_by_id", sa.Uuid(), nullable=True),
        sa.Column("evaluated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["enrollment_id"], ["enrollments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["evaluated_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_results_student_id", "results", ["student_id"], unique=False)
    op.create_index("ix_results_course_id", "results", ["course_id"], unique=False)
    op.create_index("ix_results_enrollment_id", "results", ["enrollment_id"], unique=False)
    op.create_index("ix_results_is_sample", "results", ["is_sample"], unique=False)
    op.create_index("ix_results_deleted_at", "results", ["deleted_at"], unique=False)

    op.create_table(
        "fees",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("enrollment_id", sa.Uuid(), nullable=True),
        sa.Column("total_amount", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("paid_amount", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("currency", sa.String(length=10), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("payment_method", sa.String(length=60), nullable=True),
        sa.Column("reference_number", sa.String(length=120), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("recorded_by_id", sa.Uuid(), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["enrollment_id"], ["enrollments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["recorded_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_fees_student_id", "fees", ["student_id"], unique=False)
    op.create_index("ix_fees_course_id", "fees", ["course_id"], unique=False)
    op.create_index("ix_fees_enrollment_id", "fees", ["enrollment_id"], unique=False)
    op.create_index("ix_fees_status", "fees", ["status"], unique=False)
    op.create_index("ix_fees_is_sample", "fees", ["is_sample"], unique=False)
    op.create_index("ix_fees_deleted_at", "fees", ["deleted_at"], unique=False)

    op.create_table(
        "announcements",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("priority", sa.String(length=20), nullable=False),
        sa.Column("is_published", sa.Boolean(), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_by_id", sa.Uuid(), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_announcements_course_id", "announcements", ["course_id"], unique=False)
    op.create_index("ix_announcements_priority", "announcements", ["priority"], unique=False)
    op.create_index("ix_announcements_is_published", "announcements", ["is_published"], unique=False)
    op.create_index("ix_announcements_is_sample", "announcements", ["is_sample"], unique=False)
    op.create_index("ix_announcements_deleted_at", "announcements", ["deleted_at"], unique=False)

    op.create_table(
        "certificates",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("course_id", sa.Uuid(), nullable=False),
        sa.Column("enrollment_id", sa.Uuid(), nullable=False),
        sa.Column("certificate_number", sa.String(length=80), nullable=False),
        sa.Column("verification_code", sa.String(length=80), nullable=False),
        sa.Column("grade", sa.String(length=20), nullable=True),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("issued_by_id", sa.Uuid(), nullable=True),
        sa.Column("is_revoked", sa.Boolean(), nullable=False),
        sa.Column("revoked_reason", sa.String(length=300), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["enrollment_id"], ["enrollments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["issued_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_certificates_student_id", "certificates", ["student_id"], unique=False)
    op.create_index("ix_certificates_course_id", "certificates", ["course_id"], unique=False)
    op.create_index("ix_certificates_enrollment_id", "certificates", ["enrollment_id"], unique=True)
    op.create_index("ix_certificates_certificate_number", "certificates", ["certificate_number"], unique=True)
    op.create_index("ix_certificates_verification_code", "certificates", ["verification_code"], unique=True)
    op.create_index("ix_certificates_is_revoked", "certificates", ["is_revoked"], unique=False)
    op.create_index("ix_certificates_is_sample", "certificates", ["is_sample"], unique=False)
    op.create_index("ix_certificates_deleted_at", "certificates", ["deleted_at"], unique=False)

    op.create_table(
        "institute_inquiries",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("phone", sa.String(length=40), nullable=True),
        sa.Column("course_id", sa.Uuid(), nullable=True),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("admin_notes", sa.Text(), nullable=True),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_institute_inquiries_email", "institute_inquiries", ["email"], unique=False)
    op.create_index("ix_institute_inquiries_course_id", "institute_inquiries", ["course_id"], unique=False)
    op.create_index("ix_institute_inquiries_status", "institute_inquiries", ["status"], unique=False)
    op.create_index("ix_institute_inquiries_is_sample", "institute_inquiries", ["is_sample"], unique=False)
    op.create_index("ix_institute_inquiries_created_at", "institute_inquiries", ["created_at"], unique=False)
    op.create_index("ix_institute_inquiries_deleted_at", "institute_inquiries", ["deleted_at"], unique=False)

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("actor_email", sa.String(length=255), nullable=True),
        sa.Column("actor_role", sa.String(length=32), nullable=True),
        sa.Column("action", sa.String(length=120), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("entity_id", sa.String(length=80), nullable=True),
        sa.Column("details", _JSON_TYPE, nullable=False),
        sa.Column("ip_address", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_audit_logs_actor_id", "audit_logs", ["actor_id"], unique=False)
    op.create_index("ix_audit_logs_action", "audit_logs", ["action"], unique=False)
    op.create_index("ix_audit_logs_entity_type", "audit_logs", ["entity_type"], unique=False)
    op.create_index("ix_audit_logs_entity_id", "audit_logs", ["entity_id"], unique=False)
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_audit_logs_created_at", table_name="audit_logs")
    op.drop_index("ix_audit_logs_entity_id", table_name="audit_logs")
    op.drop_index("ix_audit_logs_entity_type", table_name="audit_logs")
    op.drop_index("ix_audit_logs_action", table_name="audit_logs")
    op.drop_index("ix_audit_logs_actor_id", table_name="audit_logs")
    op.drop_table("audit_logs")

    op.drop_index("ix_institute_inquiries_deleted_at", table_name="institute_inquiries")
    op.drop_index("ix_institute_inquiries_created_at", table_name="institute_inquiries")
    op.drop_index("ix_institute_inquiries_is_sample", table_name="institute_inquiries")
    op.drop_index("ix_institute_inquiries_status", table_name="institute_inquiries")
    op.drop_index("ix_institute_inquiries_course_id", table_name="institute_inquiries")
    op.drop_index("ix_institute_inquiries_email", table_name="institute_inquiries")
    op.drop_table("institute_inquiries")

    op.drop_index("ix_certificates_deleted_at", table_name="certificates")
    op.drop_index("ix_certificates_is_sample", table_name="certificates")
    op.drop_index("ix_certificates_is_revoked", table_name="certificates")
    op.drop_index("ix_certificates_verification_code", table_name="certificates")
    op.drop_index("ix_certificates_certificate_number", table_name="certificates")
    op.drop_index("ix_certificates_enrollment_id", table_name="certificates")
    op.drop_index("ix_certificates_course_id", table_name="certificates")
    op.drop_index("ix_certificates_student_id", table_name="certificates")
    op.drop_table("certificates")

    op.drop_index("ix_announcements_deleted_at", table_name="announcements")
    op.drop_index("ix_announcements_is_sample", table_name="announcements")
    op.drop_index("ix_announcements_is_published", table_name="announcements")
    op.drop_index("ix_announcements_priority", table_name="announcements")
    op.drop_index("ix_announcements_course_id", table_name="announcements")
    op.drop_table("announcements")

    op.drop_index("ix_fees_deleted_at", table_name="fees")
    op.drop_index("ix_fees_is_sample", table_name="fees")
    op.drop_index("ix_fees_status", table_name="fees")
    op.drop_index("ix_fees_enrollment_id", table_name="fees")
    op.drop_index("ix_fees_course_id", table_name="fees")
    op.drop_index("ix_fees_student_id", table_name="fees")
    op.drop_table("fees")

    op.drop_index("ix_results_deleted_at", table_name="results")
    op.drop_index("ix_results_is_sample", table_name="results")
    op.drop_index("ix_results_enrollment_id", table_name="results")
    op.drop_index("ix_results_course_id", table_name="results")
    op.drop_index("ix_results_student_id", table_name="results")
    op.drop_table("results")

    op.drop_index("ix_attendance_is_sample", table_name="attendance")
    op.drop_index("ix_attendance_status", table_name="attendance")
    op.drop_index("ix_attendance_attendance_date", table_name="attendance")
    op.drop_index("ix_attendance_enrollment_id", table_name="attendance")
    op.drop_index("ix_attendance_student_id", table_name="attendance")
    op.drop_index("ix_attendance_batch_id", table_name="attendance")
    op.drop_table("attendance")

    op.drop_index("uq_active_enrollment_student_course", table_name="enrollments")
    op.drop_index("ix_enrollments_deleted_at", table_name="enrollments")
    op.drop_index("ix_enrollments_is_sample", table_name="enrollments")
    op.drop_index("ix_enrollments_status", table_name="enrollments")
    op.drop_index("ix_enrollments_batch_id", table_name="enrollments")
    op.drop_index("ix_enrollments_course_id", table_name="enrollments")
    op.drop_index("ix_enrollments_student_id", table_name="enrollments")
    op.drop_table("enrollments")

    op.drop_index("ix_students_deleted_at", table_name="students")
    op.drop_index("ix_students_is_sample", table_name="students")
    op.drop_index("ix_students_is_active", table_name="students")
    op.drop_index("ix_students_enrollment_code", table_name="students")
    op.drop_index("ix_students_user_id", table_name="students")
    op.drop_table("students")

    op.drop_index("ix_batches_deleted_at", table_name="batches")
    op.drop_index("ix_batches_is_sample", table_name="batches")
    op.drop_index("ix_batches_status", table_name="batches")
    op.drop_index("ix_batches_instructor_id", table_name="batches")
    op.drop_index("ix_batches_course_id", table_name="batches")
    op.drop_table("batches")

    op.drop_index("ix_courses_deleted_at", table_name="courses")
    op.drop_index("ix_courses_is_sample", table_name="courses")
    op.drop_index("ix_courses_is_featured", table_name="courses")
    op.drop_index("ix_courses_status", table_name="courses")
    op.drop_index("ix_courses_instructor_id", table_name="courses")
    op.drop_index("ix_courses_level", table_name="courses")
    op.drop_index("ix_courses_category", table_name="courses")
    op.drop_index("ix_courses_slug", table_name="courses")
    op.drop_table("courses")

    op.drop_index("ix_instructors_deleted_at", table_name="instructors")
    op.drop_index("ix_instructors_is_sample", table_name="instructors")
    op.drop_index("ix_instructors_is_active", table_name="instructors")
    op.drop_index("ix_instructors_email", table_name="instructors")
    op.drop_table("instructors")
