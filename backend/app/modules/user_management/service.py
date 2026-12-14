from typing import Optional, List
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status
from app.core.config import settings
from app.models.user import User, Farmer, FactoryManager, MaintenanceTeamMember, UserRole
from app.models.audit import AuditLog
from app.schemas.auth import RegisterRequest
from app.schemas.user import ProfileUpdate, TechnicianDirectoryItem, AuditLogOut
from app.core.security import get_password_hash, verify_password


class UserService:
    @staticmethod
    def get_by_id(db: Session, user_id: int) -> Optional[User]:
        return db.query(User).filter(User.id == user_id).first()

    @staticmethod
    def get_by_email(db: Session, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email.lower()).first()

    @staticmethod
    def authenticate(db: Session, email: str, password: str) -> Optional[User]:
        user = UserService.get_by_email(db, email)
        if not user or not user.is_active:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user

    @staticmethod
    def create_user(db: Session, req: RegisterRequest) -> User:
        existing = UserService.get_by_email(db, req.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A user with this email address already exists.",
            )

        role = req.role.lower().strip()
        if role not in [UserRole.FARMER.value, UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid user role: {req.role}. Must be farmer, factory_manager, or maintenance.",
            )

        # Optional staff invite guard when STAFF_INVITE_CODE is configured in env
        if role in [UserRole.FACTORY_MANAGER.value, UserRole.MAINTENANCE.value] and settings.STAFF_INVITE_CODE:
            if (req.invite_code or "") != settings.STAFF_INVITE_CODE:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="A valid staff invite code is required to register as Factory Manager or Maintenance Team.",
                )

        user = User(
            email=req.email.lower().strip(),
            hashed_password=get_password_hash(req.password),
            full_name=req.full_name.strip(),
            role=role,
            phone=req.phone,
            is_active=True,
        )
        db.add(user)
        db.flush()

        # Create respective role profile (composite parts)
        if role == UserRole.FARMER.value:
            farmer = Farmer(
                user_id=user.id,
                farm_name=req.farm_name or f"{req.full_name}'s Farm",
                location=req.location or "Region Valley",
                farm_size_acres=req.farm_size_acres or 10.0,
                primary_crops=req.primary_crops or "Maize, Wheat",
            )
            db.add(farmer)
        elif role == UserRole.FACTORY_MANAGER.value:
            emp_id = req.employee_id or f"MGR-{user.id:04d}"
            manager = FactoryManager(
                user_id=user.id,
                employee_id=emp_id,
                department=req.department or "Agro-Processing & Operations",
                shift="Day",
            )
            db.add(manager)
        elif role == UserRole.MAINTENANCE.value:
            emp_id = req.employee_id or f"TECH-{user.id:04d}"
            tech = MaintenanceTeamMember(
                user_id=user.id,
                employee_id=emp_id,
                specialization=req.specialization or "Mechanical & Electrical Systems",
                availability_status="Available",
            )
            db.add(tech)

        audit = AuditLog(
            user_id=user.id,
            action="USER_REGISTERED",
            entity_type="User",
            entity_id=user.id,
            details=f"Registered as role: {role}",
        )
        db.add(audit)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def update_profile(db: Session, user: User, update_data: ProfileUpdate) -> User:
        if update_data.full_name is not None:
            user.full_name = update_data.full_name
        if update_data.phone is not None:
            user.phone = update_data.phone

        if user.role == UserRole.FARMER.value and user.farmer_profile:
            if update_data.farm_name is not None:
                user.farmer_profile.farm_name = update_data.farm_name
            if update_data.location is not None:
                user.farmer_profile.location = update_data.location
            if update_data.farm_size_acres is not None:
                user.farmer_profile.farm_size_acres = update_data.farm_size_acres
            if update_data.primary_crops is not None:
                user.farmer_profile.primary_crops = update_data.primary_crops

        elif user.role == UserRole.FACTORY_MANAGER.value and user.manager_profile:
            if update_data.department is not None:
                user.manager_profile.department = update_data.department
            if update_data.shift is not None:
                user.manager_profile.shift = update_data.shift

        elif user.role == UserRole.MAINTENANCE.value and user.maintenance_profile:
            if update_data.specialization is not None:
                user.maintenance_profile.specialization = update_data.specialization
            if update_data.availability_status is not None:
                user.maintenance_profile.availability_status = update_data.availability_status

        db.add(
            AuditLog(
                user_id=user.id,
                action="PROFILE_UPDATED",
                entity_type="User",
                entity_id=user.id,
                details=f"Updated profile for {user.email}",
            )
        )
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def get_all_users(db: Session) -> List[User]:
        return (
            db.query(User)
            .options(
                joinedload(User.farmer_profile),
                joinedload(User.manager_profile),
                joinedload(User.maintenance_profile),
            )
            .order_by(User.id.desc())
            .all()
        )

    @staticmethod
    def set_user_active_status(db: Session, actor: User, target_user_id: int, is_active: bool) -> User:
        if actor.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can manage user account activation.",
            )
        if actor.id == target_user_id and not is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own active manager account.",
            )
        target = (
            db.query(User)
            .options(
                joinedload(User.farmer_profile),
                joinedload(User.manager_profile),
                joinedload(User.maintenance_profile),
            )
            .filter(User.id == target_user_id)
            .first()
        )
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

        target.is_active = is_active
        db.add(
            AuditLog(
                user_id=actor.id,
                action="USER_STATUS_UPDATED",
                entity_type="User",
                entity_id=target.id,
                details=f"Set {target.email} is_active={is_active} by {actor.full_name}",
            )
        )
        db.commit()
        db.refresh(target)
        return target

    @staticmethod
    def list_technicians(db: Session) -> List[TechnicianDirectoryItem]:
        rows = (
            db.query(MaintenanceTeamMember)
            .join(User, MaintenanceTeamMember.user_id == User.id)
            .options(joinedload(MaintenanceTeamMember.user))
            .filter(User.is_active == True)
            .order_by(MaintenanceTeamMember.id.asc())
            .all()
        )
        return [
            TechnicianDirectoryItem(
                id=t.id,
                user_id=t.user_id,
                full_name=t.user.full_name,
                email=t.user.email,
                employee_id=t.employee_id,
                specialization=t.specialization,
                availability_status=t.availability_status,
            )
            for t in rows
        ]

    @staticmethod
    def list_audit_logs(
        db: Session,
        action: Optional[str] = None,
        entity_type: Optional[str] = None,
        limit: int = 100,
    ) -> List[AuditLogOut]:
        query = db.query(AuditLog).options(joinedload(AuditLog.user))
        if action:
            query = query.filter(AuditLog.action == action)
        if entity_type:
            query = query.filter(AuditLog.entity_type == entity_type)
        logs = query.order_by(AuditLog.timestamp.desc(), AuditLog.id.desc()).limit(limit).all()
        return [
            AuditLogOut(
                id=log.id,
                user_id=log.user_id,
                actor_name=log.user.full_name if log.user else "System",
                actor_role=log.user.role if log.user else "system",
                action=log.action,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                details=log.details,
                timestamp=log.timestamp,
            )
            for log in logs
        ]
