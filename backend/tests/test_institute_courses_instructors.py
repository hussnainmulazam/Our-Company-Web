"""Module 2 tests for Institute courses, instructors, thumbnail uploads, RBAC, and audit logs."""

import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.security import create_access_token, hash_password
from app.models.institute import AuditLog, Course, Enrollment, Student
from app.models.user import User


def _make_bearer(user: User) -> dict[str, str]:
    token = create_access_token(user.id, user.role)
    return {"Authorization": f"Bearer {token}"}


def test_admin_institute_routes_require_admin_role(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    # Unauthenticated -> 401
    assert client.get("/api/v1/institute/admin/courses").status_code == 401
    assert client.get("/api/v1/institute/admin/instructors").status_code == 401
    assert client.post("/api/v1/institute/admin/courses", json={}).status_code == 401
    assert client.post("/api/v1/institute/admin/instructors", json={}).status_code == 401

    # Regular user & student token -> 403
    student_user = User(
        email="student-rbac@aivontech.com",
        name="Student RBAC",
        hashed_password=hash_password("StudentPass!123"),
        is_active=True,
        is_verified=True,
        role="student",
    )
    regular_user = User(
        email="user-rbac@aivontech.com",
        name="Regular RBAC",
        hashed_password=hash_password("UserPass!123"),
        is_active=True,
        is_verified=True,
        role="user",
    )
    session.add(student_user)
    session.add(regular_user)
    session.commit()

    for non_admin in (student_user, regular_user):
        headers = _make_bearer(non_admin)
        assert client.get("/api/v1/institute/admin/courses", headers=headers).status_code == 403
        assert (
            client.post(
                "/api/v1/institute/admin/instructors",
                json={"full_name": "Blocked"},
                headers=headers,
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/institute/admin/uploads/thumbnail",
                files={"file": ("thumb.png", b"\x89PNG\r\n\x1a\n" + b"0" * 32, "image/png")},
                headers=headers,
            ).status_code
            == 403
        )

    # Admin token -> 200
    admin_headers = _make_bearer(admin_user)
    res = client.get("/api/v1/institute/admin/courses", headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["success"] is True


def test_instructors_and_courses_admin_crud_slug_collision_visibility_seats_and_audit_logs(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    headers = _make_bearer(admin_user)

    # 1. Instructor CRUD + toggle + soft delete + audit logs
    inst_res = client.post(
        "/api/v1/institute/admin/instructors",
        headers=headers,
        json={
            "full_name": "Tariq Mahmood",
            "email": "tariq@aivontech.com",
            "title": "Principal Cloud Architect",
            "specialization": "Cloud & Kubernetes",
            "bio": "10+ years building distributed enterprise systems.",
        },
    )
    assert inst_res.status_code == 201
    inst_body = inst_res.json()
    assert inst_body["success"] is True
    instructor_id = inst_body["data"]["id"]

    inst_upd = client.patch(
        f"/api/v1/institute/admin/instructors/{instructor_id}",
        headers=headers,
        json={"title": "Distinguished Engineer"},
    )
    assert inst_upd.status_code == 200
    assert inst_upd.json()["data"]["title"] == "Distinguished Engineer"

    inst_tog = client.patch(
        f"/api/v1/institute/admin/instructors/{instructor_id}/toggle-active",
        headers=headers,
    )
    assert inst_tog.status_code == 200
    assert inst_tog.json()["data"]["is_active"] is False

    inst_list = client.get("/api/v1/institute/admin/instructors?search=Tariq", headers=headers)
    assert inst_list.status_code == 200
    assert inst_list.json()["data"]["total"] == 1

    # 2. Create draft course -> MUST NOT be publicly visible
    draft_res = client.post(
        "/api/v1/institute/admin/courses",
        headers=headers,
        json={
            "title": "Applied AI Engineering",
            "short_description": "Production LLM pipelines",
            "description": "Deep hands-on engineering for LLM apps, RAG, and agents.",
            "category": "Artificial Intelligence",
            "level": "intermediate",
            "duration": "12 Weeks",
            "fee": 65000,
            "total_seats": 25,
            "status": "draft",
            "is_featured": True,
            "instructor_id": instructor_id,
            "syllabus": [
                {"module": 1, "title": "LLM Foundations", "topics": ["Prompting", "Tool Use"]}
            ],
        },
    )
    assert draft_res.status_code == 201
    course1 = draft_res.json()["data"]
    assert course1["slug"] == "applied-ai-engineering"
    assert course1["status"] == "draft"

    # Hidden publicly while draft
    pub_list = client.get("/api/v1/institute/courses")
    assert pub_list.status_code == 200
    assert pub_list.json()["data"]["total"] == 0
    assert client.get(f"/api/v1/institute/courses/{course1['slug']}").status_code == 404
    assert client.get("/api/v1/institute/categories").json()["data"] == []

    # Toggle draft -> active: now visible publicly & in categories
    tog1 = client.patch(
        f"/api/v1/institute/admin/courses/{course1['id']}/toggle-status",
        headers=headers,
    )
    assert tog1.status_code == 200
    assert tog1.json()["data"]["status"] == "active"

    pub_detail = client.get(f"/api/v1/institute/courses/{course1['slug']}")
    assert pub_detail.status_code == 200
    assert pub_detail.json()["data"]["title"] == "Applied AI Engineering"
    assert pub_detail.json()["data"]["seats_left"] == 25

    cats = client.get("/api/v1/institute/categories").json()["data"]
    assert cats == [{"name": "Artificial Intelligence", "course_count": 1}]

    # 3. Duplicate title auto-generates unique suffix -2, -3 even across soft deletes
    dup_res = client.post(
        "/api/v1/institute/admin/courses",
        headers=headers,
        json={
            "title": "Applied AI Engineering",
            "description": "Second cohort syllabus for applied AI systems and evals.",
            "category": "Artificial Intelligence",
            "level": "advanced",
            "duration": "10 Weeks",
            "fee": 70000,
            "total_seats": 20,
            "status": "active",
        },
    )
    assert dup_res.status_code == 201
    assert dup_res.json()["data"]["slug"] == "applied-ai-engineering-2"

    # Inactive status is also hidden publicly
    inact_res = client.patch(
        f"/api/v1/institute/admin/courses/{dup_res.json()['data']['id']}",
        headers=headers,
        json={"status": "inactive"},
    )
    assert inact_res.status_code == 200
    assert (
        client.get(f"/api/v1/institute/courses/{dup_res.json()['data']['slug']}").status_code
        == 404
    )

    # 4. Real seat calculation excludes dropped enrollments
    stu_user = User(
        email="seat-check@aivontech.com",
        name="Seat Student",
        hashed_password=hash_password("Pass!12345"),
        is_active=True,
        is_verified=True,
        role="student",
    )
    stu_user2 = User(
        email="seat-check-2@aivontech.com",
        name="Seat Dropped Student",
        hashed_password=hash_password("Pass!12345"),
        is_active=True,
        is_verified=True,
        role="student",
    )
    session.add_all([stu_user, stu_user2])
    session.flush()
    stu1 = Student(user_id=stu_user.id, enrollment_code="AIV-STU-1001")
    stu2 = Student(user_id=stu_user2.id, enrollment_code="AIV-STU-1002")
    session.add_all([stu1, stu2])
    session.flush()
    course1_uuid = uuid.UUID(course1["id"])
    session.add(Enrollment(student_id=stu1.id, course_id=course1_uuid, status="active"))
    session.add(Enrollment(student_id=stu2.id, course_id=course1_uuid, status="dropped"))
    session.commit()

    detail_after_enroll = client.get(f"/api/v1/institute/courses/{course1['slug']}").json()["data"]
    assert detail_after_enroll["enrolled_count"] == 1
    assert detail_after_enroll["seats_left"] == 24

    # 5. Soft delete course -> hidden everywhere, preserves linked enrollment, third duplicate gets -3
    del_course = client.delete(
        f"/api/v1/institute/admin/courses/{course1['id']}",
        headers=headers,
    )
    assert del_course.status_code == 200
    assert del_course.json()["data"]["preserved_enrollments"] == 2
    assert client.get(f"/api/v1/institute/courses/{course1['slug']}").status_code == 404
    assert client.get("/api/v1/institute/courses").json()["data"]["total"] == 0

    third_res = client.post(
        "/api/v1/institute/admin/courses",
        headers=headers,
        json={
            "title": "Applied AI Engineering",
            "description": "Third cohort syllabus for applied AI systems and deployment.",
            "category": "Artificial Intelligence",
            "level": "beginner",
            "duration": "8 Weeks",
            "fee": 50000,
            "total_seats": 30,
            "status": "active",
        },
    )
    assert third_res.status_code == 201
    assert third_res.json()["data"]["slug"] == "applied-ai-engineering-3"

    # Soft delete instructor safely detaches active courses
    del_inst = client.delete(
        f"/api/v1/institute/admin/instructors/{instructor_id}",
        headers=headers,
    )
    assert del_inst.status_code == 200
    assert client.get(f"/api/v1/institute/admin/instructors/{instructor_id}", headers=headers).status_code == 404

    # Audit logs recorded every action
    actions = {
        log.action
        for log in session.exec(select(AuditLog)).all()
    }
    assert {
        "instructor.create",
        "instructor.update",
        "instructor.toggle_active",
        "instructor.delete",
        "course.create",
        "course.update",
        "course.toggle_status",
        "course.delete",
    }.issubset(actions)


def test_thumbnail_upload_validation_and_safe_serving(
    client: TestClient,
    admin_user: User,
) -> None:
    headers = _make_bearer(admin_user)

    # Disallowed extension
    bad_ext = client.post(
        "/api/v1/institute/admin/uploads/thumbnail",
        headers=headers,
        files={"file": ("evil.svg", b"<svg></svg>", "image/svg+xml")},
    )
    assert bad_ext.status_code == 400

    # Spoofed magic bytes
    fake_png = client.post(
        "/api/v1/institute/admin/uploads/thumbnail",
        headers=headers,
        files={"file": ("bad.png", b"not-a-real-png", "image/png")},
    )
    assert fake_png.status_code == 400

    # Oversized > 2 MB
    huge_png = client.post(
        "/api/v1/institute/admin/uploads/thumbnail",
        headers=headers,
        files={
            "file": (
                "huge.png",
                b"\x89PNG\r\n\x1a\n" + b"a" * (2 * 1024 * 1024 + 64),
                "image/png",
            )
        },
    )
    assert huge_png.status_code == 413

    # Valid WEBP upload with unsafe path characters in filename
    valid_webp = client.post(
        "/api/v1/institute/admin/uploads/thumbnail",
        headers=headers,
        files={
            "file": (
                "../../my course cover?.webp",
                b"RIFF\x00\x00\x00\x00WEBPVP8 ",
                "image/webp",
            )
        },
    )
    assert valid_webp.status_code == 201
    payload = valid_webp.json()["data"]
    assert payload["filename"] == "my_course_cover.webp"
    assert payload["mime_type"] == "image/webp"
    assert payload["thumbnail_url"].startswith("/api/v1/institute/media/thumbnails/")

    # Public fetch serves bytes cleanly with nosniff header
    fetch_img = client.get(payload["thumbnail_url"])
    assert fetch_img.status_code == 200
    assert fetch_img.headers["x-content-type-options"] == "nosniff"
    assert fetch_img.content.startswith(b"RIFF")

    # Path traversal rejected
    assert client.get("/api/v1/institute/media/thumbnails/..%2F..%2Fsecret.png").status_code == 404
