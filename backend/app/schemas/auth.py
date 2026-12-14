from typing import Optional
from pydantic import BaseModel, EmailStr, Field

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    full_name: str
    email: str

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    role: Optional[str] = None
    exp: Optional[int] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    role: str  # farmer, factory_manager, maintenance
    phone: Optional[str] = None
    invite_code: Optional[str] = None
    # Farmer specific
    farm_name: Optional[str] = None
    location: Optional[str] = None
    farm_size_acres: Optional[float] = 0.0
    primary_crops: Optional[str] = None
    # Factory Manager / Maintenance specific
    employee_id: Optional[str] = None
    department: Optional[str] = None
    specialization: Optional[str] = None
