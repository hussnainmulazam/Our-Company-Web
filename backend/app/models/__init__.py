"""SQLModel table models package."""

from app.models.careers import JobApplication, JobApplicationFile, JobPosting
from app.models.chat import ChatMessage, ChatSession
from app.models.contact import ContactMessage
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
)
from app.models.newsletter import NewsletterSubscriber
from app.models.user import OAuthAccount, RefreshToken, User, VerificationToken

__all__ = [
    "User",
    "OAuthAccount",
    "RefreshToken",
    "VerificationToken",
    "ContactMessage",
    "NewsletterSubscriber",
    "JobPosting",
    "JobApplication",
    "JobApplicationFile",
    "ChatSession",
    "ChatMessage",
    "Instructor",
    "Course",
    "Batch",
    "Student",
    "Enrollment",
    "Attendance",
    "Result",
    "Fee",
    "Announcement",
    "Certificate",
    "InstituteInquiry",
    "AuditLog",
]
