"""Import all SQLModel table models so SQLModel.metadata registers them for Alembic."""

from sqlmodel import SQLModel

from app.models import (  # noqa: F401
    Announcement,
    Attendance,
    AuditLog,
    Batch,
    Certificate,
    ChatMessage,
    ChatSession,
    ContactMessage,
    Course,
    Enrollment,
    Fee,
    InstituteInquiry,
    Instructor,
    JobApplication,
    JobApplicationFile,
    JobPosting,
    NewsletterSubscriber,
    OAuthAccount,
    RefreshToken,
    Result,
    Student,
    User,
    VerificationToken,
)

target_metadata = SQLModel.metadata
