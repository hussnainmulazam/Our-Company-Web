"""Module 8 tests: Institute Overview dashboard counts (per course & per status) + Enquiries."""

import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.security import create_access_token
from app.models.institute import AuditLog, InstituteInquiry
from app.models.user import User


def _bearer(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def _signup_student(client: TestClient, *, name: str, email: str, password: str) -> dict:
    res = client.post(
        "/api/v1/institute/auth/signup",
        json={"name": name, "email": email, "password": password, "city": "Karachi"},
    )
    assert res.status_code == 201, res.text
    me = client.get("/api/v1/institute/student/me").json()["data"]
    client.post("/api/v1/institute/auth/logout")
    return me


def test_overview_metrics_and_enquiries_lifecycle(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    admin_headers = _bearer(admin_user)

    # 1. Setup 1 active course, 1 draft course, 1 instructor, 1 batch, 2 students
    inst = client.post(
        "/api/v1/institute/admin/instructors",
        headers=admin_headers,
        json={"full_name": "Bilal Siddiqui", "title": "Lead Cloud Architect"},
    ).json()["data"]

    course_active = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "DevOps & Platform Engineering",
            "description": "Terraform, Docker, Kubernetes, and observability at scale.",
            "category": "DevOps",
            "level": "intermediate",
            "duration": "10 Weeks",
            "fee": 48000,
            "total_seats": 10,
            "instructor_id": inst["id"],
            "status": "active",
        },
    ).json()["data"]

    course_draft = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Internal Beta Security Lab",
            "description": "Private upcoming course draft.",
            "category": "Security",
            "level": "advanced",
            "duration": "6 Weeks",
            "fee": 35000,
            "total_seats": 10,
            "status": "draft",
        },
    ).json()["data"]

    batch = client.post(
        "/api/v1/institute/admin/batches",
        headers=admin_headers,
        json={
            "course_id": course_active["id"],
            "instructor_id": inst["id"],
            "name": "DevOps Cohort 1",
            "timing": "Mon-Wed 19:00-21:00",
            "status": "active",
        },
    ).json()["data"]

    s1 = _signup_student(client, name="Ali Haider", email="ov-s1@aivontech.com", password="StrongPass!981")
    s2 = _signup_student(client, name="Sana Tariq", email="ov-s2@aivontech.com", password="StrongPass!982")
    u1 = session.exec(select(User).where(User.email == "ov-s1@aivontech.com")).first()
    u2 = session.exec(select(User).where(User.email == "ov-s2@aivontech.com")).first()
    assert u1 is not None and u2 is not None
    s1_headers = _bearer(u1)
    s2_headers = _bearer(u2)

    # RBAC checks
    assert client.get("/api/v1/institute/admin/overview").status_code == 401
    assert client.get("/api/v1/institute/admin/overview", headers=s1_headers).status_code == 403
    assert client.get("/api/v1/institute/admin/inquiries").status_code == 401
    assert client.get("/api/v1/institute/admin/inquiries", headers=s1_headers).status_code == 403

    # 2. Enrollments: s1 -> active, s2 -> stays applied ("new application")
    enr1 = client.post(
        "/api/v1/institute/student/enrollments",
        headers=s1_headers,
        json={"course_id": course_active["id"]},
    ).json()["data"]
    client.patch(
        f"/api/v1/institute/admin/enrollments/{enr1['id']}",
        headers=admin_headers,
        json={"status": "active", "batch_id": batch["id"], "progress_percent": 30},
    )
    client.post(
        "/api/v1/institute/student/enrollments",
        headers=s2_headers,
        json={"course_id": course_active["id"]},
    )

    # Auto fee invoice: total 48000, paid 18000 -> pending 30000 ("partial")
    client.post(
        "/api/v1/institute/admin/fees",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course_active["id"],
            "enrollment_id": enr1["id"],
            "total_amount": 48000,
            "paid_amount": 18000,
        },
    )

    # 3. Public Enquiries + Honeypot + Admin Lifecycle
    spam = client.post(
        "/api/v1/institute/inquiries",
        json={
            "full_name": "Spam Bot",
            "email": "bot@spam.example",
            "message": "Automated spam message with hidden link.",
            "website_hp": "https://spam.example",
        },
    )
    assert spam.status_code == 400

    draft_inq = client.post(
        "/api/v1/institute/inquiries",
        json={
            "full_name": "Prospective Student",
            "email": "lead@example.com",
            "course_id": course_draft["id"],
            "message": "Asking about a draft course.",
        },
    )
    assert draft_inq.status_code == 404

    inq1 = client.post(
        "/api/v1/institute/inquiries",
        json={
            "full_name": "Maham Javed",
            "email": "maham@example.com",
            "phone": "+92 300 1234567",
            "course_id": course_active["id"],
            "message": "Interested in weekend schedule options for DevOps.",
        },
    )
    assert inq1.status_code == 201, inq1.text
    inq1_data = inq1.json()["data"]
    assert inq1_data["status"] == "new"
    assert inq1_data["course_title"] == "DevOps & Platform Engineering"

    inq2 = client.post(
        "/api/v1/institute/inquiries",
        json={
            "full_name": "Usama Qureshi",
            "email": "usama@example.com",
            "message": "General inquiry regarding corporate training packages.",
        },
    ).json()["data"]

    # Update inq2 -> contacted, delete later
    upd_inq2 = client.patch(
        f"/api/v1/institute/admin/inquiries/{inq2['id']}",
        headers=admin_headers,
        json={"status": "contacted", "admin_notes": "Sent brochure via email."},
    )
    assert upd_inq2.status_code == 200
    assert upd_inq2.json()["data"]["status"] == "contacted"

    # 4. Verify Overview Dashboard Counts (KPIs + Per Status + Per Course)
    ov_res = client.get("/api/v1/institute/admin/overview", headers=admin_headers)
    assert ov_res.status_code == 200, ov_res.text
    ov = ov_res.json()["data"]

    assert ov["total_students"] == 2
    assert ov["active_students"] == 2
    assert ov["total_courses"] == 2
    assert ov["active_courses"] == 1
    assert ov["total_instructors"] == 1
    assert ov["active_batches"] == 1
    assert ov["active_enrollments"] == 1
    assert ov["new_applications"] == 1
    assert ov["fees_billed"] == 48000.0
    assert ov["fees_collected"] == 18000.0
    assert ov["fees_pending"] == 30000.0
    assert ov["pending_inquiries"] == 1

    assert ov["courses_by_status"]["active"] == 1
    assert ov["courses_by_status"]["draft"] == 1
    assert ov["enrollments_by_status"]["active"] == 1
    assert ov["enrollments_by_status"]["applied"] == 1
    assert ov["fees_by_status"]["partial"] == 1
    assert ov["inquiries_by_status"]["new"] == 1
    assert ov["inquiries_by_status"]["contacted"] == 1

    per_course = {row["course_id"]: row for row in ov["enrollments_per_course"]}
    assert per_course[course_active["id"]]["active_count"] == 1
    assert per_course[course_active["id"]]["applied_count"] == 1
    assert per_course[course_active["id"]]["seats_left"] == 8  # 10 total - 2 non-dropped taken
    assert per_course[course_draft["id"]]["total_enrollments"] == 0

    # Soft delete inq2 and verify removal + DB audit logs
    assert (
        client.delete(
            f"/api/v1/institute/admin/inquiries/{inq2['id']}",
            headers=admin_headers,
        ).status_code
        == 200
    )
    listed_inq = client.get("/api/v1/institute/admin/inquiries", headers=admin_headers).json()["data"]
    assert listed_inq["total"] == 1
    assert listed_inq["items"][0]["id"] == inq1_data["id"]

    session.expire_all()
    deleted_inq_db = session.get(InstituteInquiry, uuid.UUID(inq2["id"]))
    assert deleted_inq_db is not None and deleted_inq_db.deleted_at is not None

    actions = {row.action for row in session.exec(select(AuditLog)).all()}
    for expected in ("inquiry.submit", "inquiry.update", "inquiry.delete"):
        assert expected in actions
