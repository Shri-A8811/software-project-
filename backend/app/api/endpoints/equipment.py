from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import require_role
from app.models.user import User, UserRole
from app.schemas.equipment import MachineCreate, MachineUpdate, MachineOut
from app.modules.equipment_management.service import EquipmentService

router = APIRouter()


@router.get("/", response_model=List[MachineOut])
def list_machines(
    status_filter: Optional[str] = Query(None, description="Filter by status (Available, Breakdown, etc.)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    return EquipmentService.list_machines(db, status_filter=status_filter)


@router.post("/", response_model=MachineOut, status_code=status.HTTP_201_CREATED)
def create_machine(
    data: MachineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return EquipmentService.create_machine(db, current_user, data)


@router.get("/{machine_id}", response_model=MachineOut)
def get_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    machine = EquipmentService.get_machine(db, machine_id)
    if not machine:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Machine not found.")
    return machine


@router.put("/{machine_id}", response_model=MachineOut)
def update_machine(
    machine_id: int,
    data: MachineUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value])),
):
    return EquipmentService.update_machine(db, current_user, machine_id, data)
