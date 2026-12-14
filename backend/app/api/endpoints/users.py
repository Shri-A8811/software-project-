from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import get_current_user, require_role
from app.models.user import User, UserRole
from app.schemas.user import (
    UserOut,
    ProfileUpdate,
    UserStatusUpdate,
    TechnicianDirectoryItem,
    AuditLogOut,
)
from app.modules.user_management.service import UserService

router = APIRouter()


@router.get("/", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return UserService.get_all_users(db)


@router.patch("/{user_id}/status", response_model=UserOut)
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return UserService.set_user_active_status(db, current_user, user_id, payload.is_active)


@router.get("/technicians", response_model=List[TechnicianDirectoryItem])
def list_technicians(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    return UserService.list_technicians(db)


@router.get("/audit-logs", response_model=List[AuditLogOut])
def list_audit_logs(
    action: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return UserService.list_audit_logs(db, action=action, entity_type=entity_type, limit=limit)


@router.put("/profile", response_model=UserOut)
def update_profile(
    update_data: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return UserService.update_profile(db, current_user, update_data)
