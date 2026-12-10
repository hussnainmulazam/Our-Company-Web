"""Module 1 tests covering AivonTech Institute models, constraints, and migration 0005."""

from datetime import date
from decimal import Decimal
from pathlib import Path

from alembic import command
from alembic.config import Config
import pytest
from sqlalchemy import inspect
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, SQLModel

from app.core.security import hash_password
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
    compute_fee_status,
)
from app.models.user import User, utcnow

EXPECTED_INSTITUTE_TABLES = {
    "instructors",
    "courses",
    "batches",
    "students",
    "enrollments",
    "attendance",
    "results",
    "fees",
    "announcements",
    "certificates",
    "institute_inquiries",
    "audit_logs",
}

EXPECTED_EXISTING_TABLES = {
    "users",
    "oauth_accounts",
    "refresh_tokens",
    "verification_tokens",
    "contact_messages",
    "newsletter_subscribers",
    "job_postings",
    "job_applications",
    "job_application_files",
    "chat_sessions",
    "chat_messages",
}


def test_metadata_registers_all_institute_and_company_tables() -> None:
    tables = set(SQLModel.metadata.tables.keys())
    assert EXPECTED_INSTITUTE_TABLES.issubset(tables)
    assert EXPECTED_EXISTING_TABLES.issubset(tables)


def test_fee_status_auto_calculated_and_enforced_on_persist(session: Session) -> None:
    assert compute_fee_status(50000, 0) == "pending"
    assert compute_fee_status(50000, 12500) == "partial"
    assert compute_fee_status(50000, 50000) == "paid"
    assert compute_fee_status(50000, 60000) == "paid"
    assert compute_fee_status(0, 0) == "paid"

    student_user = User(
        email="fee-student@aivontech.com",
        name="Fee Student",
        hashed_password=hash_password("StudentPass!123"),
        is_active=True,
        is_verified=True,
        role="student",
    )
    session.add(student_user)
    session.flush()

    student = Student(user_id=student_user.id, enrollment_code="AIV-STU-0001")
    course = Course(
        title="Full Stack Web",
        slug="full-stack-web-fee",
        description="End-to-end engineering",
        category="Software Engineering",
        duration="12 Weeks",
        fee=Decimal("45000.00"),
    )
    session.add(student)
    session.add(course)
    session.flush()

    fee = Fee(
        student_id=student.id,
        course_id=course.id,
        total_amount=Decimal("45000.00"),
        paid_amount=Decimal("10000.00"),
        status="paid",  # attempt to override manually
    )
    assert fee.status == "partial"
    session.add(fee)
    session.commit()
    session.refresh(fee)
    assert fee.status == "partial"

    # Mutate directly before commit and attempt manual status override
    fee.paid_amount = Decimal("45000.00")
    fee.status = "pending"
    session.add(fee)
    session.commit()
    session.refresh(fee)
    assert fee.status == "paid"
    assert fee.paid_at is not None


def test_unique_active_enrollment_and_re_enroll_after_drop(session: Session) -> None:
    user = User(
        email="enroll-student@aivontech.com",
        name="Enroll Student",
        hashed_password=hash_password("StudentPass!123"),
        is_active=True,
        is_verified=True,
        role="student",
    )
    session.add(user)
    session.flush()

    student = Student(user_id=user.id, enrollment_code="AIV-STU-0002")
    course = Course(
        title="Applied AI Engineering",
        slug="applied-ai-engineering",
        description="LLM systems and production RAG",
        category="AI & Data",
        duration="10 Weeks",
        fee=Decimal("60000.00"),
        syllabus=[{"module": 1, "title": "Foundations", "topics": ["Embeddings", "Eval"]}],
    )
    session.add(student)
    session.add(course)
    session.commit()

    first = Enrollment(student_id=student.id, course_id=course.id, status="applied")
    session.add(first)
    session.commit()

    # Duplicate active/applied enrollment in same course must fail at DB index level
    duplicate = Enrollment(student_id=student.id, course_id=course.id, status="approved")
    session.add(duplicate)
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()

    # Once dropped, student can re-enroll in the same course
    first_db = session.get(Enrollment, first.id)
    assert first_db is not None
    first_db.status = "dropped"
    session.add(first_db)
    session.commit()

    re_enrolled = Enrollment(student_id=student.id, course_id=course.id, status="active")
    session.add(re_enrolled)
    session.commit()
    assert re_enrolled.id is not None


def test_attendance_uniqueness_and_institute_entities_persist(
    session: Session,
    admin_user: User,
) -> None:
    instructor = Instructor(
        full_name="Dr. Ayesha Tariq",
        email="ayesha@aivontech.com",
        title="Principal AI Architect",
        specialization="Distributed Systems",
    )
    session.add(instructor)
    session.flush()

    course = Course(
        title="Cloud & DevOps",
        slug="cloud-and-devops",
        description="Containers, CI/CD, Kubernetes",
        category="Cloud",
        duration="8 Weeks",
        fee=Decimal("35000.00"),
        instructor_id=instructor.id,
        created_by_id=admin_user.id,
        status="active",
    )
    session.add(course)
    session.flush()

    batch = Batch(
        course_id=course.id,
        instructor_id=instructor.id,
        name="Cohort-A",
        timing="Sat-Sun 10:00-13:00",
        status="active",
    )
    session.add(batch)

    student_user = User(
        email="att-student@aivontech.com",
        name="Attendance Student",
        hashed_password=hash_password("StudentPass!123"),
        is_active=True,
        is_verified=True,
        role="student",
    )
    session.add(student_user)
    session.flush()

    student = Student(user_id=student_user.id, enrollment_code="AIV-STU-0003")
    session.add(student)
    session.flush()

    enrollment = Enrollment(
        student_id=student.id,
        course_id=course.id,
        batch_id=batch.id,
        status="completed",
        progress_percent=100,
        completed_at=utcnow(),
    )
    session.add(enrollment)
    session.flush()

    att1 = Attendance(
        batch_id=batch.id,
        student_id=student.id,
        enrollment_id=enrollment.id,
        attendance_date=date(2026, 12, 8),
        status="present",
        marked_by_id=admin_user.id,
    )
    session.add(att1)
    session.commit()

    att_dup = Attendance(
        batch_id=batch.id,
        student_id=student.id,
        attendance_date=date(2026, 12, 8),
        status="absent",
    )
    session.add(att_dup)
    with pytest.raises(IntegrityError):
        session.commit()
    session.rollback()

    res = Result(
        student_id=student.id,
        course_id=course.id,
        enrollment_id=enrollment.id,
        assessment_title="Capstone Project",
        marks_obtained=Decimal("92.50"),
        max_marks=Decimal("100.00"),
        grade="A",
        evaluated_by_id=admin_user.id,
    )
    ann = Announcement(
        course_id=course.id,
        title="Orientation Schedule",
        content="Orientation starts Monday at 10 AM.",
        priority="important",
        created_by_id=admin_user.id,
    )
    cert = Certificate(
        student_id=student.id,
        course_id=course.id,
        enrollment_id=enrollment.id,
        certificate_number="AIV-CERT-2026-0001",
        verification_code="VERIFY-XYZ-123456",
        grade="A",
        issued_by_id=admin_user.id,
    )
    inq = InstituteInquiry(
        full_name="Bilal Ahmed",
        email="bilal@example.com",
        phone="03001234567",
        course_id=course.id,
        message="Interested in next Cloud cohort.",
    )
    audit = AuditLog(
        actor_id=admin_user.id,
        actor_email=admin_user.email,
        actor_role=admin_user.role,
        action="certificate.issue",
        entity_type="certificate",
        entity_id=str(cert.id),
        details={"certificate_number": cert.certificate_number},
        ip_address="127.0.0.1",
    )
    session.add_all([res, ann, cert, inq, audit])
    session.commit()

    assert cert.verification_code == "VERIFY-XYZ-123456"
    assert audit.details["certificate_number"] == "AIV-CERT-2026-0001"


def test_alembic_migration_0005_upgrade_and_downgrade_on_sqlite(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    db_file = tmp_path / "alembic_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", db_url)
    from app.core.config import get_settings

    get_settings.cache_clear()
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    try:
        command.upgrade(alembic_cfg, "head")
        from sqlalchemy import create_engine

        engine = create_engine(db_url)
        inspector = inspect(engine)
        upgraded_tables = set(inspector.get_table_names())
        assert EXPECTED_INSTITUTE_TABLES.issubset(upgraded_tables)
        assert EXPECTED_EXISTING_TABLES.issubset(upgraded_tables)
        engine.dispose()

        command.downgrade(alembic_cfg, "0004_admin_jobs_and_apps")
        engine = create_engine(db_url)
        inspector = inspect(engine)
        downgraded_tables = set(inspector.get_table_names())
        assert EXPECTED_INSTITUTE_TABLES.isdisjoint(downgraded_tables)
        assert EXPECTED_EXISTING_TABLES.issubset(downgraded_tables)
        engine.dispose()
    finally:
        get_settings.cache_clear()
