"""Module 4 tests covering isolated student auth cookies, honeypot, rollback, RBAC, CSRF, and profile ownership."""

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, func, select

from app.core.security import create_access_token, hash_password
from app.models.institute import AuditLog, Student
from app.models.user import User, utcnow


def test_student_signup_ignores_role_common_passwords_honeypot_and_duplicates(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    # 1. Client passing role="admin" is silently ignored; creates ONLY role="student"
    res = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Zainab Fatima",
            "email": "zainab@aivontech.com",
            "password": "ZainabStrong!920",
            "phone": "03001112233",
            "city": "Okara",
            "education": "BS Computer Science",
            "role": "admin",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["success"] is True
    assert body["data"]["user"]["role"] == "student"
    assert body["data"]["student"]["enrollment_code"].startswith("AIV-STU-")

    # Must set student cookies ONLY (never company/admin cookies)
    assert "aivontech_student_access_token" in client.cookies
    assert "aivontech_student_refresh_token" in client.cookies
    assert "aivontech_access_token" not in client.cookies
    assert "aivontech_refresh_token" not in client.cookies

    # 2. Very common password rejected -> 422
    common_pw = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Weak User",
            "email": "weakpw@aivontech.com",
            "password": "Password123!",
        },
    )
    assert common_pw.status_code == 422

    # 3. Honeypot triggered -> 400
    bot_res = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Spam Bot",
            "email": "bot@aivontech.com",
            "password": "UniqueStrong!987",
            "website_hp": "https://spam.example.com",
        },
    )
    assert bot_res.status_code == 400

    # 4. Existing admin email cannot register or alter admin's role; returns generic error
    dup_admin = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Spoof Admin",
            "email": admin_user.email,
            "password": "UniqueStrong!987",
        },
    )
    assert dup_admin.status_code == 400
    assert "Registration could not be completed" in dup_admin.text
    session.refresh(admin_user)
    assert admin_user.role == "admin"

    # 5. Student cookie cannot access admin routes (401); Student Bearer cannot access admin routes (403)
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/institute/admin/courses").status_code == 401
    assert client.get("/api/v1/admin/jobs").status_code == 401

    student_user = session.exec(select(User).where(User.email == "zainab@aivontech.com")).first()
    assert student_user is not None
    student_bearer = {
        "Authorization": f"Bearer {create_access_token(student_user.id, student_user.role)}"
    }
    assert client.get("/api/v1/institute/admin/courses", headers=student_bearer).status_code == 403
    assert client.get("/api/v1/admin/overview", headers=student_bearer).status_code == 403

    # Audit log entry created on signup cleanly without secrets
    signup_log = session.exec(
        select(AuditLog).where(AuditLog.action == "student.signup", AuditLog.actor_id == student_user.id)
    ).first()
    assert signup_log is not None
    assert "password" not in str(signup_log.details).lower()


def test_student_signup_transaction_rollback_leaves_no_orphan_user(
    session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services import auth_service

    users_before = session.exec(select(func.count(User.id))).one()
    students_before = session.exec(select(func.count(Student.id))).one()

    # Force Student creation step to raise after User flush
    def _boom(*_args, **_kwargs):
        raise IntegrityError("forced", {}, Exception("forced failure"))

    monkeypatch.setattr(auth_service, "_generate_unique_student_code", _boom)

    from fastapi import HTTPException

    with pytest.raises(HTTPException) as exc_info:
        auth_service.signup_student(
            session,
            email="rollback-test@aivontech.com",
            name="Rollback Victim",
            password="UniqueStrong!987",
        )
    assert exc_info.value.status_code == 400
    assert session.exec(select(func.count(User.id))).one() == users_before
    assert session.exec(select(func.count(Student.id))).one() == students_before


def test_student_and_admin_sessions_coexist_and_csrf_origin_guarded(
    client: TestClient,
    admin_user: User,
) -> None:
    # 1. Admin signs in first -> admin cookies set
    admin_login = client.post(
        "/api/v1/auth/admin/login",
        json={"email": admin_user.email, "password": "AdminPass!123"},
        headers={"X-Forwarded-For": "10.0.1.5"},
    )
    assert admin_login.status_code == 200
    admin_cookie_before = client.cookies.get("aivontech_access_token")
    assert admin_cookie_before is not None

    # 2. Admin cannot sign into student login (generic 401)
    admin_as_student = client.post(
        "/api/v1/institute/auth/login",
        json={"email": admin_user.email, "password": "AdminPass!123"},
        headers={"X-Forwarded-For": "10.0.1.6"},
    )
    assert admin_as_student.status_code == 401

    # 3. Student signs up in the SAME browser jar -> BOTH sessions coexist cleanly
    stu_signup = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Hamza Ali",
            "email": "hamza@aivontech.com",
            "password": "HamzaStrong!920",
        },
    )
    assert stu_signup.status_code == 201
    assert client.cookies.get("aivontech_access_token") == admin_cookie_before
    assert "aivontech_student_access_token" in client.cookies

    # 4. Both admin and student endpoints work simultaneously
    assert client.get("/api/v1/institute/admin/courses").status_code == 200
    stu_me = client.get("/api/v1/institute/student/me")
    assert stu_me.status_code == 200
    assert stu_me.json()["data"]["email"] == "hamza@aivontech.com"

    # 5. Untrusted Origin rejected (CSRF protection)
    csrf_res = client.post(
        "/api/v1/institute/auth/logout",
        headers={"Origin": "https://evil-attacker.example.com"},
    )
    assert csrf_res.status_code == 403

    # 6. Student logout clears ONLY student cookies; admin remains signed in
    assert client.post("/api/v1/institute/auth/logout").status_code == 200
    assert client.get("/api/v1/institute/student/me").status_code == 401
    assert client.get("/api/v1/institute/auth/session").json()["data"]["authenticated"] is False
    assert client.get("/api/v1/institute/admin/courses").status_code == 200

    # 7. Student logs back in, Admin logs out -> Student remains signed in
    assert (
        client.post(
            "/api/v1/institute/auth/login",
            json={"email": "hamza@aivontech.com", "password": "HamzaStrong!920"},
            headers={"X-Forwarded-For": "10.0.1.7"},
        ).status_code
        == 200
    )
    assert client.post("/api/v1/auth/logout").status_code == 200
    assert client.get("/api/v1/institute/admin/courses").status_code == 401
    assert client.get("/api/v1/institute/student/me").status_code == 200


def test_student_deactivated_refresh_rate_limit_audit_and_ownership(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    s1 = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "Student One",
            "email": "stu1@aivontech.com",
            "password": "StuOneStrong!920",
            "city": "Lahore",
        },
    )
    assert s1.status_code == 201

    # Refresh token rotation
    old_refresh = client.cookies.get("aivontech_student_refresh_token")
    ref_res = client.post("/api/v1/institute/auth/refresh")
    assert ref_res.status_code == 200
    new_refresh = client.cookies.get("aivontech_student_refresh_token")
    assert new_refresh is not None and new_refresh != old_refresh

    # Own profile update
    upd = client.patch(
        "/api/v1/institute/student/me",
        json={"name": "Student One Updated", "city": "Islamabad"},
    )
    assert upd.status_code == 200
    assert upd.json()["data"]["city"] == "Islamabad"

    # Admin token directly sent (with no student cookie) -> 403
    client.post("/api/v1/institute/auth/logout")
    admin_bearer = {
        "Authorization": f"Bearer {create_access_token(admin_user.id, admin_user.role)}"
    }
    assert client.get("/api/v1/institute/student/me", headers=admin_bearer).status_code == 403

    # Re-login, then deactivate student -> blocked on /student/me, /refresh, and /login
    assert (
        client.post(
            "/api/v1/institute/auth/login",
            json={"email": "stu1@aivontech.com", "password": "StuOneStrong!920"},
            headers={"X-Forwarded-For": "10.0.1.20"},
        ).status_code
        == 200
    )
    stu_row = session.exec(select(Student)).first()
    assert stu_row is not None
    stu_row.is_active = False
    stu_row.deleted_at = utcnow()
    session.add(stu_row)
    session.commit()

    assert client.get("/api/v1/institute/student/me").status_code == 403
    assert client.post("/api/v1/institute/auth/refresh").status_code == 403
    assert (
        client.post(
            "/api/v1/institute/auth/login",
            json={"email": "stu1@aivontech.com", "password": "StuOneStrong!920"},
            headers={"X-Forwarded-For": "10.0.1.21"},
        ).status_code
        == 403
    )

    # Create active student 2, test wrong password + audit log + 5-failure 429 lockout
    assert (
        client.post(
            "/api/v1/institute/auth/signup",
            json={
                "name": "Student Two",
                "email": "stu2@aivontech.com",
                "password": "StuTwoStrong!920",
            },
        ).status_code
        == 201
    )
    client.post("/api/v1/institute/auth/logout")

    for _ in range(5):
        r = client.post(
            "/api/v1/institute/auth/login",
            json={"email": "stu2@aivontech.com", "password": "WrongPassword!9"},
            headers={"X-Forwarded-For": "10.0.1.99"},
        )
        assert r.status_code == 401
        assert "Invalid email or password." in r.text

    locked = client.post(
        "/api/v1/institute/auth/login",
        json={"email": "stu2@aivontech.com", "password": "StuTwoStrong!920"},
        headers={"X-Forwarded-For": "10.0.1.99"},
    )
    assert locked.status_code == 429

    fail_logs = session.exec(
        select(AuditLog).where(AuditLog.action == "student.login_failed")
    ).all()
    assert len(fail_logs) >= 5
    for log_row in fail_logs:
        assert "WrongPassword" not in str(log_row.details)


def test_existing_company_oauth_and_password_users_activate_student_safely(
    client: TestClient,
    session: Session,
    admin_user: User,
) -> None:
    """Existing role='user' accounts (including Google OAuth) activate Student profile without altering role."""
    # 1. Create a passwordless Google-OAuth style company user (role='user', hashed_password=None)
    oauth_user = User(
        email="oauth.company@aivontech.com",
        name="OAuth Learner",
        hashed_password=None,
        role="user",
        is_active=True,
        is_verified=True,
    )
    # Also create a password-based company user without a Student record yet
    pw_user = User(
        email="pw.company@aivontech.com",
        name="Password Company User",
        hashed_password=hash_password("CompanyPass!88"),
        role="user",
        is_active=True,
        is_verified=True,
    )
    session.add(oauth_user)
    session.add(pw_user)
    session.commit()
    session.refresh(oauth_user)
    session.refresh(pw_user)

    # Public signup MUST still reject existing company email with generic message and NOT change role
    dup_res = client.post(
        "/api/v1/institute/auth/signup",
        json={
            "name": "OAuth Learner",
            "email": "oauth.company@aivontech.com",
            "password": "SomeStrongPassword!9",
        },
    )
    assert dup_res.status_code == 400
    assert dup_res.json()["message"] == "Registration could not be completed. Please verify your details or sign in."
    session.refresh(oauth_user)
    assert oauth_user.role == "user"

    # Unauthenticated activation is rejected (401)
    assert client.post("/api/v1/institute/auth/activate-student").status_code == 401

    # Admin user cannot call activate-student (403)
    admin_res = client.post(
        "/api/v1/auth/admin/login",
        json={"email": admin_user.email, "password": "AdminPass!123"},
    )
    assert admin_res.status_code == 200
    assert client.post("/api/v1/institute/auth/activate-student").status_code == 403
    client.post("/api/v1/auth/logout")

    # Password company user without Student record cannot student-login before activation (403)
    no_stu_login = client.post(
        "/api/v1/institute/auth/login",
        json={"email": "pw.company@aivontech.com", "password": "CompanyPass!88"},
    )
    assert no_stu_login.status_code == 403

    # OAuth company user activates Student profile via company Bearer/cookie session
    oauth_token = create_access_token(str(oauth_user.id), role="user")
    client.cookies.set("aivontech_access_token", oauth_token)
    act_res = client.post(
        "/api/v1/institute/auth/activate-student",
        json={"phone": "03001112233", "city": "Dipalpur", "education": "BS CS"},
    )
    assert act_res.status_code == 200
    act_body = act_res.json()["data"]
    assert act_body["student"]["city"] == "Dipalpur"
    assert act_body["student"]["enrollment_code"].startswith("AIV-STU-")
    assert "aivontech_student_access_token" in client.cookies
    assert "aivontech_student_refresh_token" in client.cookies
    assert client.cookies.get("aivontech_access_token") == oauth_token

    # User.role remains 'user' (no privilege mutation) and admin routes stay forbidden (403)
    session.refresh(oauth_user)
    assert oauth_user.role == "user"
    assert client.get("/api/v1/institute/student/me").status_code == 200
    assert client.get("/api/v1/institute/admin/courses").status_code == 403
    assert client.get("/api/v1/admin/overview").status_code == 403

    # Idempotent second call does not duplicate Student row
    act_again = client.post("/api/v1/institute/auth/activate-student")
    assert act_again.status_code == 200
    assert act_again.json()["data"]["student"]["id"] == act_body["student"]["id"]

    # Refresh token rotation works cleanly for active Student owned by role='user'
    ref_res = client.post("/api/v1/institute/auth/refresh")
    assert ref_res.status_code == 200
    assert ref_res.json()["data"]["authenticated"] is True

    # Audit log recorded student.activate
    act_log = session.exec(
        select(AuditLog).where(AuditLog.action == "student.activate")
    ).first()
    assert act_log is not None

    # Deactivating Student blocks refresh & /student/me even when User.role == 'user'
    stu_row = session.exec(select(Student).where(Student.user_id == oauth_user.id)).first()
    assert stu_row is not None
    stu_row.is_active = False
    stu_row.updated_at = utcnow()
    session.add(stu_row)
    session.commit()
    assert client.get("/api/v1/institute/student/me").status_code == 403
    assert client.post("/api/v1/institute/auth/refresh").status_code == 403

    # Activate password-based company user via /activate-student, then verify /institute/auth/login works
    client.cookies.clear()
    pw_token = create_access_token(str(pw_user.id), role="user")
    client.cookies.set("aivontech_access_token", pw_token)
    assert client.post("/api/v1/institute/auth/activate-student").status_code == 200
    client.cookies.clear()
    pw_login = client.post(
        "/api/v1/institute/auth/login",
        json={"email": "pw.company@aivontech.com", "password": "CompanyPass!88"},
    )
    assert pw_login.status_code == 200
    assert client.get("/api/v1/institute/student/me").status_code == 200

