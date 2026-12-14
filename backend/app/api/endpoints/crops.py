from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import require_role
from app.models.crop import CropCategory
from app.models.audit import AuditLog
from app.models.user import User, UserRole
from app.schemas.crop import CropCategoryCreate, CropCategoryUpdate, CropCategoryOut

router = APIRouter()


@router.get("/", response_model=List[CropCategoryOut])
def list_crop_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value])),
):
    return db.query(CropCategory).order_by(CropCategory.name.asc()).all()


@router.post("/", response_model=CropCategoryOut, status_code=status.HTTP_201_CREATED)
def create_crop_category(
    data: CropCategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    existing = db.query(CropCategory).filter(CropCategory.name.ilike(data.name.strip())).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Crop category '{data.name}' already exists.",
        )

    cat = CropCategory(
        name=data.name.strip(),
        description=data.description,
        default_shelf_life_days=data.default_shelf_life_days,
        standard_loss_rate_pct=data.standard_loss_rate_pct,
        perishability_tier=data.perishability_tier,
        ideal_storage_temp=data.ideal_storage_temp,
    )
    db.add(cat)
    db.flush()
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="CROP_CATEGORY_CREATED",
            entity_type="CropCategory",
            entity_id=cat.id,
            details=f"Created crop category {cat.name} (shelf life: {cat.default_shelf_life_days}d, tier: {cat.perishability_tier})",
        )
    )
    db.commit()
    db.refresh(cat)
    return cat


@router.put("/{crop_id}", response_model=CropCategoryOut)
def update_crop_category(
    crop_id: int,
    data: CropCategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.FACTORY_MANAGER.value])),
):
    cat = db.query(CropCategory).filter(CropCategory.id == crop_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Crop category not found.")

    if data.name is not None:
        cat.name = data.name.strip()
    if data.description is not None:
        cat.description = data.description
    if data.default_shelf_life_days is not None:
        cat.default_shelf_life_days = data.default_shelf_life_days
    if data.standard_loss_rate_pct is not None:
        cat.standard_loss_rate_pct = data.standard_loss_rate_pct
    if data.perishability_tier is not None:
        cat.perishability_tier = data.perishability_tier
    if data.ideal_storage_temp is not None:
        cat.ideal_storage_temp = data.ideal_storage_temp

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="CROP_CATEGORY_UPDATED",
            entity_type="CropCategory",
            entity_id=cat.id,
            details=f"Updated crop category {cat.name} (shelf life: {cat.default_shelf_life_days}d, tier: {cat.perishability_tier})",
        )
    )
    db.commit()
    db.refresh(cat)
    return cat
