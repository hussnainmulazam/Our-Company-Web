"""Module 7 tests: Announcements targeting, Certificate issuance, PDF ownership, Public verify & Revoke."""

import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.security import create_access_token
from app.models.institute import Announcement, AuditLog, Certificate
from app.models.user import User


def _bearer(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def _signup_student(client: TestClient, *, name: str, email: str, password: str) -> dict:
    res = client.post(
        "/api/v1/institute/auth/signup",
        json={"name": name, "email": email, "password": password, "city": "Islamabad"},
    )
    assert res.status_code == 201, res.text
    me = client.get("/api/v1/institute/student/me").json()["data"]
    client.post("/api/v1/institute/auth/logout")
    return me


def test_announcements_certificates_pdf_ownership_and_public_verify(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    admin_headers = _bearer(admin_user)

    # 1. Setup 2 active courses and 2 students
    course_a = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Applied Kubernetes Systems",
            "description": "Cluster orchestration, service mesh, and GitOps pipelines.",
            "category": "Cloud Infrastructure",
            "level": "advanced",
            "duration": "8 Weeks",
            "fee": 60000,
            "total_seats": 15,
            "status": "active",
        },
    ).json()["data"]

    course_b = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Data Engineering Foundations",
            "description": "Batch and streaming pipelines with Python and Postgres.",
            "category": "Data Engineering",
            "level": "beginner",
            "duration": "6 Weeks",
            "fee": 40000,
            "total_seats": 15,
            "status": "active",
        },
    ).json()["data"]

    s1 = _signup_student(
        client,
        name="Zainab Fatima",
        email="cert-s1@aivontech.com",
        password="StrongPass!951",
    )
    s2 = _signup_student(
        client,
        name="Hamza Raza",
        email="cert-s2@aivontech.com",
        password="StrongPass!952",
    )
    u1 = session.exec(select(User).where(User.email == "cert-s1@aivontech.com")).first()
    u2 = session.exec(select(User).where(User.email == "cert-s2@aivontech.com")).first()
    assert u1 is not None and u2 is not None
    s1_headers = _bearer(u1)
    s2_headers = _bearer(u2)

    # Enroll s1 -> course_a, s2 -> course_b
    enr1 = client.post(
        "/api/v1/institute/student/enrollments",
        headers=s1_headers,
        json={"course_id": course_a["id"]},
    ).json()["data"]
    enr2 = client.post(
        "/api/v1/institute/student/enrollments",
        headers=s2_headers,
        json={"course_id": course_b["id"]},
    ).json()["data"]

    assert (
        client.patch(
            f"/api/v1/institute/admin/enrollments/{enr1['id']}",
            headers=admin_headers,
            json={"status": "active", "progress_percent": 60},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/institute/admin/enrollments/{enr2['id']}",
            headers=admin_headers,
            json={"status": "active", "progress_percent": 50},
        ).status_code
        == 200
    )

    # 2. RBAC checks on Announcements & Certificates
    for admin_path in (
        "/api/v1/institute/admin/announcements",
        "/api/v1/institute/admin/certificates",
    ):
        assert client.get(admin_path).status_code == 401
        assert client.get(admin_path, headers=s1_headers).status_code == 403

    for student_path in (
        "/api/v1/institute/student/announcements",
        "/api/v1/institute/student/certificates",
    ):
        assert client.get(student_path).status_code == 401
        assert client.get(student_path, headers=admin_headers).status_code == 403

    # 3. Announcements targeting & draft visibility
    ann_global = client.post(
        "/api/v1/institute/admin/announcements",
        headers=admin_headers,
        json={
            "title": "Campus Orientation Reminder",
            "content": "Welcome to the winter engineering term at AivonTech Institute.",
            "priority": "important",
            "is_published": True,
        },
    ).json()["data"]

    ann_course_a = client.post(
        "/api/v1/institute/admin/announcements",
        headers=admin_headers,
        json={
            "course_id": course_a["id"],
            "title": "Kubernetes Lab Cluster Credentials",
            "content": "Sandbox cluster access keys are ready for Week 4 labs.",
            "priority": "urgent",
            "is_published": True,
        },
    ).json()["data"]

    ann_course_b = client.post(
        "/api/v1/institute/admin/announcements",
        headers=admin_headers,
        json={
            "course_id": course_b["id"],
            "title": "Data Workshop Dataset",
            "content": "Please download the ETL lab files before Friday.",
            "priority": "normal",
            "is_published": True,
        },
    ).json()["data"]

    ann_draft = client.post(
        "/api/v1/institute/admin/announcements",
        headers=admin_headers,
        json={
            "title": "Unpublished Draft Notice",
            "content": "Should stay invisible to students while unpublished.",
            "priority": "normal",
            "is_published": False,
        },
    ).json()["data"]

    s1_notices = client.get("/api/v1/institute/student/announcements", headers=s1_headers).json()["data"]
    assert {n["id"] for n in s1_notices} == {ann_global["id"], ann_course_a["id"]}

    s2_notices = client.get("/api/v1/institute/student/announcements", headers=s2_headers).json()["data"]
    assert {n["id"] for n in s2_notices} == {ann_global["id"], ann_course_b["id"]}
    assert all(n["id"] != ann_draft["id"] for n in s1_notices + s2_notices)

    # Admin converts ann_course_a to global -> Student 2 sees it too, then soft-deletes it
    upd_notice = client.patch(
        f"/api/v1/institute/admin/announcements/{ann_course_a['id']}",
        headers=admin_headers,
        json={"course_id": None, "title": "Global Lab Announcement"},
    )
    assert upd_notice.status_code == 200
    assert upd_notice.json()["data"]["course_id"] is None
    assert ann_course_a["id"] in {
        n["id"]
        for n in client.get("/api/v1/institute/student/announcements", headers=s2_headers).json()["data"]
    }

    assert (
        client.delete(
            f"/api/v1/institute/admin/announcements/{ann_course_a['id']}",
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert ann_course_a["id"] not in {
        n["id"]
        for n in client.get("/api/v1/institute/student/announcements", headers=s1_headers).json()["data"]
    }
    session.expire_all()
    ann_db = session.get(Announcement, uuid.UUID(ann_course_a["id"]))
    assert ann_db is not None and ann_db.deleted_at is not None

    # 4. Certificates: cannot issue before enrollment is completed
    not_completed = client.post(
        "/api/v1/institute/admin/certificates",
        headers=admin_headers,
        json={"enrollment_id": enr1["id"]},
    )
    assert not_completed.status_code == 400

    # Complete Student 1 enrollment & add graded result for auto-grade fill
    client.post(
        "/api/v1/institute/admin/results",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course_a["id"],
            "enrollment_id": enr1["id"],
            "assessment_title": "Capstone Architecture Defense",
            "assessment_type": "final",
            "marks_obtained": 95,
            "max_marks": 100,
        },
    )
    client.patch(
        f"/api/v1/institute/admin/enrollments/{enr1['id']}",
        headers=admin_headers,
        json={"status": "completed", "progress_percent": 100},
    )

    cert_res = client.post(
        "/api/v1/institute/admin/certificates",
        headers=admin_headers,
        json={"enrollment_id": enr1["id"]},
    )
    assert cert_res.status_code == 201, cert_res.text
    cert = cert_res.json()["data"]
    assert cert["certificate_number"].startswith("AIV-CERT-")
    assert cert["verification_code"].startswith("AIV-VER-")
    assert cert["grade"] == "A+"
    assert cert["is_revoked"] is False

    # Duplicate active issuance blocked -> 409
    assert (
        client.post(
            "/api/v1/institute/admin/certificates",
            headers=admin_headers,
            json={"enrollment_id": enr1["id"]},
        ).status_code
        == 409
    )

    # 5. Student Ownership Enforcement on Listing & PDF Download
    s1_certs = client.get("/api/v1/institute/student/certificates", headers=s1_headers).json()["data"]
    assert len(s1_certs) == 1
    assert s1_certs[0]["id"] == cert["id"]

    assert client.get("/api/v1/institute/student/certificates", headers=s2_headers).json()["data"] == []

    # Student 2 attempting to download Student 1's certificate ID MUST receive 404
    cross_dl = client.get(
        f"/api/v1/institute/student/certificates/{cert['id']}/download",
        headers=s2_headers,
    )
    assert cross_dl.status_code == 404

    # Owner PDF download returns genuine %PDF-1.4 bytes
    own_dl = client.get(
        f"/api/v1/institute/student/certificates/{cert['id']}/download",
        headers=s1_headers,
    )
    assert own_dl.status_code == 200
    assert own_dl.headers["content-type"].startswith("application/pdf")
    assert ".pdf" in own_dl.headers["content-disposition"]
    assert own_dl.content.startswith(b"%PDF-1.4")
    assert b"Zainab Fatima" in own_dl.content
    assert cert["verification_code"].encode("ascii") in own_dl.content

    # 6. Public Verification + Revocation Lifecycle + Non-PII check
    assert client.get("/api/v1/institute/verify/NONEXISTENT-999").status_code == 404

    verify_ok = client.get(f"/api/v1/institute/verify/{cert['verification_code'].lower()}")
    assert verify_ok.status_code == 200
    vdata = verify_ok.json()["data"]
    assert vdata["valid"] is True
    assert vdata["is_revoked"] is False
    assert vdata["student_name"] == "Zainab Fatima"
    assert vdata["course_title"] == "Applied Kubernetes Systems"
    assert "student_email" not in vdata

    # Admin revokes -> download blocked 400, public verify shows valid=False & reason
    rev_res = client.patch(
        f"/api/v1/institute/admin/certificates/{cert['id']}/revoke",
        headers=admin_headers,
        json={"is_revoked": True, "revoked_reason": "Verification audit in progress"},
    )
    assert rev_res.status_code == 200
    assert rev_res.json()["data"]["is_revoked"] is True

    assert (
        client.get(
            f"/api/v1/institute/student/certificates/{cert['id']}/download",
            headers=s1_headers,
        ).status_code
        == 400
    )

    verify_rev = client.get(f"/api/v1/institute/verify/{cert['certificate_number']}").json()["data"]
    assert verify_rev["valid"] is False
    assert verify_rev["is_revoked"] is True
    assert verify_rev["revoked_reason"] == "Verification audit in progress"

    # Admin reinstates -> verify & download both succeed again
    reinstate = client.patch(
        f"/api/v1/institute/admin/certificates/{cert['id']}/revoke",
        headers=admin_headers,
        json={"is_revoked": False},
    )
    assert reinstate.status_code == 200
    assert reinstate.json()["data"]["is_revoked"] is False
    assert (
        client.get(
            f"/api/v1/institute/student/certificates/{cert['id']}/download",
            headers=s1_headers,
        ).status_code
        == 200
    )

    # Audit log coverage
    actions = {row.action for row in session.exec(select(AuditLog)).all()}
    for expected in (
        "announcement.create",
        "announcement.update",
        "announcement.delete",
        "certificate.issue",
        "certificate.revoke",
        "certificate.reinstate",
    ):
        assert expected in actions, f"Missing audit log action: {expected}"
