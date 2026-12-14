from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import get_current_user, require_role
from app.models.user import User, UserRole
from app.schemas.processing import (
    ProcessingScheduleOut,
    ScheduleItemOut,
    AutoScheduleRequest,
    ScheduleItemUpdate,
    ScheduleInsightsOut,
    ScheduleSimulationOut,
    RebalanceResultOut,
)
from app.modules.processing.service import ProcessingService

router = APIRouter()


@router.post("/auto-generate", response_model=ProcessingScheduleOut, status_code=status.HTTP_201_CREATED)
def auto_generate_schedule(
    req: AutoScheduleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return ProcessingService.auto_generate_schedule(db, current_user, req)


@router.post("/simulate", response_model=ScheduleSimulationOut)
def simulate_schedule(
    req: AutoScheduleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return ProcessingService.simulate_schedule(db, current_user, req)


@router.post("/rebalance", response_model=RebalanceResultOut)
def rebalance_schedule(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return ProcessingService.rebalance_conflicts(db, current_user)


@router.get("/insights", response_model=ScheduleInsightsOut)
def get_schedule_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return ProcessingService.get_insights(db)


@router.get("/schedules", response_model=List[ProcessingScheduleOut])
def list_schedules(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return ProcessingService.list_schedules(db)


@router.get("/schedules/{schedule_id}", response_model=ProcessingScheduleOut)
def get_schedule(
    schedule_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    schedule = ProcessingService.get_schedule(db, schedule_id)
    if not schedule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found.")
    return schedule


@router.get("/items", response_model=List[ScheduleItemOut])
def list_schedule_items(
    machine_id: Optional[int] = Query(None, description="Filter by machine ID"),
    status_filter: Optional[str] = Query(None, description="Filter by job status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return ProcessingService.list_schedule_items(
        db,
        user=current_user,
        machine_id=machine_id,
        status_filter=status_filter,
    )


@router.put("/items/{item_id}", response_model=ScheduleItemOut)
def reschedule_item(
    item_id: int,
    data: ScheduleItemUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return ProcessingService.reschedule_item(db, current_user, item_id, data)
