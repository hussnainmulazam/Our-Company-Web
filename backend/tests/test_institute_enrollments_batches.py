"""Module 5 tests covering Enrollments, Batches, Admin approval workflow, seats, CSV export, and RBAC."""

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.security import create_access_token
from app.models.institute import AuditLog
from app.models.user import User


def _bearer(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def test_enrollments_batches_end_to_end_apply_approve_active_and_ownership(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    admin_headers = _bearer(admin_user)

    # 1. Create Instructor, Active Course (total_seats=2), Draft Course, and Two Batches
    inst = client.post(
        "/api/v1/institute/admin/instructors",
        headers=admin_headers,
        json={"full_name": "Usman Rashid", "title": "Staff Backend Engineer"},
    ).json()["data"]

    active_course = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Distributed Systems Bootcamp",
            "description": "High throughput services with Kafka, FastAPI, and Postgres.",
            "category": "Backend Engineering",
            "level": "intermediate",
            "duration": "10 Weeks",
            "fee": 55000,
            "total_seats": 2,
            "instructor_id": inst["id"],
            "status": "active",
        },
    ).json()["data"]

    draft_course = client.post(
        "/api/v1/institute/admin/courses",
        headers=admin_headers,
        json={
            "title": "Unpublished Draft Track",
            "description": "Private upcoming course still in curriculum design.",
            "category": "Security",
            "level": "advanced",
            "duration": "6 Weeks",
            "fee": 40000,
            "total_seats": 10,
            "status": "draft",
        },
    ).json()["data"]

    # Invalid batch dates (end_date < start_date) rejected 422
    bad_batch = client.post(
        "/api/v1/institute/admin/batches",
        headers=admin_headers,
        json={
            "course_id": active_course["id"],
            "name": "Invalid Date Batch",
            "timing": "Mon-Wed 18:00-20:00",
            "start_date": "2026-12-20",
            "end_date": "2026-12-10",
        },
    )
    assert bad_batch.status_code == 422

    batch_a = client.post(
        "/api/v1/institute/admin/batches",
        headers=admin_headers,
        json={
            "course_id": active_course["id"],
            "instructor_id": inst["id"],
            "name": "Morning Cohort A",
            "timing": "Sat-Sun 10:00-13:00",
            "start_date": "2027-01-10",
            "end_date": "2027-03-20",
            "capacity": 2,
            "status": "active",
        },
    ).json()["data"]

    other_batch = client.post(
        "/api/v1/institute/admin/batches",
        headers=admin_headers,
        json={
            "course_id": draft_course["id"],
            "name": "Draft Course Batch",
            "timing": "Fri 18:00",
        },
    ).json()["data"]

    # 2. Student 1 signs up and applies for Active Course
    s1 = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "=MaliciousFormula",  # test CSV formula escape later too
            "email": "enr-s1@aivontech.com",
            "password": "StudentStrong!901",
            "city": "Okara",
        },
    )
    assert s1.status_code == 201

    # RBAC: student cannot hit admin batches/enrollments/students
    assert client.get("/api/v1/institute/admin/batches").status_code == 401
    stu_user = session.exec(select(User).where(User.email == "enr-s1@aivontech.com")).first()
    assert stu_user is not None
    assert client.get("/api/v1/institute/admin/batches", headers=_bearer(stu_user)).status_code == 403
    assert client.get("/api/v1/institute/admin/enrollments", headers=_bearer(stu_user)).status_code == 403
    assert client.get("/api/v1/institute/admin/students", headers=_bearer(stu_user)).status_code == 403

    # Cannot apply to draft course
    assert (
        client.post(
            "/api/v1/institute/student/enrollments",
            json={"course_id": draft_course["id"]},
        ).status_code
        == 404
    )

    # Apply to active course -> 201, status "applied", seats_left drops 2 -> 1
    apply_res = client.post(
        "/api/v1/institute/student/enrollments",
        json={"course_id": active_course["id"], "application_notes": "Excited to join!"},
    )
    assert apply_res.status_code == 201
    enr1 = apply_res.json()["data"]
    assert enr1["status"] == "applied"
    assert enr1["course"]["slug"] == active_course["slug"]

    assert (
        client.get(f"/api/v1/institute/courses/{active_course['slug']}").json()["data"]["seats_left"]
        == 1
    )

    # Duplicate active application -> 409 Conflict
    dup_apply = client.post(
        "/api/v1/institute/student/enrollments",
        json={"course_id": active_course["id"]},
    )
    assert dup_apply.status_code == 409

    # 3. Admin approves and assigns Batch A + sets status="active"
    # Assigning batch belonging to a different course -> 400
    bad_assign = client.patch(
        f"/api/v1/institute/admin/enrollments/{enr1['id']}",
        headers=admin_headers,
        json={"batch_id": other_batch["id"], "status": "active"},
    )
    assert bad_assign.status_code == 400

    approve_res = client.patch(
        f"/api/v1/institute/admin/enrollments/{enr1['id']}",
        headers=admin_headers,
        json={
            "status": "active",
            "batch_id": batch_a["id"],
            "progress_percent": 15,
            "admin_notes": "Approved for Cohort A",
        },
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["data"]["status"] == "active"
    assert approve_res.json()["data"]["batch"]["name"] == "Morning Cohort A"

    # 4. Student 1 sees "active" enrollment + batch info on student portal endpoints
    my_enrs = client.get("/api/v1/institute/student/enrollments").json()["data"]
    assert len(my_enrs) == 1
    assert my_enrs[0]["status"] == "active"
    assert my_enrs[0]["batch"]["timing"] == "Sat-Sun 10:00-13:00"
    assert client.get("/api/v1/institute/student/me").json()["data"]["active_courses_count"] == 1

    # 5. Student 2 cannot read Student 1's enrollment detail (ownership check -> 404)
    client.post("/api/v1/institute/auth/logout")
    s2 = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Second Student",
            "email": "enr-s2@aivontech.com",
            "password": "StudentStrong!902",
        },
    )
    assert s2.status_code == 201
    assert client.get(f"/api/v1/institute/student/enrollments/{enr1['id']}").status_code == 404
    assert client.get("/api/v1/institute/student/enrollments").json()["data"] == []

    # 6. Student 2 takes last seat (seats_left -> 0); Student 3 hits full capacity -> 400
    assert (
        client.post(
            "/api/v1/institute/student/enrollments",
            json={"course_id": active_course["id"]},
        ).status_code
        == 201
    )
    assert (
        client.get(f"/api/v1/institute/courses/{active_course['slug']}").json()["data"]["seats_left"]
        == 0
    )

    client.post("/api/v1/institute/auth/logout")
    assert (
        client.post(
            "/api/v1/institute/auth/signup",
            json={
                "name": "Third Student",
                "email": "enr-s3@aivontech.com",
                "password": "StudentStrong!903",
            },
        ).status_code
        == 201
    )
    full_res = client.post(
        "/api/v1/institute/student/enrollments",
        json={"course_id": active_course["id"]},
    )
    assert full_res.status_code == 400

    # 7. Admin drops Student 1 -> seat reopens cleanly; Student 1 can re-apply cleanly later
    client.patch(
        f"/api/v1/institute/admin/enrollments/{enr1['id']}",
        headers=admin_headers,
        json={"status": "dropped"},
    )
    assert (
        client.get(f"/api/v1/institute/courses/{active_course['slug']}").json()["data"]["seats_left"]
        == 1
    )

    # 8. Admin students directory + update + safe CSV export + soft delete batch
    stu_list = client.get("/api/v1/institute/admin/students?search=Malicious", headers=admin_headers)
    assert stu_list.status_code == 200
    assert stu_list.json()["data"]["total"] == 1
    stu1_id = stu_list.json()["data"]["items"][0]["id"]

    stu_upd = client.patch(
        f"/api/v1/institute/admin/students/{stu1_id}",
        headers=admin_headers,
        json={"city": "Faisalabad"},
    )
    assert stu_upd.status_code == 200
    assert stu_upd.json()["data"]["city"] == "Faisalabad"

    csv_res = client.get("/api/v1/institute/admin/students/export", headers=admin_headers)
    assert csv_res.status_code == 200
    assert "'=MaliciousFormula" in csv_res.text

    del_batch = client.delete(
        f"/api/v1/institute/admin/batches/{batch_a['id']}",
        headers=admin_headers,
    )
    assert del_batch.status_code == 200
    assert (
        client.get(f"/api/v1/institute/admin/batches/{batch_a['id']}", headers=admin_headers).status_code
        == 404
    )

    actions = {log.action for log in session.exec(select(AuditLog)).all()}
    assert {
        "batch.create",
        "batch.delete",
        "enrollment.apply",
        "enrollment.admin_update",
        "student.admin_update",
    }.issubset(actions)
