from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel

class NotificationCreate(BaseModel):
    user_id: int
    title: str
    message: str
    category: str = "system"
    link_url: Optional[str] = None

class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    category: str
    link_url: Optional[str] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True

class NotificationCountOut(BaseModel):
    unread_count: int


class NotificationFeedOut(BaseModel):
    items: List[NotificationOut]
    unread_count: int
