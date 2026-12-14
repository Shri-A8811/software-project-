from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import require_role
from app.models.user import User, UserRole
from app.schemas.harvest import HarvestCreate, HarvestUpdate, HarvestReview, HarvestLossRecord, HarvestOut
from app.modules.harvest_management.service import HarvestService

router = APIRouter()


@router.post("/", response_model=HarvestOut, status_code=status.HTTP_201_CREATED)
def submit_harvest(
    data: HarvestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value])),
):
    return HarvestService.create_harvest(db, current_user, data)


@router.get("/", response_model=List[HarvestOut])
def list_harvests(
    crop: Optional[str] = Query(None, description="Filter by crop name"),
    status_filter: Optional[str] = Query(None, description="Filter by harvest status"),
    farmer_id: Optional[int] = Query(None, description="Filter by farmer ID (Manager only)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    return HarvestService.list_harvests(
        db=db,
        user=current_user,
        crop=crop,
        status_filter=status_filter,
        farmer_id=farmer_id,
    )


@router.get("/{harvest_id}", response_model=HarvestOut)
def get_harvest(
    harvest_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    harvest = HarvestService.get_by_id(db, harvest_id)
    if not harvest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Harvest record not found.")

    if current_user.role == UserRole.FARMER.value:
        if not current_user.farmer_profile or harvest.farmer_id != current_user.farmer_profile.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return harvest


@router.put("/{harvest_id}", response_model=HarvestOut)
def update_harvest(
    harvest_id: int,
    data: HarvestUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    return HarvestService.update_harvest(db, current_user, harvest_id, data)


@router.delete("/{harvest_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_harvest(
    harvest_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value])),
):
    HarvestService.delete_harvest(db, current_user, harvest_id)


@router.post("/{harvest_id}/review", response_model=HarvestOut)
def review_harvest(
    harvest_id: int,
    review: HarvestReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return HarvestService.review_harvest(db, current_user, harvest_id, review)


@router.post("/{harvest_id}/loss", response_model=HarvestOut)
def record_loss(
    harvest_id: int,
    data: HarvestLossRecord,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    return HarvestService.record_loss(db, current_user, harvest_id, data)
