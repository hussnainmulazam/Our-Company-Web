"""Module 6 tests: Attendance bulk marking, Results CRUD, Auto-calculated Fees, RBAC & Ownership."""

import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.security import create_access_token
from app.models.institute import AuditLog, Fee, Result
from app.models.user import User


def _bearer(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def _signup_student(client: TestClient, *, name: str, email: str, password: str) -> dict:
    res = client.post(
        "/api/v1/institute/auth/signup",
        json={"name": name, "email": email, "password": password, "city": "Lahore"},
    )
    assert res.status_code == 201, res.text
    me = client.get("/api/v1/institute/student/me")
    assert me.status_code == 200, me.text
    client.post("/api/v1/institute/auth/logout")
    return me.json()["data"]


def test_attendance_results_auto_fees_and_isolation(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    admin_headers = _bearer(admin_user)

    # 1. Setup Instructor, Active Course, Batch, and two Students
    inst = client.post(
        "/api/v1/institute/admin/instructors",
        headers=admin_headers,
        json={"full_name": "Dr. Ayesha Tariq", "title": "Principal AI Architect"},
    ).json()["data"]

    course = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Full-Stack Cloud Architecture",
            "description": "Production cloud apps with FastAPI, Next.js, and Postgres.",
            "category": "Cloud Engineering",
            "level": "intermediate",
            "duration": "12 Weeks",
            "fee": 50000,
            "total_seats": 20,
            "instructor_id": inst["id"],
            "status": "active",
        },
    ).json()["data"]

    batch = client.post(
        "/api/v1/institute/admin/batches",
        headers=admin_headers,
        json={
            "course_id": course["id"],
            "instructor_id": inst["id"],
            "name": "Weekend Cloud Cohort",
            "timing": "Sat-Sun 14:00-17:00",
            "start_date": "2027-02-01",
            "end_date": "2027-04-30",
            "capacity": 20,
            "status": "active",
        },
    ).json()["data"]

    s1 = _signup_student(
        client,
        name="Student One",
        email="acad-s1@aivontech.com",
        password="StrongPass!901",
    )
    s2 = _signup_student(
        client,
        name="Student Two",
        email="acad-s2@aivontech.com",
        password="StrongPass!902",
    )

    u1 = session.exec(select(User).where(User.email == "acad-s1@aivontech.com")).first()
    u2 = session.exec(select(User).where(User.email == "acad-s2@aivontech.com")).first()
    assert u1 is not None and u2 is not None
    s1_headers = _bearer(u1)
    s2_headers = _bearer(u2)

    # 2. Strict RBAC Checks: 401 unauthenticated, 403 student on admin, 403 admin on student
    for admin_path in (
        f"/api/v1/institute/admin/attendance/sheet?batch_id={batch['id']}&attendance_date=2026-12-01",
        "/api/v1/institute/admin/attendance",
        "/api/v1/institute/admin/results",
        "/api/v1/institute/admin/fees",
    ):
        assert client.get(admin_path).status_code == 401
        assert client.get(admin_path, headers=s1_headers).status_code == 403

    assert client.post(
        "/api/v1/institute/admin/attendance/bulk",
        headers=s1_headers,
        json={
            "batch_id": batch["id"],
            "attendance_date": "2026-12-01",
            "entries": [{"student_id": s1["id"], "status": "present"}],
        },
    ).status_code == 403

    for student_path in (
        "/api/v1/institute/student/attendance",
        "/api/v1/institute/student/results",
        "/api/v1/institute/student/fees",
    ):
        assert client.get(student_path).status_code == 401
        assert client.get(student_path, headers=admin_headers).status_code == 403

    # 3. Enroll both students and approve + assign both into the batch
    enr1 = client.post(
        "/api/v1/institute/student/enrollments",
        headers=s1_headers,
        json={"course_id": course["id"]},
    ).json()["data"]
    enr2 = client.post(
        "/api/v1/institute/student/enrollments",
        headers=s2_headers,
        json={"course_id": course["id"]},
    ).json()["data"]

    for enr in (enr1, enr2):
        upd = client.patch(
            f"/api/v1/institute/admin/enrollments/{enr['id']}",
            headers=admin_headers,
            json={"status": "active", "batch_id": batch["id"], "progress_percent": 10},
        )
        assert upd.status_code == 200

    # 4. Attendance Sheet + Bulk Upsert + Re-mark Idempotency
    sheet_before = client.get(
        f"/api/v1/institute/admin/attendance/sheet?batch_id={batch['id']}&attendance_date=2026-12-01",
        headers=admin_headers,
    )
    assert sheet_before.status_code == 200
    assert len(sheet_before.json()["data"]["rows"]) == 2
    assert all(r["status"] is None for r in sheet_before.json()["data"]["rows"])

    bulk_day1 = client.post(
        "/api/v1/institute/admin/attendance/bulk",
        headers=admin_headers,
        json={
            "batch_id": batch["id"],
            "attendance_date": "2026-12-01",
            "entries": [
                {"student_id": s1["id"], "status": "present", "remarks": "On time"},
                {"student_id": s2["id"], "status": "absent", "remarks": "Unexcused absence"},
            ],
        },
    )
    assert bulk_day1.status_code == 200, bulk_day1.text
    assert len(bulk_day1.json()["data"]) == 2

    # Re-mark Student 1 on same date (present -> excused) — upsert without duplicate constraint error
    bulk_day1_update = client.post(
        "/api/v1/institute/admin/attendance/bulk",
        headers=admin_headers,
        json={
            "batch_id": batch["id"],
            "attendance_date": "2026-12-01",
            "entries": [
                {"student_id": s1["id"], "status": "excused", "remarks": "Medical leave approved"},
            ],
        },
    )
    assert bulk_day1_update.status_code == 200

    bulk_day2 = client.post(
        "/api/v1/institute/admin/attendance/bulk",
        headers=admin_headers,
        json={
            "batch_id": batch["id"],
            "attendance_date": "2026-12-02",
            "entries": [
                {"student_id": s1["id"], "status": "late", "remarks": "Joined 10m late"},
            ],
        },
    )
    assert bulk_day2.status_code == 200

    sheet_after = client.get(
        f"/api/v1/institute/admin/attendance/sheet?batch_id={batch['id']}&attendance_date=2026-12-01",
        headers=admin_headers,
    ).json()["data"]
    by_student = {row["student_id"]: row for row in sheet_after["rows"]}
    assert by_student[s1["id"]]["status"] == "excused"
    assert by_student[s2["id"]]["status"] == "absent"

    # Student attendance isolation & percentage ((present + late) / total_classes)
    s1_att = client.get("/api/v1/institute/student/attendance", headers=s1_headers).json()["data"]
    assert s1_att["total_classes"] == 2
    assert s1_att["excused_count"] == 1
    assert s1_att["late_count"] == 1
    assert s1_att["absent_count"] == 0
    assert s1_att["attendance_percentage"] == 50.0
    assert {r["student_id"] for r in s1_att["records"]} == {s1["id"]}

    s2_att = client.get("/api/v1/institute/student/attendance", headers=s2_headers).json()["data"]
    assert s2_att["total_classes"] == 1
    assert s2_att["absent_count"] == 1
    assert s2_att["attendance_percentage"] == 0.0
    assert {r["student_id"] for r in s2_att["records"]} == {s2["id"]}

    # 5. Results CRUD + Validation + Soft Delete + Isolation
    bad_result = client.post(
        "/api/v1/institute/admin/results",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course["id"],
            "assessment_title": "Impossible Score",
            "assessment_type": "exam",
            "marks_obtained": 105,
            "max_marks": 100,
        },
    )
    assert bad_result.status_code == 422

    r1_res = client.post(
        "/api/v1/institute/admin/results",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course["id"],
            "enrollment_id": enr1["id"],
            "assessment_title": "Midterm Architecture Exam",
            "assessment_type": "exam",
            "marks_obtained": 88,
            "max_marks": 100,
            "remarks": "Strong system design breakdown",
        },
    )
    assert r1_res.status_code == 201, r1_res.text
    r1 = r1_res.json()["data"]
    assert r1["percentage"] == 88.0
    assert r1["grade"] is not None

    r2 = client.post(
        "/api/v1/institute/admin/results",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course["id"],
            "assessment_title": "Quiz 1 (To Be Soft Deleted)",
            "assessment_type": "quiz",
            "marks_obtained": 45,
            "max_marks": 100,
        },
    ).json()["data"]

    r1_upd = client.patch(
        f"/api/v1/institute/admin/results/{r1['id']}",
        headers=admin_headers,
        json={"marks_obtained": 92, "remarks": "Updated after lab review"},
    )
    assert r1_upd.status_code == 200
    assert r1_upd.json()["data"]["percentage"] == 92.0

    r2_del = client.delete(
        f"/api/v1/institute/admin/results/{r2['id']}",
        headers=admin_headers,
    )
    assert r2_del.status_code == 200

    s1_results = client.get("/api/v1/institute/student/results", headers=s1_headers).json()["data"]
    assert len(s1_results) == 1
    assert s1_results[0]["id"] == r1["id"]
    assert s1_results[0]["marks_obtained"] == 92.0

    # Student 2 sees zero results (no leakage)
    assert client.get("/api/v1/institute/student/results", headers=s2_headers).json()["data"] == []

    # Soft delete preserved row in DB
    session.expire_all()
    deleted_result_db = session.get(Result, uuid.UUID(r2["id"]))
    assert deleted_result_db is not None and deleted_result_db.deleted_at is not None

    # 6. Auto-Calculated Fees + Payments + Overpayment Block + Isolation + Audit Logs
    # Attempt to pass manual status="paid" when paid_amount < total_amount -> MUST be "partial"
    bad_fee = client.post(
        "/api/v1/institute/admin/fees",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course["id"],
            "total_amount": 10000,
            "paid_amount": 15000,
        },
    )
    assert bad_fee.status_code == 422

    fee1_res = client.post(
        "/api/v1/institute/admin/fees",
        headers=admin_headers,
        json={
            "student_id": s1["id"],
            "course_id": course["id"],
            "enrollment_id": enr1["id"],
            "total_amount": 50000,
            "paid_amount": 10000,
            "currency": "PKR",
            "status": "paid",  # malicious/manual override MUST be ignored
            "payment_method": "Bank Transfer",
            "reference_number": "INIT-1001",
        },
    )
    assert fee1_res.status_code == 201, fee1_res.text
    fee1 = fee1_res.json()["data"]
    assert fee1["status"] == "partial"
    assert fee1["paid_amount"] == 10000.0
    assert fee1["pending_amount"] == 40000.0
    assert fee1["paid_at"] is None

    fee2 = client.post(
        "/api/v1/institute/admin/fees",
        headers=admin_headers,
        json={
            "student_id": s2["id"],
            "course_id": course["id"],
            "enrollment_id": enr2["id"],
            "total_amount": 25000,
            "paid_amount": 0,
            "status": "paid",  # MUST be ignored -> pending
        },
    ).json()["data"]
    assert fee2["status"] == "pending"
    assert fee2["pending_amount"] == 25000.0

    # Patch paid_amount=0 even with manual status="paid" -> auto-reverts to "pending"
    fee1_reset = client.patch(
        f"/api/v1/institute/admin/fees/{fee1['id']}",
        headers=admin_headers,
        json={"paid_amount": 0, "status": "paid"},
    )
    assert fee1_reset.status_code == 200
    assert fee1_reset.json()["data"]["status"] == "pending"
    assert fee1_reset.json()["data"]["pending_amount"] == 50000.0

    # Partial payment -> "partial"
    pay_partial = client.post(
        f"/api/v1/institute/admin/fees/{fee1['id']}/payments",
        headers=admin_headers,
        json={"amount": 20000, "payment_method": "Bank Transfer", "reference_number": "TX-2001"},
    )
    assert pay_partial.status_code == 200
    assert pay_partial.json()["data"]["status"] == "partial"
    assert pay_partial.json()["data"]["paid_amount"] == 20000.0
    assert pay_partial.json()["data"]["pending_amount"] == 30000.0

    # Overpayment > pending_amount blocked with 400
    pay_over = client.post(
        f"/api/v1/institute/admin/fees/{fee1['id']}/payments",
        headers=admin_headers,
        json={"amount": 35000},
    )
    assert pay_over.status_code == 400

    # Remaining exact payment -> transitions to "paid" and sets paid_at
    pay_final = client.post(
        f"/api/v1/institute/admin/fees/{fee1['id']}/payments",
        headers=admin_headers,
        json={"amount": 30000, "payment_method": "Card", "reference_number": "TX-2002"},
    )
    assert pay_final.status_code == 200
    assert pay_final.json()["data"]["status"] == "paid"
    assert pay_final.json()["data"]["paid_amount"] == 50000.0
    assert pay_final.json()["data"]["pending_amount"] == 0.0
    assert pay_final.json()["data"]["paid_at"] is not None

    # Student 1 & Student 2 see strictly own fee ledgers & totals
    s1_fees = client.get("/api/v1/institute/student/fees", headers=s1_headers).json()["data"]
    assert len(s1_fees["items"]) == 1
    assert s1_fees["items"][0]["id"] == fee1["id"]
    assert s1_fees["summary"]["total_billed"] == 50000.0
    assert s1_fees["summary"]["total_collected"] == 50000.0
    assert s1_fees["summary"]["total_pending"] == 0.0

    s2_fees = client.get("/api/v1/institute/student/fees", headers=s2_headers).json()["data"]
    assert len(s2_fees["items"]) == 1
    assert s2_fees["items"][0]["id"] == fee2["id"]
    assert s2_fees["summary"]["total_billed"] == 25000.0
    assert s2_fees["summary"]["total_collected"] == 0.0
    assert s2_fees["summary"]["total_pending"] == 25000.0

    # Soft delete fee2
    assert client.delete(f"/api/v1/institute/admin/fees/{fee2['id']}", headers=admin_headers).status_code == 200
    s2_fees_after = client.get("/api/v1/institute/student/fees", headers=s2_headers).json()["data"]
    assert s2_fees_after["items"] == []
    session.expire_all()
    fee2_db = session.get(Fee, uuid.UUID(fee2["id"]))
    assert fee2_db is not None and fee2_db.deleted_at is not None

    # Verify AuditLog captured all Module 6 administrative mutations
    actions = {
        row.action
        for row in session.exec(select(AuditLog)).all()
    }
    for expected in (
        "attendance.bulk_mark",
        "result.create",
        "result.update",
        "result.delete",
        "fee.create",
        "fee.update",
        "fee.payment_record",
        "fee.delete",
    ):
        assert expected in actions, f"Missing audit action: {expected}"
