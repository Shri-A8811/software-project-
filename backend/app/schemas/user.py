from typing import Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr


class FarmerProfileOut(BaseModel):
    id: int
    farm_name: str
    location: str
    farm_size_acres: float
    primary_crops: str

    class Config:
        from_attributes = True


class ManagerProfileOut(BaseModel):
    id: int
    employee_id: str
    department: str
    shift: str

    class Config:
        from_attributes = True


class MaintenanceProfileOut(BaseModel):
    id: int
    employee_id: str
    specialization: str
    availability_status: str

    class Config:
        from_attributes = True


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: str
    phone: Optional[str] = None
    is_active: bool
    created_at: datetime
    farmer_profile: Optional[FarmerProfileOut] = None
    manager_profile: Optional[ManagerProfileOut] = None
    maintenance_profile: Optional[MaintenanceProfileOut] = None

    class Config:
        from_attributes = True


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    # Farmer specific
    farm_name: Optional[str] = None
    location: Optional[str] = None
    farm_size_acres: Optional[float] = None
    primary_crops: Optional[str] = None
    # Manager/Maintenance specific
    department: Optional[str] = None
    shift: Optional[str] = None
    specialization: Optional[str] = None
    availability_status: Optional[str] = None


class UserStatusUpdate(BaseModel):
    is_active: bool


class TechnicianDirectoryItem(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    employee_id: str
    specialization: str
    availability_status: str


class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    actor_name: Optional[str] = None
    actor_role: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    details: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True
