"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1 import admin, auth, careers, chat, contact, institute, newsletter, users

api_v1_router = APIRouter()
api_v1_router.include_router(auth.router)
api_v1_router.include_router(admin.router)
api_v1_router.include_router(users.router)
api_v1_router.include_router(contact.router)
api_v1_router.include_router(newsletter.router)
api_v1_router.include_router(careers.router)
api_v1_router.include_router(chat.router)
api_v1_router.include_router(institute.router)
