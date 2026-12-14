from fastapi import APIRouter
from app.api.endpoints import (
    auth, users, crops, harvests, bookings, processing, equipment, maintenance, notifications, reports
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users & Governance"])
api_router.include_router(crops.router, prefix="/crops", tags=["Crop Master Data"])
api_router.include_router(harvests.router, prefix="/harvests", tags=["Harvest Management"])
api_router.include_router(bookings.router, prefix="/bookings", tags=["Delivery & Bookings"])
api_router.include_router(processing.router, prefix="/processing", tags=["Processing & Scheduling"])
api_router.include_router(equipment.router, prefix="/equipment", tags=["Equipment Management"])
api_router.include_router(maintenance.router, prefix="/maintenance", tags=["Maintenance & Downtime"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(reports.router, prefix="/reports", tags=["Analytics & Reports"])
