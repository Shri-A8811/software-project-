from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.notification import NotificationOut, NotificationCountOut, NotificationFeedOut
from app.modules.reports_notifications.notification_service import NotificationService

router = APIRouter()


@router.get("/feed", response_model=NotificationFeedOut)
def get_notification_feed(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = NotificationService.get_user_notifications(db, current_user)
    unread_count = NotificationService.get_unread_count(db, current_user)
    return {"items": items, "unread_count": unread_count}


@router.get("/", response_model=List[NotificationOut])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return NotificationService.get_user_notifications(db, current_user)


@router.get("/unread-count", response_model=NotificationCountOut)
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count = NotificationService.get_unread_count(db, current_user)
    return {"unread_count": count}


@router.put("/{notification_id}/read")
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    success = NotificationService.mark_as_read(db, current_user, notification_id)
    return {"success": success}


@router.put("/mark-all-read")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    updated = NotificationService.mark_all_as_read(db, current_user)
    return {"marked_read": updated}
