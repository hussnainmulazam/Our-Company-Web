"""Idempotent, clearly marked & one-command removable sample seed data for AivonTech Institute."""

from __future__ import annotations

import argparse
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlmodel import Session, select

from app.core.security import hash_password
from app.db.session import engine
from app.models.institute import (
    Announcement,
    Attendance,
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
from app.models.user import RefreshToken, User, utcnow

SAMPLE_STUDENT_ACTIVE_EMAIL = "sample.student.active@aivontech.com"
SAMPLE_STUDENT_GRAD_EMAIL = "sample.student.grad@aivontech.com"
SAMPLE_STUDENT_DEMO_PASSWORD = "SampleStudent!2026"

SAMPLE_INSTRUCTORS: list[dict] = [
    {
        "full_name": "Dr. Tariq Mahmood (Sample)",
        "title": "Principal AI Systems Architect",
        "specialization": "Agentic AI, RAG & Distributed Backends",
        "bio": "Sample faculty profile illustrating instructor-led cohorts at AivonTech Institute.",
    },
    {
        "full_name": "Sara Kamran (Sample)",
        "title": "Staff Cloud & Security Engineer",
        "specialization": "Kubernetes, AppSec & Full-Stack TypeScript",
        "bio": "Sample instructor profile leading full-stack SaaS and cloud DevOps tracks.",
    },
]

SAMPLE_COURSES: list[dict] = [
    {
        "slug": "sample-agentic-ai-rag-engineering",
        "title": "[Sample] Agentic AI & Enterprise RAG Engineering",
        "short_description": "Design multi-agent workflows, vector retrieval pipelines, and production guardrails.",
        "description": (
            "[Sample Program] Hands-on engineering cohort focused on building reliable AI agents, "
            "evaluation harnesses, and private LLM retrieval systems with FastAPI and Postgres."
        ),
        "category": "AI & Data Science",
        "level": "intermediate",
        "duration": "10 Weeks",
        "fee": Decimal("45000.00"),
        "currency": "PKR",
        "total_seats": 30,
        "is_featured": True,
        "instructor_idx": 0,
        "syllabus": [
            {
                "module": 1,
                "title": "Foundations of LLM Tool Calling & Structured Outputs",
                "duration": "3 Weeks",
                "topics": ["Schema validation", "Deterministic retries", "Prompt instrumentation"],
            },
            {
                "module": 2,
                "title": "Hybrid RAG, Embeddings & Vector Indexing",
                "duration": "4 Weeks",
                "topics": ["Chunking strategies", "pgvector search", "Citation grounding"],
            },
            {
                "module": 3,
                "title": "Evaluation, Safety & Cloud Deployment",
                "duration": "3 Weeks",
                "topics": ["Latency budgets", "Security guardrails", "Production monitoring"],
            },
        ],
    },
    {
        "slug": "sample-fullstack-nextjs-fastapi",
        "title": "[Sample] Full-Stack Next.js & FastAPI SaaS Bootcamp",
        "short_description": "Ship secure multi-tenant web applications with TypeScript, React, Python, and SQL.",
        "description": (
            "[Sample Program] Build production SaaS backends and modern App Router frontends featuring "
            "role-based access control, migrations, and automated testing."
        ),
        "category": "Web Development",
        "level": "beginner",
        "duration": "12 Weeks",
        "fee": Decimal("40000.00"),
        "currency": "PKR",
        "total_seats": 35,
        "is_featured": True,
        "instructor_idx": 1,
        "syllabus": [
            {
                "module": 1,
                "title": "Modern TypeScript, Next.js App Router & UI Systems",
                "duration": "4 Weeks",
                "topics": ["Server & Client boundaries", "Responsive layouts", "Accessible forms"],
            },
            {
                "module": 2,
                "title": "FastAPI APIs, SQLModel & Alembic Migrations",
                "duration": "4 Weeks",
                "topics": ["Relational schemas", "Argon2id auth & cookies", "RBAC guards"],
            },
            {
                "module": 3,
                "title": "Pytest, CI/CD & Production Hardening",
                "duration": "4 Weeks",
                "topics": ["End-to-end tests", "Rate limiting", "Observability"],
            },
        ],
    },
    {
        "slug": "sample-cloud-devops-kubernetes",
        "title": "[Sample] Cloud DevOps, Docker & Kubernetes Mastery",
        "short_description": "Automate container delivery, zero-downtime deployments, and observability pipelines.",
        "description": (
            "[Sample Program] Practical infrastructure engineering covering Dockerfiles, Kubernetes "
            "workloads, Terraform modules, and incident response automation."
        ),
        "category": "Cloud & DevOps",
        "level": "intermediate",
        "duration": "8 Weeks",
        "fee": Decimal("48000.00"),
        "currency": "PKR",
        "total_seats": 25,
        "is_featured": False,
        "instructor_idx": 1,
        "syllabus": [
            {
                "module": 1,
                "title": "Linux Containers & Multi-Stage Builds",
                "duration": "3 Weeks",
                "topics": ["Minimal images", "Compose stacks", "Secrets management"],
            },
            {
                "module": 2,
                "title": "Kubernetes Orchestration & Ingress",
                "duration": "5 Weeks",
                "topics": ["Deployments & probes", "TLS & autoscaling", "Monitoring"],
            },
        ],
    },
    {
        "slug": "sample-applied-appsec",
        "title": "[Sample] Applied Application Security & AppSec",
        "short_description": "Audit web apps and APIs against OWASP Top 10, CSRF, injection, and auth flaws.",
        "description": (
            "[Sample Program] Offensive and defensive application security training tailored for "
            "backend and full-stack software engineers."
        ),
        "category": "Cybersecurity",
        "level": "advanced",
        "duration": "6 Weeks",
        "fee": Decimal("38000.00"),
        "currency": "PKR",
        "total_seats": 20,
        "is_featured": False,
        "instructor_idx": 0,
        "syllabus": [
            {
                "module": 1,
                "title": "Authentication, Session Isolation & Authorization Reviews",
                "duration": "3 Weeks",
                "topics": ["JWT pitfalls", "IDOR prevention", "CSRF defenses"],
            },
            {
                "module": 2,
                "title": "Automated Security Regression Suites",
                "duration": "3 Weeks",
                "topics": ["Dependency audits", "Upload validation", "Audit logging"],
            },
        ],
    },
]


def seed_institute_samples(session: Session) -> dict[str, int]:
    """Idempotently populate removable sample Institute data (all marked is_sample=True)."""
    now = utcnow()
    today = date.today()
    counts = {
        "instructors": 0,
        "courses": 0,
        "batches": 0,
        "students": 0,
        "enrollments": 0,
        "attendance": 0,
        "results": 0,
        "fees": 0,
        "announcements": 0,
        "certificates": 0,
        "inquiries": 0,
    }

    # 1. Instructors
    instructor_rows: list[Instructor] = []
    for item in SAMPLE_INSTRUCTORS:
        existing = session.exec(
            select(Instructor).where(
                Instructor.full_name == item["full_name"],
                Instructor.is_sample == True,  # noqa: E712
            )
        ).first()
        if existing is None:
            existing = Instructor(
                full_name=item["full_name"],
                title=item["title"],
                specialization=item["specialization"],
                bio=item["bio"],
                is_active=True,
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
            session.add(existing)
            session.flush()
            counts["instructors"] += 1
        instructor_rows.append(existing)

    # 2. Courses
    course_rows: list[Course] = []
    for item in SAMPLE_COURSES:
        existing = session.exec(select(Course).where(Course.slug == item["slug"])).first()
        if existing is None:
            existing = Course(
                slug=item["slug"],
                title=item["title"],
                short_description=item["short_description"],
                description=item["description"],
                syllabus=item["syllabus"],
                category=item["category"],
                level=item["level"],
                duration=item["duration"],
                fee=item["fee"],
                currency=item["currency"],
                instructor_id=instructor_rows[item["instructor_idx"]].id,
                total_seats=item["total_seats"],
                start_date=today + timedelta(days=14),
                status="active",
                is_featured=item["is_featured"],
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
            session.add(existing)
            session.flush()
            counts["courses"] += 1
        course_rows.append(existing)

    # 3. Batches
    batch_specs = [
        ("[Sample] Evening Cohort A", course_rows[0], instructor_rows[0], "Mon-Wed 19:00-21:00"),
        ("[Sample] Weekend Cohort B", course_rows[1], instructor_rows[1], "Sat-Sun 11:00-14:00"),
    ]
    batch_rows: list[Batch] = []
    for name, course, inst, timing in batch_specs:
        existing = session.exec(
            select(Batch).where(Batch.course_id == course.id, Batch.name == name)
        ).first()
        if existing is None:
            existing = Batch(
                course_id=course.id,
                instructor_id=inst.id,
                name=name,
                timing=timing,
                start_date=today - timedelta(days=7),
                end_date=today + timedelta(days=70),
                capacity=30,
                status="active",
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
            session.add(existing)
            session.flush()
            counts["batches"] += 1
        batch_rows.append(existing)

    # 4. Sample Students (Users role="student" + Student profiles)
    student_specs = [
        (SAMPLE_STUDENT_ACTIVE_EMAIL, "Amina Khalid (Sample)", "AIV-STU-SAMPLE01", "Lahore"),
        (SAMPLE_STUDENT_GRAD_EMAIL, "Zain Ul Abideen (Sample)", "AIV-STU-SAMPLE02", "Islamabad"),
    ]
    students: list[Student] = []
    hashed_pw = hash_password(SAMPLE_STUDENT_DEMO_PASSWORD)
    for email, name, code, city in student_specs:
        user = session.exec(select(User).where(User.email == email)).first()
        if user is None:
            user = User(
                email=email,
                name=name,
                hashed_password=hashed_pw,
                is_active=True,
                is_verified=True,
                role="student",
                created_at=now,
                updated_at=now,
            )
            session.add(user)
            session.flush()
        stu = session.exec(select(Student).where(Student.user_id == user.id)).first()
        if stu is None:
            stu = Student(
                user_id=user.id,
                enrollment_code=code,
                city=city,
                education="BS Computer Science",
                bio="Sample student profile for demonstrating My Learning portal features.",
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
            session.add(stu)
            session.flush()
            counts["students"] += 1
        students.append(stu)

    # 5. Enrollments (Active student in Course 0; Graduated student in Course 1)
    enr_specs = [
        (students[0], course_rows[0], batch_rows[0], "active", 45),
        (students[1], course_rows[1], batch_rows[1], "completed", 100),
    ]
    enrollments: list[Enrollment] = []
    for stu, course, batch, st_val, pct in enr_specs:
        enr = session.exec(
            select(Enrollment).where(
                Enrollment.student_id == stu.id,
                Enrollment.course_id == course.id,
                Enrollment.deleted_at.is_(None),
            )
        ).first()
        if enr is None:
            enr = Enrollment(
                student_id=stu.id,
                course_id=course.id,
                batch_id=batch.id,
                status=st_val,
                progress_percent=pct,
                approved_at=now,
                completed_at=now if st_val == "completed" else None,
                application_notes="Sample enrollment created by seed_institute_samples.",
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
            session.add(enr)
            session.flush()
            counts["enrollments"] += 1
        enrollments.append(enr)

    # 6. Attendance
    att_specs = [
        (batch_rows[0], students[0], enrollments[0], today - timedelta(days=2), "present", "On time"),
        (batch_rows[0], students[0], enrollments[0], today - timedelta(days=1), "present", "Completed lab"),
        (batch_rows[1], students[1], enrollments[1], today - timedelta(days=3), "present", "Capstone review"),
    ]
    for batch, stu, enr, att_date, status_val, remarks in att_specs:
        existing = session.exec(
            select(Attendance).where(
                Attendance.batch_id == batch.id,
                Attendance.student_id == stu.id,
                Attendance.attendance_date == att_date,
            )
        ).first()
        if existing is None:
            session.add(
                Attendance(
                    batch_id=batch.id,
                    student_id=stu.id,
                    enrollment_id=enr.id,
                    attendance_date=att_date,
                    status=status_val,
                    remarks=remarks,
                    is_sample=True,
                    created_at=now,
                    updated_at=now,
                )
            )
            counts["attendance"] += 1

    # 7. Results
    res_specs = [
        (students[0], course_rows[0], enrollments[0], "[Sample] RAG Architecture Lab", "assignment", Decimal("44"), Decimal("50"), "A"),
        (students[1], course_rows[1], enrollments[1], "[Sample] Capstone SaaS Defense", "final", Decimal("94"), Decimal("100"), "A+"),
    ]
    for stu, course, enr, title, atype, marks, max_m, grade in res_specs:
        existing = session.exec(
            select(Result).where(
                Result.student_id == stu.id,
                Result.course_id == course.id,
                Result.assessment_title == title,
                Result.deleted_at.is_(None),
            )
        ).first()
        if existing is None:
            session.add(
                Result(
                    student_id=stu.id,
                    course_id=course.id,
                    enrollment_id=enr.id,
                    assessment_title=title,
                    assessment_type=atype,
                    marks_obtained=marks,
                    max_marks=max_m,
                    grade=grade,
                    remarks="Sample evaluation score.",
                    evaluated_at=now,
                    is_sample=True,
                    created_at=now,
                    updated_at=now,
                )
            )
            counts["results"] += 1

    # 8. Auto-calculated Fees
    fee_specs = [
        (students[0], course_rows[0], enrollments[0], Decimal("45000.00"), Decimal("20000.00"), "SAMPLE-INV-101"),
        (students[1], course_rows[1], enrollments[1], Decimal("40000.00"), Decimal("40000.00"), "SAMPLE-INV-102"),
    ]
    for stu, course, enr, total_amt, paid_amt, ref_no in fee_specs:
        existing = session.exec(
            select(Fee).where(Fee.reference_number == ref_no, Fee.deleted_at.is_(None))
        ).first()
        if existing is None:
            fee_row = Fee(
                student_id=stu.id,
                course_id=course.id,
                enrollment_id=enr.id,
                total_amount=total_amt,
                paid_amount=paid_amt,
                currency="PKR",
                due_date=today + timedelta(days=15),
                paid_at=now if paid_amt >= total_amt else None,
                payment_method="Bank Transfer",
                reference_number=ref_no,
                notes="Sample invoice created by seed script.",
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
            fee_row.sync_status()
            session.add(fee_row)
            counts["fees"] += 1

    # 9. Announcements
    ann_specs = [
        (
            None,
            "[Sample] Winter Engineering Cohort Orientation",
            "Welcome to AivonTech Institute! Live labs and weekly mentor office hours are open.",
            "important",
        ),
        (
            course_rows[0].id,
            "[Sample] Agentic AI Lab Sandbox Credentials Ready",
            "Sample course notice: Please review Week 2 retrieval exercises before the next session.",
            "normal",
        ),
    ]
    for cid, title, content, priority in ann_specs:
        existing = session.exec(
            select(Announcement).where(Announcement.title == title, Announcement.deleted_at.is_(None))
        ).first()
        if existing is None:
            session.add(
                Announcement(
                    course_id=cid,
                    title=title,
                    content=content,
                    priority=priority,
                    is_published=True,
                    published_at=now,
                    is_sample=True,
                    created_at=now,
                    updated_at=now,
                )
            )
            counts["announcements"] += 1

    # 10. Sample Certificate for completed enrollment
    existing_cert = session.exec(
        select(Certificate).where(Certificate.certificate_number == "AIV-CERT-SAMPLE-001")
    ).first()
    if existing_cert is None:
        session.add(
            Certificate(
                student_id=students[1].id,
                course_id=course_rows[1].id,
                enrollment_id=enrollments[1].id,
                certificate_number="AIV-CERT-SAMPLE-001",
                verification_code="AIV-VER-SAMPLE001",
                grade="A+",
                issued_at=now,
                is_revoked=False,
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
        )
        counts["certificates"] += 1

    # 11. Sample Public Inquiry
    existing_inq = session.exec(
        select(InstituteInquiry).where(
            InstituteInquiry.email == "sample.prospect@aivontech.com",
            InstituteInquiry.is_sample == True,  # noqa: E712
        )
    ).first()
    if existing_inq is None:
        session.add(
            InstituteInquiry(
                full_name="Bilal Akram (Sample)",
                email="sample.prospect@aivontech.com",
                phone="+92 300 0000001",
                course_id=course_rows[0].id,
                message="[Sample] Interested in upcoming evening cohort schedule and prerequisites.",
                status="new",
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
        )
        counts["inquiries"] += 1

    session.commit()
    return counts


def remove_institute_samples(session: Session) -> dict[str, int]:
    """Delete ONLY rows marked is_sample=True cleanly in foreign-key-safe order."""
    removed: dict[str, int] = {}

    # Capture sample student user IDs before removing student profiles
    sample_user_ids = [
        uid
        for uid in session.exec(
            select(Student.user_id).where(Student.is_sample == True)  # noqa: E712
        ).all()
    ]

    for label, model in (
        ("certificates", Certificate),
        ("fees", Fee),
        ("results", Result),
        ("attendance", Attendance),
        ("announcements", Announcement),
        ("inquiries", InstituteInquiry),
        ("enrollments", Enrollment),
        ("batches", Batch),
        ("courses", Course),
        ("instructors", Instructor),
        ("students", Student),
    ):
        rows = session.exec(select(model).where(model.is_sample == True)).all()  # noqa: E712
        for row in rows:
            session.delete(row)
        removed[label] = len(rows)

    session.flush()

    removed_users = 0
    for uid in set(sample_user_ids):
        for rt in session.exec(select(RefreshToken).where(RefreshToken.user_id == uid)).all():
            session.delete(rt)
        usr = session.get(User, uid)
        if usr is not None and usr.role == "student":
            session.delete(usr)
            removed_users += 1
    removed["sample_student_users"] = removed_users

    session.commit()
    return removed


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Seed or cleanly remove clearly marked sample data for AivonTech Institute."
    )
    parser.add_argument(
        "--remove",
        action="store_true",
        help="Remove ALL is_sample=True institute records while preserving real data.",
    )
    args = parser.parse_args(argv)

    with Session(engine) as session:
        if args.remove:
            stats = remove_institute_samples(session)
            print("Removed sample institute data:", stats)
        else:
            stats = seed_institute_samples(session)
            print("Seeded sample institute data:", stats)
            print(
                f"Sample student logins: {SAMPLE_STUDENT_ACTIVE_EMAIL} / {SAMPLE_STUDENT_GRAD_EMAIL} "
                f"(password: {SAMPLE_STUDENT_DEMO_PASSWORD})"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
