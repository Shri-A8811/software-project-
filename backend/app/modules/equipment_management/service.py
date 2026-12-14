from datetime import datetime, timezone, date
from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status
from app.core.utils import (
    as_naive_utc,
    generate_unique_code,
    normalize_enum_value,
    validate_hhmm_time,
)
from app.models.equipment import (
    Machine,
    MaintenanceTask,
    MachineStatus,
    MaintenancePriority,
    MaintenanceStatus,
)
from app.models.processing import ScheduleItem, ScheduleItemStatus
from app.models.user import User, MaintenanceTeamMember, UserRole
from app.models.notification import Notification
from app.models.audit import AuditLog
from app.schemas.equipment import (
    MachineCreate,
    MachineUpdate,
    MaintenanceTaskCreate,
    MaintenanceTaskUpdate,
    MaintenanceTaskComplete,
)


def _attach_technician_name(task: MaintenanceTask) -> MaintenanceTask:
    if task.assigned_technician and task.assigned_technician.user:
        task.assigned_technician.full_name = task.assigned_technician.user.full_name
    return task


class EquipmentService:
    @staticmethod
    def generate_task_code(db: Session) -> str:
        return generate_unique_code(db, MaintenanceTask, "task_code", "MNT")

    @staticmethod
    def create_machine(db: Session, user: User, data: MachineCreate) -> Machine:
        if user.role != UserRole.FACTORY_MANAGER.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Factory Managers can register equipment.",
            )

        existing = db.query(Machine).filter(Machine.machine_code == data.machine_code.strip()).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Machine code '{data.machine_code}' already exists.",
            )

        win_start = validate_hhmm_time(data.operating_window_start, "operating_window_start")
        win_end = validate_hhmm_time(data.operating_window_end, "operating_window_end")
        if win_start >= win_end:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Operating window end time must be strictly after start time.",
            )

        machine = Machine(
            machine_code=data.machine_code.strip(),
            name=data.name.strip(),
            machine_type=data.machine_type.strip(),
            capacity_per_hour=data.capacity_per_hour,
            supported_crops=data.supported_crops,
            operating_window_start=win_start,
            operating_window_end=win_end,
            status=MachineStatus.AVAILABLE.value,
            location=data.location or "Factory Floor Alpha",
            notes=data.notes,
            next_scheduled_maintenance_date=data.next_scheduled_maintenance_date,
        )
        db.add(machine)
        db.flush()
        db.add(
            AuditLog(
                user_id=user.id,
                action="MACHINE_CREATED",
                entity_type="Machine",
                entity_id=machine.id,
                details=f"Registered machine {machine.machine_code} ({machine.name}), window {win_start}-{win_end}",
            )
        )
        db.commit()
        db.refresh(machine)
        return machine

    @staticmethod
    def list_machines(db: Session, status_filter: Optional[str] = None) -> List[Machine]:
        query = db.query(Machine)
        if status_filter:
            query = query.filter(Machine.status == status_filter)
        return query.order_by(Machine.id.asc()).all()

    @staticmethod
    def get_machine(db: Session, machine_id: int) -> Optional[Machine]:
        return db.query(Machine).filter(Machine.id == machine_id).first()

    @staticmethod
    def update_machine(db: Session, user: User, machine_id: int, data: MachineUpdate) -> Machine:
        machine = EquipmentService.get_machine(db, machine_id)
        if not machine:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Machine not found.")

        open_tasks_count = db.query(MaintenanceTask).filter(
            MaintenanceTask.machine_id == machine.id,
            MaintenanceTask.status.in_([MaintenanceStatus.REPORTED.value, MaintenanceStatus.IN_PROGRESS.value]),
        ).count()

        if user.role == UserRole.MAINTENANCE.value:
            # Maintenance cannot alter factory capacity/specs or operating windows
            forbidden_fields = [
                data.name,
                data.machine_type,
                data.capacity_per_hour,
                data.supported_crops,
                data.operating_window_start,
                data.operating_window_end,
                data.location,
            ]
            if any(v is not None for v in forbidden_fields):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Maintenance technicians cannot modify factory machine throughput specs or operating windows.",
                )
            if data.status is not None:
                target_status = normalize_enum_value(data.status, MachineStatus)
                if target_status == MachineStatus.AVAILABLE.value and open_tasks_count > 0:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Cannot set machine Available while open maintenance tickets remain. Complete and certify the maintenance ticket first.",
                    )
                machine.status = target_status
            if data.operating_hours is not None:
                machine.operating_hours = data.operating_hours
            if data.last_maintenance_date is not None:
                machine.last_maintenance_date = data.last_maintenance_date
            if data.next_scheduled_maintenance_date is not None:
                machine.next_scheduled_maintenance_date = data.next_scheduled_maintenance_date
            if data.notes is not None:
                machine.notes = data.notes

        elif user.role == UserRole.FACTORY_MANAGER.value:
            win_start = (
                validate_hhmm_time(data.operating_window_start, "operating_window_start")
                if data.operating_window_start is not None
                else machine.operating_window_start
            )
            win_end = (
                validate_hhmm_time(data.operating_window_end, "operating_window_end")
                if data.operating_window_end is not None
                else machine.operating_window_end
            )
            if win_start >= win_end:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Operating window end time must be strictly after start time.",
                )

            if data.status is not None:
                target_status = normalize_enum_value(data.status, MachineStatus)
                if target_status == MachineStatus.AVAILABLE.value and (
                    machine.status in [MachineStatus.BREAKDOWN.value, MachineStatus.UNDER_MAINTENANCE.value]
                    or open_tasks_count > 0
                ):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Maintenance Clearance Gate: Only Maintenance Technicians can clear a machine from Breakdown/Under Maintenance back to Available.",
                    )
                if target_status not in [MachineStatus.AVAILABLE.value, MachineStatus.INACTIVE.value]:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Managers can only set machine status to Available or Inactive directly. Use maintenance tickets for breakdowns.",
                    )
                machine.status = target_status

            if data.name is not None:
                machine.name = data.name.strip()
            if data.machine_type is not None:
                machine.machine_type = data.machine_type.strip()
            if data.capacity_per_hour is not None:
                machine.capacity_per_hour = data.capacity_per_hour
            if data.supported_crops is not None:
                machine.supported_crops = data.supported_crops
            machine.operating_window_start = win_start
            machine.operating_window_end = win_end
            if data.last_maintenance_date is not None:
                machine.last_maintenance_date = data.last_maintenance_date
            if data.next_scheduled_maintenance_date is not None:
                machine.next_scheduled_maintenance_date = data.next_scheduled_maintenance_date
            if data.operating_hours is not None:
                machine.operating_hours = data.operating_hours
            if data.location is not None:
                machine.location = data.location
            if data.notes is not None:
                machine.notes = data.notes
        else:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

        db.add(
            AuditLog(
                user_id=user.id,
                action="MACHINE_UPDATED",
                entity_type="Machine",
                entity_id=machine.id,
                details=f"Updated machine {machine.machine_code} (status={machine.status})",
            )
        )
        db.commit()
        db.refresh(machine)
        return machine

    # Maintenance & Breakdown Reporting
    @staticmethod
    def report_breakdown_or_task(db: Session, user: User, data: MaintenanceTaskCreate) -> MaintenanceTask:
        machine = EquipmentService.get_machine(db, data.machine_id)
        if not machine:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Machine not found.")

        priority_val = normalize_enum_value(data.priority, MaintenancePriority)

        if data.maintenance_type == "Corrective Breakdown" or priority_val in [
            MaintenancePriority.HIGH.value,
            MaintenancePriority.CRITICAL.value,
        ]:
            machine.status = MachineStatus.BREAKDOWN.value
        else:
            machine.status = MachineStatus.UNDER_MAINTENANCE.value

        # Flag any upcoming/active scheduled items for this machine as delayed conflict
        future_items = db.query(ScheduleItem).filter(
            ScheduleItem.machine_id == machine.id,
            ScheduleItem.status.in_([ScheduleItemStatus.SCHEDULED.value, ScheduleItemStatus.IN_PROGRESS.value]),
        ).all()
        for item in future_items:
            item.conflict_detected = True
            item.status = ScheduleItemStatus.DELAYED.value
            item.conflict_reason = f"Machine {machine.name} entered {machine.status} status. Rebalance or reassign recommended."

        # Default technician assignment if reporter is maintenance and none specified
        assigned_tech_id = data.assigned_technician_id
        if assigned_tech_id is None and user.role == UserRole.MAINTENANCE.value and user.maintenance_profile:
            assigned_tech_id = user.maintenance_profile.id

        task_code = EquipmentService.generate_task_code(db)
        task = MaintenanceTask(
            task_code=task_code,
            machine_id=machine.id,
            assigned_technician_id=assigned_tech_id,
            reported_by_user_id=user.id,
            issue_description=data.issue_description.strip(),
            fault_category=data.fault_category or "Mechanical",
            priority=priority_val,
            maintenance_type=data.maintenance_type,
            status=MaintenanceStatus.REPORTED.value,
            resource_requirements=data.resource_requirements,
            estimated_repair_minutes=data.estimated_repair_minutes,
            reported_time=datetime.now(timezone.utc),
            cleared_for_operation=False,
        )
        db.add(task)
        db.flush()

        db.add(
            AuditLog(
                user_id=user.id,
                action="MAINTENANCE_REPORTED",
                entity_type="MaintenanceTask",
                entity_id=task.id,
                details=f"Reported {task.maintenance_type} ({priority_val}) on {machine.machine_code}: {task.issue_description}",
            )
        )

        recipients = db.query(User).filter(
            User.role.in_([UserRole.MAINTENANCE.value, UserRole.FACTORY_MANAGER.value]),
            User.is_active == True,
        ).all()
        for r in recipients:
            db.add(
                Notification(
                    user_id=r.id,
                    title=f"Machine Alert: {machine.name} ({machine.status})",
                    message=f"{task.maintenance_type} reported on {machine.name}: {data.issue_description}. Task #{task_code} created ({len(future_items)} jobs impacted).",
                    category="equipment",
                    link_url="maintenance",
                )
            )

        db.commit()
        return EquipmentService.get_task(db, task.id)

    @staticmethod
    def list_tasks(db: Session, status_filter: Optional[str] = None, machine_id: Optional[int] = None) -> List[MaintenanceTask]:
        query = db.query(MaintenanceTask).options(
            joinedload(MaintenanceTask.machine),
            joinedload(MaintenanceTask.assigned_technician).joinedload(MaintenanceTeamMember.user),
        )
        if status_filter:
            query = query.filter(MaintenanceTask.status == status_filter)
        if machine_id:
            query = query.filter(MaintenanceTask.machine_id == machine_id)
        tasks = query.order_by(MaintenanceTask.reported_time.desc()).all()
        return [_attach_technician_name(t) for t in tasks]

    @staticmethod
    def get_task(db: Session, task_id: int) -> Optional[MaintenanceTask]:
        task = (
            db.query(MaintenanceTask)
            .options(
                joinedload(MaintenanceTask.machine),
                joinedload(MaintenanceTask.assigned_technician).joinedload(MaintenanceTeamMember.user),
            )
            .filter(MaintenanceTask.id == task_id)
            .first()
        )
        return _attach_technician_name(task) if task else None

    @staticmethod
    def update_task_progress(db: Session, user: User, task_id: int, data: MaintenanceTaskUpdate) -> MaintenanceTask:
        task = db.query(MaintenanceTask).options(joinedload(MaintenanceTask.machine)).filter(MaintenanceTask.id == task_id).first()
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance task not found.")

        if user.role == UserRole.FACTORY_MANAGER.value:
            # Managers may assign technician or adjust priority only; repair execution belongs to Maintenance Team
            tech_only_fields = [
                data.status,
                data.repair_action,
                data.parts_used,
                data.cost,
                data.cleared_for_operation,
                data.resource_requirements,
                data.estimated_repair_minutes,
            ]
            if any(v is not None for v in tech_only_fields):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only Maintenance Technicians can update repair execution, status, parts, or safety clearance.",
                )
            if data.assigned_technician_id is not None:
                task.assigned_technician_id = data.assigned_technician_id
            if data.priority is not None:
                task.priority = normalize_enum_value(data.priority, MaintenancePriority)
            if data.issue_description is not None:
                task.issue_description = data.issue_description
        elif user.role == UserRole.MAINTENANCE.value:
            if data.assigned_technician_id is not None:
                task.assigned_technician_id = data.assigned_technician_id
            elif task.assigned_technician_id is None and user.maintenance_profile:
                task.assigned_technician_id = user.maintenance_profile.id

            if data.issue_description is not None:
                task.issue_description = data.issue_description
            if data.fault_category is not None:
                task.fault_category = data.fault_category
            if data.priority is not None:
                task.priority = normalize_enum_value(data.priority, MaintenancePriority)
            if data.maintenance_type is not None:
                task.maintenance_type = data.maintenance_type
            if data.resource_requirements is not None:
                task.resource_requirements = data.resource_requirements
            if data.estimated_repair_minutes is not None:
                task.estimated_repair_minutes = data.estimated_repair_minutes
            if data.repair_action is not None:
                task.repair_action = data.repair_action
            if data.parts_used is not None:
                task.parts_used = data.parts_used
            if data.cost is not None:
                task.cost = data.cost

            if data.status is not None:
                target_status = normalize_enum_value(data.status, MaintenanceStatus)
                if target_status == MaintenanceStatus.CLEARED.value and not data.cleared_for_operation and not task.cleared_for_operation:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Use the /complete endpoint with cleared_for_operation=true to certify machine clearance.",
                    )
                task.status = target_status
                if target_status == MaintenanceStatus.IN_PROGRESS.value:
                    if not task.start_time:
                        task.start_time = datetime.now(timezone.utc)
                    if task.machine:
                        task.machine.status = MachineStatus.UNDER_MAINTENANCE.value
        else:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

        db.add(
            AuditLog(
                user_id=user.id,
                action="MAINTENANCE_UPDATED",
                entity_type="MaintenanceTask",
                entity_id=task.id,
                details=f"Updated task {task.task_code} (status={task.status})",
            )
        )
        db.commit()
        return EquipmentService.get_task(db, task.id)

    @staticmethod
    def complete_task(db: Session, user: User, task_id: int, data: MaintenanceTaskComplete) -> MaintenanceTask:
        """Technician-only Maintenance Clearance Gate: calculates downtime & clears machine only when safe."""
        if user.role != UserRole.MAINTENANCE.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Maintenance Clearance Gate: Only certified Maintenance Technicians can complete repairs and clear machinery for operation.",
            )

        task = db.query(MaintenanceTask).options(joinedload(MaintenanceTask.machine)).filter(MaintenanceTask.id == task_id).first()
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance task not found.")

        if task.status == MaintenanceStatus.CLEARED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Maintenance task {task.task_code} has already been completed and cleared.",
            )

        now = datetime.now(timezone.utc)
        now_naive = as_naive_utc(now)
        task.completion_time = now
        task.status = MaintenanceStatus.CLEARED.value if data.cleared_for_operation else MaintenanceStatus.COMPLETED.value
        task.repair_action = data.repair_action.strip()
        task.parts_used = data.parts_used
        task.cost = data.cost
        task.cleared_for_operation = data.cleared_for_operation
        if not task.assigned_technician_id and user.maintenance_profile:
            task.assigned_technician_id = user.maintenance_profile.id

        ref_time = task.reported_time or task.start_time
        if ref_time:
            delta = now_naive - as_naive_utc(ref_time)
            task.downtime_minutes = max(1, int(delta.total_seconds() / 60))

        # Check if any OTHER open tasks exist on this machine before returning to Available
        other_open = db.query(MaintenanceTask).filter(
            MaintenanceTask.machine_id == task.machine_id,
            MaintenanceTask.id != task.id,
            MaintenanceTask.status.in_([MaintenanceStatus.REPORTED.value, MaintenanceStatus.IN_PROGRESS.value]),
        ).count()

        if task.machine:
            task.machine.last_maintenance_date = date.today()
            if data.cleared_for_operation and other_open == 0:
                task.machine.status = MachineStatus.AVAILABLE.value
                # Only auto-clear future Scheduled items; leave Delayed items flagged for manager rebalance
                affected_items = db.query(ScheduleItem).filter(
                    ScheduleItem.machine_id == task.machine.id,
                    ScheduleItem.conflict_detected == True,
                    ScheduleItem.status.in_([ScheduleItemStatus.SCHEDULED.value, ScheduleItemStatus.DELAYED.value]),
                ).all()
                for item in affected_items:
                    if item.start_time > now_naive and item.status == ScheduleItemStatus.SCHEDULED.value:
                        item.conflict_detected = False
                        item.conflict_reason = None
                    else:
                        item.conflict_reason = "Machine cleared by maintenance; click Rebalance to assign updated processing slot."
            else:
                task.machine.status = MachineStatus.UNDER_MAINTENANCE.value

        db.add(
            AuditLog(
                user_id=user.id,
                action="MAINTENANCE_COMPLETED",
                entity_type="MaintenanceTask",
                entity_id=task.id,
                details=f"Task {task.task_code} completed on {task.machine.name if task.machine else 'N/A'}. Downtime: {task.downtime_minutes} mins. Cleared: {data.cleared_for_operation}",
            )
        )

        managers = db.query(User).filter(User.role == UserRole.FACTORY_MANAGER.value, User.is_active == True).all()
        for mgr in managers:
            db.add(
                Notification(
                    user_id=mgr.id,
                    title=f"Maintenance Done: {task.machine.name if task.machine else 'Machine'}",
                    message=f"Task {task.task_code} completed by {user.full_name}. Machine status: {task.machine.status if task.machine else 'N/A'}.",
                    category="maintenance",
                    link_url="maintenance",
                )
            )

        db.commit()
        return EquipmentService.get_task(db, task.id)
