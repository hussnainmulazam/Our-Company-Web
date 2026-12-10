"""Module 9 full end-to-end & removable sample seed tests across Company + Institute."""

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.security import create_access_token
from app.models.careers import JobPosting
from app.models.institute import Course, Instructor, Student
from app.models.user import User
from scripts.seed_institute_samples import (
    SAMPLE_COURSES,
    SAMPLE_STUDENT_ACTIVE_EMAIL,
    SAMPLE_STUDENT_DEMO_PASSWORD,
    SAMPLE_STUDENT_GRAD_EMAIL,
    remove_institute_samples,
    seed_institute_samples,
)


def _bearer(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def test_sample_seed_idempotent_and_one_command_removal_preserves_real_data(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    admin_headers = _bearer(admin_user)

    # Create a real non-sample course & instructor that MUST survive sample cleanup
    real_inst = client.post(
        "/api/v1/institute/admin/instructors",
        headers=admin_headers,
        json={"full_name": "Real Permanent Instructor", "title": "Staff Architect"},
    ).json()["data"]
    real_course = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Real Enterprise Systems Course",
            "description": "Real production course outside sample seed data.",
            "category": "Architecture",
            "level": "advanced",
            "duration": "8 Weeks",
            "fee": 50000,
            "total_seats": 20,
            "instructor_id": real_inst["id"],
            "status": "active",
        },
    ).json()["data"]

    # Seed twice -> second run adds 0 duplicates
    first_counts = seed_institute_samples(session)
    assert first_counts["courses"] == len(SAMPLE_COURSES)
    assert first_counts["instructors"] == 2
    assert first_counts["certificates"] == 1

    second_counts = seed_institute_samples(session)
    assert all(v == 0 for v in second_counts.values())

    # All 4 sample courses + 1 real course visible publicly
    public_list = client.get("/api/v1/institute/courses?page_size=20").json()["data"]
    assert public_list["total"] == 5

    # Public verification works for seeded sample certificate
    verify = client.get("/api/v1/institute/verify/AIV-VER-SAMPLE001")
    assert verify.status_code == 200
    assert verify.json()["data"]["valid"] is True

    # Sample student login works & shows real seeded enrollments/fees/certificates
    login = client.post(
        "/api/v1/institute/auth/login",
        json={"email": SAMPLE_STUDENT_GRAD_EMAIL, "password": SAMPLE_STUDENT_DEMO_PASSWORD},
    )
    assert login.status_code == 200
    certs = client.get("/api/v1/institute/student/certificates").json()["data"]
    assert len(certs) == 1 and certs[0]["certificate_number"] == "AIV-CERT-SAMPLE-001"
    client.post("/api/v1/institute/auth/logout")

    # One-command removal clears ALL sample rows while keeping real admin, courses & instructors
    removed = remove_institute_samples(session)
    assert removed["courses"] == len(SAMPLE_COURSES)
    assert removed["students"] == 2
    assert removed["sample_student_users"] == 2

    public_after = client.get("/api/v1/institute/courses?page_size=20").json()["data"]
    assert public_after["total"] == 1
    assert public_after["items"][0]["id"] == real_course["id"]
    assert session.exec(select(User).where(User.id == admin_user.id)).first() is not None
    assert session.exec(select(User).where(User.email == SAMPLE_STUDENT_ACTIVE_EMAIL)).first() is None
    assert session.exec(select(Course).where(Course.is_sample == True)).all() == []  # noqa: E712
    assert session.exec(select(Instructor).where(Instructor.is_sample == True)).all() == []  # noqa: E712
    assert session.exec(select(Student).where(Student.is_sample == True)).all() == []  # noqa: E712


def test_complete_end_to_end_company_careers_admin_and_student_platform(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    admin_headers = _bearer(admin_user)

    # 1. Company site & job portal health unaffected
    assert client.get("/ready").status_code == 200
    jobs = client.get("/api/v1/careers/jobs").json()["items"]
    assert isinstance(jobs, list) and len(session.exec(select(JobPosting)).all()) >= 0

    # 2. Admin creates Instructor + Active Course -> visible publicly -> updated -> hidden when inactive
    inst = client.post(
        "/api/v1/institute/admin/instructors",
        headers=admin_headers,
        json={"full_name": "E2E Architect", "title": "Principal Engineer"},
    ).json()["data"]
    course = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "E2E Production Systems",
            "description": "End-to-end systems engineering with automated verification.",
            "category": "Systems",
            "level": "intermediate",
            "duration": "8 Weeks",
            "fee": 30000,
            "total_seats": 10,
            "instructor_id": inst["id"],
            "status": "active",
            "is_featured": True,
        },
    ).json()["data"]
    assert client.get(f"/api/v1/institute/courses/{course['slug']}").status_code == 200

    upd = client.patch(
        f"/api/v1/institute/admin/courses/{course['id']}",
        headers=admin_headers,
        json={"title": "E2E Production Systems v2", "fee": 35000},
    ).json()["data"]
    assert upd["title"] == "E2E Production Systems v2" and upd["fee"] == 35000.0

    # Toggle inactive -> disappears publicly -> toggle back active
    assert (
        client.patch(
            f"/api/v1/institute/admin/courses/{course['id']}/toggle-status",
            headers=admin_headers,
        ).json()["data"]["status"]
        == "inactive"
    )
    assert client.get(f"/api/v1/institute/courses/{course['slug']}").status_code == 404
    assert (
        client.patch(
            f"/api/v1/institute/admin/courses/{course['id']}/toggle-status",
            headers=admin_headers,
        ).json()["data"]["status"]
        == "active"
    )

    # 3. Student A signs up (cannot self-elevate to admin), enrolls -> Admin approves into Batch
    s_a = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Student Alpha",
            "email": "e2e-alpha@aivontech.com",
            "password": "StrongAlphaPass!91",
            "role": "admin",
        },
    )
    assert s_a.status_code == 201 and s_a.json()["data"]["user"]["role"] == "student"
    u_a = session.exec(select(User).where(User.email == "e2e-alpha@aivontech.com")).first()
    assert u_a is not None
    a_headers = _bearer(u_a)

    # Admin routes strictly reject student token with 403
    assert client.get("/api/v1/institute/admin/overview", headers=a_headers).status_code == 403

    enr_a = client.post(
        "/api/v1/institute/student/enrollments",
        headers=a_headers,
        json={"course_id": course["id"]},
    ).json()["data"]
    batch = client.post(
        "/api/v1/institute/admin/batches",
        headers=admin_headers,
        json={"course_id": course["id"], "instructor_id": inst["id"], "name": "Cohort Alpha", "timing": "Sat 10:00", "status": "active"},
    ).json()["data"]
    client.patch(
        f"/api/v1/institute/admin/enrollments/{enr_a['id']}",
        headers=admin_headers,
        json={"status": "active", "batch_id": batch["id"], "progress_percent": 100},
    )

    # 4. Attendance + Results + Partial/Paid Fee + Announcement + Certificate PDF + Public Verify
    stu_a_id = enr_a["student_id"]
    client.post(
        "/api/v1/institute/admin/attendance/bulk",
        headers=admin_headers,
        json={"batch_id": batch["id"], "attendance_date": "2026-12-10", "entries": [{"student_id": stu_a_id, "status": "present"}]},
    )
    client.post(
        "/api/v1/institute/admin/results",
        headers=admin_headers,
        json={"student_id": stu_a_id, "course_id": course["id"], "enrollment_id": enr_a["id"], "assessment_title": "Final", "assessment_type": "final", "marks_obtained": 92, "max_marks": 100},
    )
    fee = client.post(
        "/api/v1/institute/admin/fees",
        headers=admin_headers,
        json={"student_id": stu_a_id, "course_id": course["id"], "enrollment_id": enr_a["id"], "total_amount": 35000, "paid_amount": 15000, "status": "paid"},
    ).json()["data"]
    assert fee["status"] == "partial"
    assert (
        client.post(
            f"/api/v1/institute/admin/fees/{fee['id']}/payments",
            headers=admin_headers,
            json={"amount": 20000},
        ).json()["data"]["status"]
        == "paid"
    )
    client.post(
        "/api/v1/institute/admin/announcements",
        headers=admin_headers,
        json={"course_id": course["id"], "title": "Graduation Notice", "content": "Certificates are live.", "is_published": True},
    )
    client.patch(
        f"/api/v1/institute/admin/enrollments/{enr_a['id']}",
        headers=admin_headers,
        json={"status": "completed", "progress_percent": 100},
    )
    cert = client.post(
        "/api/v1/institute/admin/certificates",
        headers=admin_headers,
        json={"enrollment_id": enr_a["id"]},
    ).json()["data"]

    assert client.get("/api/v1/institute/student/attendance", headers=a_headers).json()["data"]["attendance_percentage"] == 100.0
    assert len(client.get("/api/v1/institute/student/results", headers=a_headers).json()["data"]) == 1
    assert client.get("/api/v1/institute/student/fees", headers=a_headers).json()["data"]["summary"]["total_pending"] == 0.0
    assert len(client.get("/api/v1/institute/student/announcements", headers=a_headers).json()["data"]) == 1
    assert client.get(f"/api/v1/institute/student/certificates/{cert['id']}/download", headers=a_headers).content.startswith(b"%PDF-1.4")
    assert client.get(f"/api/v1/institute/verify/{cert['verification_code']}").json()["data"]["valid"] is True

    # 5. Student B strict data isolation
    client.post("/api/v1/institute/auth/logout")
    client.post(
        "/api/v1/institute/auth/signup",
        json={"name": "Student Beta", "email": "e2e-beta@aivontech.com", "password": "StrongBetaPass!92"},
    )
    u_b = session.exec(select(User).where(User.email == "e2e-beta@aivontech.com")).first()
    assert u_b is not None
    b_headers = _bearer(u_b)
    assert client.get(f"/api/v1/institute/student/certificates/{cert['id']}/download", headers=b_headers).status_code == 404
    assert client.get("/api/v1/institute/student/results", headers=b_headers).json()["data"] == []
    assert client.get("/api/v1/institute/student/fees", headers=b_headers).json()["data"]["items"] == []
    assert client.get("/api/v1/institute/student/enrollments", headers=b_headers).json()["data"] == []
