from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import require_role
from app.models.user import User, UserRole
from app.schemas.equipment import (
    MaintenanceTaskCreate,
    MaintenanceTaskUpdate,
    MaintenanceTaskComplete,
    MaintenanceTaskOut,
)
from app.modules.equipment_management.service import EquipmentService

router = APIRouter()


@router.get("/", response_model=List[MaintenanceTaskOut])
def list_tasks(
    status_filter: Optional[str] = Query(None, description="Filter by status"),
    machine_id: Optional[int] = Query(None, description="Filter by machine ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    return EquipmentService.list_tasks(db, status_filter=status_filter, machine_id=machine_id)


@router.post("/", response_model=MaintenanceTaskOut, status_code=status.HTTP_201_CREATED)
def report_task(
    data: MaintenanceTaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    return EquipmentService.report_breakdown_or_task(db, current_user, data)


@router.get("/{task_id}", response_model=MaintenanceTaskOut)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    task = EquipmentService.get_task(db, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance task not found.")
    return task


@router.put("/{task_id}", response_model=MaintenanceTaskOut)
def update_task_progress(
    task_id: int,
    data: MaintenanceTaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    return EquipmentService.update_task_progress(db, current_user, task_id, data)


@router.post("/{task_id}/complete", response_model=MaintenanceTaskOut)
def complete_task(
    task_id: int,
    data: MaintenanceTaskComplete,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.MAINTENANCE.value])),
):
    return EquipmentService.complete_task(db, current_user, task_id, data)
