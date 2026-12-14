from datetime import datetime, date
from typing import Dict, Any, List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, case
from app.models.harvest import Harvest, HarvestStatus
from app.models.booking import DeliverySlot, Booking, BookingStatus
from app.models.equipment import Machine, MaintenanceTask, MachineStatus, MaintenanceStatus
from app.models.processing import ScheduleItem, ScheduleItemStatus
from app.models.user import User, UserRole
from app.modules.processing.scheduler import SchedulingEngine
from app.schemas.report import (
    AnalyticsReportOut,
    OverviewKPIs,
    CropQuantityChartItem,
    AcceptanceChartItem,
    MachineDowntimeChartItem,
    SlotUtilizationChartItem,
    FaultCategoryChartItem,
    DashboardSummaryOut,
)
from app.services.storage_service import storage_service

FARMER_ALLOWED_EXPORTS = {"harvests", "bookings"}
MAINTENANCE_ALLOWED_EXPORTS = {"equipment", "maintenance"}
MANAGER_ALLOWED_EXPORTS = {"summary", "harvests", "bookings", "equipment", "maintenance", "schedule"}


class ReportService:
    @staticmethod
    def _harvest_kpis_and_charts(
        db: Session,
        farmer_id: Optional[int] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ):
        filters = []
        if farmer_id is not None:
            filters.append(Harvest.farmer_id == farmer_id)
        if start_date:
            filters.append(Harvest.harvest_date >= start_date)
        if end_date:
            filters.append(Harvest.harvest_date <= end_date)

        qty_expr = func.coalesce(Harvest.quantity_kg, Harvest.quantity)
        accepted_statuses = [
            HarvestStatus.ACCEPTED.value,
            HarvestStatus.SCHEDULED.value,
            HarvestStatus.DELIVERED.value,
            HarvestStatus.PROCESSED.value,
        ]
        agg = (
            db.query(
                func.count(Harvest.id),
                func.coalesce(func.sum(qty_expr), 0.0),
                func.coalesce(func.sum(case((Harvest.status.in_(accepted_statuses), 1), else_=0)), 0),
                func.coalesce(func.sum(case((Harvest.status == HarvestStatus.REJECTED.value, 1), else_=0)), 0),
                func.coalesce(func.sum(Harvest.loss_quantity), 0.0),
            )
            .filter(*filters)
            .one()
        )
        total_harvests = int(agg[0] or 0)
        total_harvest_kg = float(agg[1] or 0.0)
        accepted_harvests = int(agg[2] or 0)
        rejected_harvests = int(agg[3] or 0)
        measured_loss_kg = float(agg[4] or 0.0)

        acceptance_rate = (accepted_harvests / total_harvests * 100.0) if total_harvests > 0 else 0.0
        loss_pct = (measured_loss_kg / total_harvest_kg * 100.0) if total_harvest_kg > 0 else 0.0

        crop_rows = (
            db.query(Harvest.crop_name, func.coalesce(func.sum(qty_expr), 0.0))
            .filter(*filters)
            .group_by(Harvest.crop_name)
            .order_by(func.sum(qty_expr).desc())
            .all()
        )
        crop_distribution = [
            CropQuantityChartItem(
                crop_name=name,
                quantity_kg=round(float(qty), 1),
                percentage=round((float(qty) / total_harvest_kg * 100.0) if total_harvest_kg > 0 else 0.0, 1),
            )
            for name, qty in crop_rows
        ]

        status_rows = (
            db.query(Harvest.status, func.count(Harvest.id))
            .filter(*filters)
            .group_by(Harvest.status)
            .all()
        )
        status_distribution = [AcceptanceChartItem(status=st, count=int(cnt)) for st, cnt in status_rows]

        return (
            total_harvests,
            total_harvest_kg,
            accepted_harvests,
            rejected_harvests,
            acceptance_rate,
            measured_loss_kg,
            loss_pct,
            (total_harvests == 0),
            crop_distribution,
            status_distribution,
        )

    @staticmethod
    def _booking_and_slot_kpis(
        db: Session,
        farmer_id: Optional[int] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ):
        b_filters = []
        if farmer_id is not None:
            b_filters.append(Booking.farmer_id == farmer_id)
        if start_date:
            b_filters.append(Booking.delivery_date >= start_date)
        if end_date:
            b_filters.append(Booking.delivery_date <= end_date)

        b_agg = (
            db.query(
                func.count(Booking.id),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                Booking.booking_status.in_(
                                    [BookingStatus.CONFIRMED.value, BookingStatus.COMPLETED.value]
                                ),
                                1,
                            ),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.sum(
                        case(
                            (Booking.booking_status != BookingStatus.CANCELLED.value, Booking.quantity_booked),
                            else_=0.0,
                        )
                    ),
                    0.0,
                ),
            )
            .filter(*b_filters)
            .one()
        )
        total_bookings = int(b_agg[0] or 0)
        confirmed_bookings = int(b_agg[1] or 0)
        total_booked_kg = float(b_agg[2] or 0.0)

        slot_utilization: List[SlotUtilizationChartItem] = []
        booking_utilization = 0.0
        if farmer_id is None:
            s_filters = []
            if start_date:
                s_filters.append(DeliverySlot.slot_date >= start_date)
            if end_date:
                s_filters.append(DeliverySlot.slot_date <= end_date)

            s_agg = (
                db.query(
                    func.coalesce(func.sum(DeliverySlot.max_capacity), 0.0),
                    func.coalesce(func.sum(DeliverySlot.booked_capacity), 0.0),
                )
                .filter(*s_filters)
                .one()
            )
            total_cap = float(s_agg[0] or 0.0)
            total_booked_slot = float(s_agg[1] or 0.0)
            booking_utilization = (total_booked_slot / total_cap * 100.0) if total_cap > 0 else 0.0

            slots = (
                db.query(DeliverySlot)
                .filter(*s_filters)
                .order_by(DeliverySlot.slot_date.asc(), DeliverySlot.start_time.asc())
                .limit(14)
                .all()
            )
            slot_utilization = [
                SlotUtilizationChartItem(
                    slot_date=f"{s.slot_date.isoformat()} {s.start_time}",
                    max_capacity=s.max_capacity,
                    booked_capacity=s.booked_capacity,
                    utilization_pct=round(
                        (s.booked_capacity / s.max_capacity * 100.0) if s.max_capacity > 0 else 0.0, 1
                    ),
                )
                for s in slots
            ]
        elif total_booked_kg > 0:
            booking_utilization = 100.0

        return total_bookings, confirmed_bookings, total_booked_kg, booking_utilization, slot_utilization

    @staticmethod
    def _job_kpis(db: Session, farmer_id: Optional[int] = None):
        j_query = db.query(
            func.count(ScheduleItem.id),
            func.coalesce(func.sum(case((ScheduleItem.status == ScheduleItemStatus.COMPLETED.value, 1), else_=0)), 0),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (ScheduleItem.status == ScheduleItemStatus.DELAYED.value)
                            | (ScheduleItem.conflict_detected == True),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ),
        )
        if farmer_id is not None:
            j_query = j_query.join(Booking, ScheduleItem.booking_id == Booking.id).filter(Booking.farmer_id == farmer_id)
        j_agg = j_query.one()
        return int(j_agg[0] or 0), int(j_agg[1] or 0), int(j_agg[2] or 0)

    @staticmethod
    def _equipment_and_maintenance_kpis(
        db: Session,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ):
        m_agg = db.query(
            func.count(Machine.id),
            func.coalesce(func.sum(case((Machine.status == MachineStatus.AVAILABLE.value, 1), else_=0)), 0),
            func.coalesce(func.sum(case((Machine.status == MachineStatus.BREAKDOWN.value, 1), else_=0)), 0),
            func.coalesce(func.sum(case((Machine.status == MachineStatus.UNDER_MAINTENANCE.value, 1), else_=0)), 0),
        ).one()
        total_machines = int(m_agg[0] or 0)
        available_machines = int(m_agg[1] or 0)
        breakdown_machines = int(m_agg[2] or 0)
        maintenance_machines = int(m_agg[3] or 0)

        t_filters = []
        if start_date:
            t_filters.append(func.date(MaintenanceTask.reported_time) >= start_date)
        if end_date:
            t_filters.append(func.date(MaintenanceTask.reported_time) <= end_date)

        t_agg = (
            db.query(
                func.coalesce(func.sum(MaintenanceTask.downtime_minutes), 0),
                func.coalesce(func.sum(MaintenanceTask.cost), 0.0),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                MaintenanceTask.status.in_(
                                    [MaintenanceStatus.REPORTED.value, MaintenanceStatus.IN_PROGRESS.value]
                                ),
                                1,
                            ),
                            else_=0,
                        )
                    ),
                    0,
                ),
                func.coalesce(
                    func.avg(
                        case(
                            (
                                MaintenanceTask.status.in_(
                                    [MaintenanceStatus.COMPLETED.value, MaintenanceStatus.CLEARED.value]
                                ),
                                MaintenanceTask.downtime_minutes,
                            ),
                            else_=None,
                        )
                    ),
                    0.0,
                ),
            )
            .filter(*t_filters)
            .one()
        )
        total_downtime_hours = round(float(t_agg[0] or 0) / 60.0, 2)
        total_cost = round(float(t_agg[1] or 0.0), 2)
        open_tasks = int(t_agg[2] or 0)
        mttr_hours = round(float(t_agg[3] or 0.0) / 60.0, 2)
        fleet_uptime_pct = (
            round((available_machines / total_machines) * 100.0, 1) if total_machines > 0 else 100.0
        )

        # Downtime per machine via single LEFT OUTER JOIN
        md_rows = (
            db.query(
                Machine.name,
                Machine.machine_code,
                func.coalesce(func.sum(MaintenanceTask.downtime_minutes), 0),
                func.count(MaintenanceTask.id),
            )
            .outerjoin(MaintenanceTask, Machine.id == MaintenanceTask.machine_id)
            .group_by(Machine.id)
            .order_by(Machine.id.asc())
            .all()
        )
        machine_downtime = [
            MachineDowntimeChartItem(
                machine_name=name,
                machine_code=code,
                downtime_hours=round(float(dt_mins or 0) / 60.0, 2),
                tasks_count=int(cnt or 0),
            )
            for name, code, dt_mins, cnt in md_rows
        ]

        fc_rows = (
            db.query(
                MaintenanceTask.fault_category,
                func.count(MaintenanceTask.id),
                func.coalesce(func.sum(MaintenanceTask.downtime_minutes), 0),
            )
            .filter(*t_filters)
            .group_by(MaintenanceTask.fault_category)
            .all()
        )
        fault_category_distribution = [
            FaultCategoryChartItem(
                category=cat or "Mechanical",
                count=int(cnt or 0),
                downtime_hours=round(float(dt_mins or 0) / 60.0, 2),
            )
            for cat, cnt, dt_mins in fc_rows
        ]

        return (
            total_machines,
            available_machines,
            breakdown_machines,
            maintenance_machines,
            total_downtime_hours,
            mttr_hours,
            fleet_uptime_pct,
            total_cost,
            open_tasks,
            machine_downtime,
            fault_category_distribution,
        )

    @staticmethod
    def get_analytics(
        db: Session,
        user: User,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> AnalyticsReportOut:
        role = user.role

        if role == UserRole.FARMER.value:
            farmer_id = user.farmer_profile.id if user.farmer_profile else -1
            (
                total_h,
                total_h_kg,
                acc_h,
                rej_h,
                acc_rate,
                loss_kg,
                loss_pct,
                insuff_loss,
                crop_dist,
                status_dist,
            ) = ReportService._harvest_kpis_and_charts(db, farmer_id=farmer_id, start_date=start_date, end_date=end_date)

            total_b, conf_b, booked_kg, book_util, _ = ReportService._booking_and_slot_kpis(
                db, farmer_id=farmer_id, start_date=start_date, end_date=end_date
            )
            total_j, comp_j, del_j = ReportService._job_kpis(db, farmer_id=farmer_id)

            kpis = OverviewKPIs(
                total_harvests=total_h,
                total_harvest_kg=round(total_h_kg, 1),
                accepted_harvests=acc_h,
                rejected_harvests=rej_h,
                acceptance_rate_pct=round(acc_rate, 1),
                total_bookings=total_b,
                confirmed_bookings=conf_b,
                total_booked_kg=round(booked_kg, 1),
                booking_utilization_pct=round(book_util, 1),
                total_jobs=total_j,
                completed_jobs=comp_j,
                delayed_jobs=del_j,
                measured_loss_kg=round(loss_kg, 1),
                post_harvest_loss_pct=round(loss_pct, 1),
                insufficient_loss_data=insuff_loss,
            )
            return AnalyticsReportOut(
                role_scope="farmer",
                kpis=kpis,
                crop_distribution=crop_dist,
                status_distribution=status_dist,
            )

        if role == UserRole.MAINTENANCE.value:
            (
                tot_m,
                avail_m,
                brk_m,
                maint_m,
                dt_hrs,
                mttr_hrs,
                uptime_pct,
                tot_cost,
                open_t,
                m_dt_chart,
                fc_chart,
            ) = ReportService._equipment_and_maintenance_kpis(db, start_date=start_date, end_date=end_date)

            kpis = OverviewKPIs(
                total_machines=tot_m,
                available_machines=avail_m,
                breakdown_machines=brk_m,
                maintenance_machines=maint_m,
                total_downtime_hours=dt_hrs,
                mttr_hours=mttr_hrs,
                fleet_uptime_pct=uptime_pct,
                total_maintenance_cost=tot_cost,
                open_maintenance_tasks=open_t,
            )
            return AnalyticsReportOut(
                role_scope="maintenance",
                kpis=kpis,
                machine_downtime=m_dt_chart,
                fault_category_distribution=fc_chart,
            )

        # Factory Manager: full plant scope
        (
            total_h,
            total_h_kg,
            acc_h,
            rej_h,
            acc_rate,
            loss_kg,
            loss_pct,
            insuff_loss,
            crop_dist,
            status_dist,
        ) = ReportService._harvest_kpis_and_charts(db, start_date=start_date, end_date=end_date)
        total_b, conf_b, booked_kg, book_util, slot_util = ReportService._booking_and_slot_kpis(
            db, start_date=start_date, end_date=end_date
        )
        total_j, comp_j, del_j = ReportService._job_kpis(db)
        (
            tot_m,
            avail_m,
            brk_m,
            maint_m,
            dt_hrs,
            mttr_hrs,
            uptime_pct,
            tot_cost,
            open_t,
            m_dt_chart,
            fc_chart,
        ) = ReportService._equipment_and_maintenance_kpis(db, start_date=start_date, end_date=end_date)

        kpis = OverviewKPIs(
            total_harvests=total_h,
            total_harvest_kg=round(total_h_kg, 1),
            accepted_harvests=acc_h,
            rejected_harvests=rej_h,
            acceptance_rate_pct=round(acc_rate, 1),
            total_bookings=total_b,
            confirmed_bookings=conf_b,
            total_booked_kg=round(booked_kg, 1),
            booking_utilization_pct=round(book_util, 1),
            total_jobs=total_j,
            completed_jobs=comp_j,
            delayed_jobs=del_j,
            total_machines=tot_m,
            available_machines=avail_m,
            breakdown_machines=brk_m,
            maintenance_machines=maint_m,
            total_downtime_hours=dt_hrs,
            mttr_hours=mttr_hrs,
            fleet_uptime_pct=uptime_pct,
            total_maintenance_cost=tot_cost,
            open_maintenance_tasks=open_t,
            measured_loss_kg=round(loss_kg, 1),
            post_harvest_loss_pct=round(loss_pct, 1),
            insufficient_loss_data=insuff_loss,
        )
        return AnalyticsReportOut(
            role_scope="factory_manager",
            kpis=kpis,
            crop_distribution=crop_dist,
            status_distribution=status_dist,
            machine_downtime=m_dt_chart,
            slot_utilization=slot_util,
            fault_category_distribution=fc_chart,
        )

    @staticmethod
    def get_dashboard_summary(db: Session, user: User) -> DashboardSummaryOut:
        analytics = ReportService.get_analytics(db, user)
        role = user.role

        recent_harvests: List[Dict[str, Any]] = []
        upcoming_bookings: List[Dict[str, Any]] = []
        machines_summary: List[Dict[str, Any]] = []
        open_tasks: List[Dict[str, Any]] = []
        conflict_alerts: List[Dict[str, Any]] = []
        recommendations: List[str] = []

        if role == UserRole.FARMER.value and user.farmer_profile:
            fid = user.farmer_profile.id
            h_list = (
                db.query(Harvest)
                .filter(Harvest.farmer_id == fid)
                .order_by(Harvest.created_at.desc())
                .limit(5)
                .all()
            )
            recent_harvests = [
                {
                    "id": h.id,
                    "harvest_code": h.harvest_code,
                    "crop_name": h.crop_name,
                    "quantity": h.quantity,
                    "unit": h.unit,
                    "quality_grade": h.quality_grade,
                    "status": h.status,
                    "expected_delivery_date": str(h.expected_delivery_date),
                }
                for h in h_list
            ]
            b_list = (
                db.query(Booking)
                .options(joinedload(Booking.harvest), joinedload(Booking.slot))
                .filter(Booking.farmer_id == fid, Booking.booking_status != BookingStatus.CANCELLED.value)
                .order_by(Booking.delivery_date.asc())
                .limit(4)
                .all()
            )
            upcoming_bookings = [
                {
                    "id": b.id,
                    "booking_code": b.booking_code,
                    "crop_name": b.harvest.crop_name if b.harvest else "Produce",
                    "quantity_booked": b.quantity_booked,
                    "delivery_date": str(b.delivery_date),
                    "slot_window": f"{b.slot.start_time}-{b.slot.end_time}" if b.slot else "",
                    "booking_status": b.booking_status,
                }
                for b in b_list
            ]
            ready_to_book = sum(1 for h in h_list if h.status == HarvestStatus.ACCEPTED.value)
            if ready_to_book > 0:
                recommendations.append(
                    f"You have {ready_to_book} accepted harvest batch(es) ready to reserve a delivery slot."
                )

        elif role == UserRole.MAINTENANCE.value:
            machines = db.query(Machine).order_by(Machine.id.asc()).all()
            machines_summary = [
                {
                    "id": m.id,
                    "machine_code": m.machine_code,
                    "name": m.name,
                    "status": m.status,
                    "operating_window": f"{m.operating_window_start}-{m.operating_window_end}",
                    "next_scheduled_maintenance_date": str(m.next_scheduled_maintenance_date)
                    if m.next_scheduled_maintenance_date
                    else None,
                }
                for m in machines
            ]
            tasks = (
                db.query(MaintenanceTask)
                .options(joinedload(MaintenanceTask.machine))
                .filter(
                    MaintenanceTask.status.in_(
                        [MaintenanceStatus.REPORTED.value, MaintenanceStatus.IN_PROGRESS.value]
                    )
                )
                .order_by(MaintenanceTask.reported_time.desc())
                .limit(6)
                .all()
            )
            open_tasks = [
                {
                    "id": t.id,
                    "task_code": t.task_code,
                    "machine_name": t.machine.name if t.machine else f"Machine #{t.machine_id}",
                    "priority": t.priority,
                    "fault_category": t.fault_category,
                    "status": t.status,
                    "issue_description": t.issue_description,
                }
                for t in tasks
            ]
            if analytics.kpis.breakdown_machines > 0:
                recommendations.append(
                    f"{analytics.kpis.breakdown_machines} unit(s) currently in Breakdown status require immediate diagnostic clearance."
                )

        else:
            # Factory Manager
            h_list = db.query(Harvest).order_by(Harvest.created_at.desc()).limit(5).all()
            recent_harvests = [
                {
                    "id": h.id,
                    "harvest_code": h.harvest_code,
                    "crop_name": h.crop_name,
                    "quantity": h.quantity,
                    "unit": h.unit,
                    "quality_grade": h.quality_grade,
                    "status": h.status,
                    "expected_delivery_date": str(h.expected_delivery_date),
                }
                for h in h_list
            ]
            b_list = (
                db.query(Booking)
                .options(joinedload(Booking.harvest), joinedload(Booking.slot))
                .filter(Booking.booking_status != BookingStatus.CANCELLED.value)
                .order_by(Booking.delivery_date.asc())
                .limit(4)
                .all()
            )
            upcoming_bookings = [
                {
                    "id": b.id,
                    "booking_code": b.booking_code,
                    "crop_name": b.harvest.crop_name if b.harvest else "Produce",
                    "quantity_booked": b.quantity_booked,
                    "delivery_date": str(b.delivery_date),
                    "slot_window": f"{b.slot.start_time}-{b.slot.end_time}" if b.slot else "",
                    "booking_status": b.booking_status,
                }
                for b in b_list
            ]
            machines = db.query(Machine).order_by(Machine.id.asc()).all()
            machines_summary = [
                {
                    "id": m.id,
                    "machine_code": m.machine_code,
                    "name": m.name,
                    "status": m.status,
                    "operating_window": f"{m.operating_window_start}-{m.operating_window_end}",
                }
                for m in machines
            ]
            conflicts = (
                db.query(ScheduleItem)
                .options(joinedload(ScheduleItem.booking))
                .filter(ScheduleItem.conflict_detected == True)
                .limit(5)
                .all()
            )
            conflict_alerts = [
                {
                    "id": c.id,
                    "booking_code": c.booking.booking_code if c.booking else f"Job #{c.id}",
                    "conflict_reason": c.conflict_reason,
                }
                for c in conflicts
            ]
            active_items = (
                db.query(ScheduleItem)
                .options(joinedload(ScheduleItem.booking))
                .filter(
                    ScheduleItem.status.in_(
                        [
                            ScheduleItemStatus.SCHEDULED.value,
                            ScheduleItemStatus.IN_PROGRESS.value,
                            ScheduleItemStatus.DELAYED.value,
                        ]
                    )
                )
                .all()
            )
            insights = SchedulingEngine.compute_insights(
                machines,
                [
                    {
                        "machine_id": it.machine_id,
                        "estimated_duration_minutes": it.estimated_duration_minutes,
                        "waiting_minutes": it.waiting_minutes,
                        "predicted_spoilage_pct": it.predicted_spoilage_pct,
                        "spoilage_risk_level": it.spoilage_risk_level,
                        "quantity_booked": it.booking.quantity_booked if it.booking else 0.0,
                        "conflict_detected": it.conflict_detected,
                    }
                    for it in active_items
                ],
            )
            recommendations = insights.recommendations

        return DashboardSummaryOut(
            role=role,
            kpis=analytics.kpis,
            recent_harvests=recent_harvests,
            upcoming_bookings=upcoming_bookings,
            machines_summary=machines_summary,
            open_tasks=open_tasks,
            conflict_alerts=conflict_alerts,
            recommendations=recommendations,
        )

    @staticmethod
    def _validate_export_permission(user: User, report_type: str) -> None:
        if user.role == UserRole.FARMER.value and report_type not in FARMER_ALLOWED_EXPORTS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Farmers can only export their own harvests or bookings reports (requested '{report_type}').",
            )
        if user.role == UserRole.MAINTENANCE.value and report_type not in MAINTENANCE_ALLOWED_EXPORTS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Maintenance team can only export equipment or maintenance reports (requested '{report_type}').",
            )
        if user.role == UserRole.FACTORY_MANAGER.value and report_type not in MANAGER_ALLOWED_EXPORTS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unknown report_type '{report_type}'. Allowed: {', '.join(sorted(MANAGER_ALLOWED_EXPORTS))}",
            )

    @staticmethod
    def export_report_csv(db: Session, user: User, report_type: str) -> str:
        ReportService._validate_export_permission(user, report_type)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        farmer_id = user.farmer_profile.id if (user.role == UserRole.FARMER.value and user.farmer_profile) else None

        if report_type == "harvests":
            q = db.query(Harvest)
            if farmer_id is not None:
                q = q.filter(Harvest.farmer_id == farmer_id)
            rows = [
                {
                    "Harvest Code": h.harvest_code,
                    "Crop Name": h.crop_name,
                    "Category": h.crop_category,
                    "Quantity": f"{h.quantity} {h.unit}",
                    "Normalized (kg)": h.quantity_kg or h.quantity,
                    "Grade": h.quality_grade,
                    "Harvest Date": h.harvest_date,
                    "Delivery Date": h.expected_delivery_date,
                    "Status": h.status,
                    "Loss Quantity": h.loss_quantity,
                    "Loss Reason": h.loss_reason or "",
                }
                for h in q.order_by(Harvest.created_at.desc()).all()
            ]
            return storage_service.export_csv(rows, f"agroflow_harvests_{timestamp}.csv")

        if report_type == "bookings":
            q = db.query(Booking).options(joinedload(Booking.harvest), joinedload(Booking.slot))
            if farmer_id is not None:
                q = q.filter(Booking.farmer_id == farmer_id)
            rows = [
                {
                    "Booking Code": b.booking_code,
                    "Harvest Code": b.harvest.harvest_code if b.harvest else "",
                    "Crop Name": b.harvest.crop_name if b.harvest else "",
                    "Quantity Booked (kg)": b.quantity_booked,
                    "Delivery Date": b.delivery_date,
                    "Slot Time": f"{b.slot.start_time}-{b.slot.end_time}" if b.slot else "",
                    "Status": b.booking_status,
                }
                for b in q.order_by(Booking.delivery_date.desc()).all()
            ]
            return storage_service.export_csv(rows, f"agroflow_bookings_{timestamp}.csv")

        if report_type == "equipment":
            rows = [
                {
                    "Machine Code": m.machine_code,
                    "Name": m.name,
                    "Type": m.machine_type,
                    "Capacity (kg/hr)": m.capacity_per_hour,
                    "Operating Window": f"{m.operating_window_start}-{m.operating_window_end}",
                    "Status": m.status,
                    "Operating Hours": m.operating_hours,
                    "Location": m.location,
                    "Last Maintenance": m.last_maintenance_date,
                }
                for m in db.query(Machine).order_by(Machine.id.asc()).all()
            ]
            return storage_service.export_csv(rows, f"agroflow_equipment_{timestamp}.csv")

        if report_type == "maintenance":
            rows = [
                {
                    "Task Code": t.task_code,
                    "Machine": t.machine.name if t.machine else "",
                    "Fault Category": t.fault_category,
                    "Priority": t.priority,
                    "Type": t.maintenance_type,
                    "Status": t.status,
                    "Reported Time": t.reported_time,
                    "Downtime (Minutes)": t.downtime_minutes,
                    "Cost (INR)": t.cost,
                    "Repair Action": t.repair_action or "",
                    "Cleared For Operation": t.cleared_for_operation,
                }
                for t in db.query(MaintenanceTask).options(joinedload(MaintenanceTask.machine)).all()
            ]
            return storage_service.export_csv(rows, f"agroflow_maintenance_{timestamp}.csv")

        if report_type == "schedule":
            items = (
                db.query(ScheduleItem)
                .options(joinedload(ScheduleItem.booking).joinedload(Booking.harvest), joinedload(ScheduleItem.machine))
                .order_by(ScheduleItem.start_time.asc())
                .all()
            )
            rows = [
                {
                    "Booking Code": it.booking.booking_code if it.booking else "",
                    "Crop": it.booking.harvest.crop_name if it.booking and it.booking.harvest else "",
                    "Machine": it.machine.name if it.machine else "Unassigned",
                    "Start Time": it.start_time,
                    "End Time": it.end_time,
                    "Duration (min)": it.estimated_duration_minutes,
                    "Wait (min)": it.waiting_minutes,
                    "Spoilage Risk": f"{it.spoilage_risk_level} ({it.predicted_spoilage_pct}%)",
                    "Status": it.status,
                    "Conflict": it.conflict_detected,
                }
                for it in items
            ]
            return storage_service.export_csv(rows, f"agroflow_schedule_{timestamp}.csv")

        analytics = ReportService.get_analytics(db, user)
        rows = [analytics.kpis.model_dump()]
        return storage_service.export_csv(rows, f"agroflow_summary_{timestamp}.csv")

    @staticmethod
    def export_report_pdf(db: Session, user: User, report_type: str) -> str:
        ReportService._validate_export_permission(user, report_type)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        analytics = ReportService.get_analytics(db, user)
        farmer_id = user.farmer_profile.id if (user.role == UserRole.FARMER.value and user.farmer_profile) else None

        if user.role == UserRole.FARMER.value:
            metrics = {
                "Farmer": user.full_name,
                "Total Harvests Submitted": str(analytics.kpis.total_harvests),
                "Total Volume": f"{analytics.kpis.total_harvest_kg:,.1f} kg ({analytics.kpis.total_harvest_kg / 100.0:,.1f} qtl)",
                "Acceptance Rate": f"{analytics.kpis.acceptance_rate_pct:.1f}%",
                "Active/Completed Bookings": str(analytics.kpis.confirmed_bookings),
                "Recorded Post-Harvest Loss": f"{analytics.kpis.measured_loss_kg:,.1f} kg ({analytics.kpis.post_harvest_loss_pct:.1f}%)",
            }
        elif user.role == UserRole.MAINTENANCE.value:
            metrics = {
                "Total Machinery": str(analytics.kpis.total_machines),
                "Available Units": f"{analytics.kpis.available_machines} / {analytics.kpis.total_machines}",
                "Fleet Uptime": f"{analytics.kpis.fleet_uptime_pct:.1f}%",
                "Breakdown Units": str(analytics.kpis.breakdown_machines),
                "Total Recorded Downtime": f"{analytics.kpis.total_downtime_hours:.1f} Hours",
                "MTTR": f"{analytics.kpis.mttr_hours:.1f} Hours",
                "Total Repair Cost": f"INR {analytics.kpis.total_maintenance_cost:,.2f}",
            }
        else:
            metrics = {
                "Total Harvest": f"{analytics.kpis.total_harvest_kg:,.1f} kg ({analytics.kpis.total_harvest_kg / 100.0:,.1f} qtl)",
                "Harvest Acceptance Rate": f"{analytics.kpis.acceptance_rate_pct:.1f}%",
                "Total Delivery Bookings": f"{analytics.kpis.total_bookings}",
                "Slot Capacity Utilization": f"{analytics.kpis.booking_utilization_pct:.1f}%",
                "Active Processing Jobs": f"{analytics.kpis.total_jobs}",
                "Completed Processing Jobs": f"{analytics.kpis.completed_jobs}",
                "Available Machinery": f"{analytics.kpis.available_machines} / {analytics.kpis.total_machines}",
                "Total Equipment Downtime": f"{analytics.kpis.total_downtime_hours:.1f} Hours",
                "Measured Post-Harvest Loss": f"{analytics.kpis.measured_loss_kg:,.1f} kg ({analytics.kpis.post_harvest_loss_pct:.1f}%)",
            }

        if report_type == "harvests":
            title = "Harvest Intake & Quality Grading Report"
            q = db.query(Harvest)
            if farmer_id is not None:
                q = q.filter(Harvest.farmer_id == farmer_id)
            rows = [
                {
                    "code": h.harvest_code,
                    "crop": h.crop_name,
                    "qty_kg": h.quantity_kg or h.quantity,
                    "grade": h.quality_grade,
                    "date": h.harvest_date,
                    "status": h.status,
                }
                for h in q.limit(80).all()
            ]
        elif report_type == "bookings":
            title = "Delivery Slot Bookings Report"
            q = db.query(Booking).options(joinedload(Booking.harvest))
            if farmer_id is not None:
                q = q.filter(Booking.farmer_id == farmer_id)
            rows = [
                {
                    "code": b.booking_code,
                    "crop": b.harvest.crop_name if b.harvest else "",
                    "qty_kg": b.quantity_booked,
                    "date": b.delivery_date,
                    "status": b.booking_status,
                }
                for b in q.limit(80).all()
            ]
        elif report_type == "equipment":
            title = "Equipment Availability & Operating Windows"
            rows = [
                {
                    "code": m.machine_code,
                    "name": m.name,
                    "cap_kg_h": m.capacity_per_hour,
                    "window": f"{m.operating_window_start}-{m.operating_window_end}",
                    "status": m.status,
                    "hours": m.operating_hours,
                }
                for m in db.query(Machine).all()
            ]
        elif report_type == "maintenance":
            title = "Maintenance Reliability & Downtime Report"
            rows = [
                {
                    "task": t.task_code,
                    "machine": t.machine.machine_code if t.machine else "",
                    "category": t.fault_category,
                    "priority": t.priority,
                    "downtime_m": t.downtime_minutes,
                    "status": t.status,
                }
                for t in db.query(MaintenanceTask).options(joinedload(MaintenanceTask.machine)).limit(80).all()
            ]
        else:
            title = "Comprehensive Supply Chain Operational Report"
            rows = [
                {"crop": c.crop_name, "total_kg": c.quantity_kg, "share": f"{c.percentage}%"}
                for c in analytics.crop_distribution
            ]

        return storage_service.export_pdf(
            title=title,
            subtitle="AgroFlow Supply Chain Optimization & Machinery Uptime Tracking",
            summary_metrics=metrics,
            rows=rows,
            filename=f"agroflow_{report_type}_{timestamp}.pdf",
        )
