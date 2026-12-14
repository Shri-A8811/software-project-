from datetime import datetime, timedelta, date
from typing import List, Dict, Tuple, Optional, Set
from sqlalchemy.orm import Session
from app.models.booking import Booking
from app.models.crop import CropCategory
from app.models.harvest import Harvest
from app.models.equipment import Machine, MachineStatus
from app.models.processing import ScheduleItem, ScheduleItemStatus
from app.schemas.processing import MachineUtilizationInsight, ScheduleInsightsOut


def _parse_hhmm(value: Optional[str], default_h: int, default_m: int) -> Tuple[int, int]:
    if not value or ":" not in value:
        return default_h, default_m
    try:
        parts = value.strip().split(":")
        h, m = int(parts[0]), int(parts[1])
        if 0 <= h <= 23 and 0 <= m <= 59:
            return h, m
    except (ValueError, IndexError):
        pass
    return default_h, default_m


class SchedulingEngine:
    """
    Deterministic Agro-Processing Scheduling Engine V2

    Features:
    - Zero N+1 bulk preloading of machines, active schedule intervals, and crop categories
    - Honors actual DeliverySlot arrival windows instead of hardcoded 09:00 AM
    - Enforces each Machine's configured operating window (operating_window_start..operating_window_end)
    - Models CropCategory shelf-life, harvest age, and storage multiplier to predict spoilage risk
    - Detects capacity bottlenecks and emits actionable recommendations
    """

    @staticmethod
    def _resolve_crop_meta(
        harvest: Harvest,
        cat_by_id: Dict[int, CropCategory],
        cat_by_name: Dict[str, CropCategory],
    ) -> Tuple[int, float, str]:
        cat = None
        if harvest.crop_category_id and harvest.crop_category_id in cat_by_id:
            cat = cat_by_id[harvest.crop_category_id]
        elif harvest.crop_category:
            cat = cat_by_name.get(harvest.crop_category.strip().lower())

        if cat:
            return cat.default_shelf_life_days, cat.standard_loss_rate_pct, cat.perishability_tier

        # Heuristic fallback when category isn't in master table
        crop_text = f"{harvest.crop_category or ''} {harvest.crop_name or ''}".lower()
        if any(w in crop_text for w in ["fruit", "berry", "tomato", "vegetable", "milk", "dairy", "leaf"]):
            return 5, 8.5, "Critical"
        if any(w in crop_text for w in ["tuber", "potato", "onion", "root", "carrot"]):
            return 30, 4.0, "Medium"
        return 120, 3.0, "Low"

    @staticmethod
    def _storage_multiplier(storage_conditions: Optional[str]) -> float:
        text = (storage_conditions or "").lower()
        if any(w in text for w in ["cold", "refrigerated", "chilled", "2-4", "3°c", "4°c"]):
            return 1.35
        if any(w in text for w in ["cool", "ventilated", "8-12", "10°c"]):
            return 1.10
        if any(w in text for w in ["open", "shed", "unprotected"]):
            return 0.65
        return 1.0

    @classmethod
    def calculate_priority_score(
        cls,
        booking: Booking,
        cat_by_id: Optional[Dict[int, CropCategory]] = None,
        cat_by_name: Optional[Dict[str, CropCategory]] = None,
        prioritize_perishability: bool = True,
    ) -> float:
        score = 100.0
        harvest = booking.harvest
        if not harvest:
            return score

        # 1. Proximity to delivery date
        today = date.today()
        days_until_delivery = (booking.delivery_date - today).days
        if days_until_delivery <= 0:
            score += 50.0
        elif days_until_delivery == 1:
            score += 35.0
        elif days_until_delivery <= 3:
            score += 20.0
        else:
            score += max(0.0, 10.0 - days_until_delivery)

        # 2. Perishability & harvest age from CropCategory master data
        if prioritize_perishability:
            shelf_life_days, _, tier = cls._resolve_crop_meta(
                harvest, cat_by_id or {}, cat_by_name or {}
            )
            tier_bonus = {"Critical": 45.0, "High": 35.0, "Medium": 22.0, "Low": 10.0}.get(tier, 15.0)
            score += tier_bonus

            if harvest.harvest_date:
                age_days = max(0, (booking.delivery_date - harvest.harvest_date).days)
                age_ratio = min(1.0, age_days / max(1, shelf_life_days))
                score += round(age_ratio * 20.0, 1)

        # 3. Quality grade bonus
        if harvest.quality_grade == "Grade A":
            score += 15.0
        elif harvest.quality_grade == "Grade B":
            score += 10.0

        return round(score, 2)

    @staticmethod
    def is_crop_compatible(machine: Machine, harvest: Harvest) -> bool:
        if not machine.supported_crops or machine.supported_crops.strip().lower() == "all":
            return True
        supported = [c.strip().lower() for c in machine.supported_crops.split(",") if c.strip()]
        crop_name = (harvest.crop_name or "").lower()
        crop_cat = (harvest.crop_category or "").lower()
        return any(s in crop_name or s in crop_cat or crop_name in s for s in supported)

    @staticmethod
    def _clamp_to_operating_window(
        start_dt: datetime,
        duration_minutes: int,
        win_start_hm: Tuple[int, int],
        win_end_hm: Tuple[int, int],
    ) -> datetime:
        sh, sm = win_start_hm
        eh, em = win_end_hm
        shift_minutes = (eh * 60 + em) - (sh * 60 + sm)

        candidate = start_dt
        for _ in range(30):
            day_start = candidate.replace(hour=sh, minute=sm, second=0, microsecond=0)
            day_end = candidate.replace(hour=eh, minute=em, second=0, microsecond=0)

            if candidate < day_start:
                candidate = day_start

            # If job fits in shift but spills past today's closing hour, roll to next morning's shift start
            if duration_minutes <= shift_minutes and (candidate + timedelta(minutes=duration_minutes)) > day_end:
                next_day = candidate.date() + timedelta(days=1)
                candidate = datetime.combine(next_day, datetime.min.time()).replace(hour=sh, minute=sm)
                continue

            # If job exceeds a single shift's length, at least start no later than day_end - 30m
            if candidate >= day_end:
                next_day = candidate.date() + timedelta(days=1)
                candidate = datetime.combine(next_day, datetime.min.time()).replace(hour=sh, minute=sm)
                continue

            return candidate
        return candidate

    @classmethod
    def find_earliest_slot_for_machine(
        cls,
        machine: Machine,
        earliest_start: datetime,
        duration_minutes: int,
        machine_intervals: List[Tuple[datetime, datetime]],
    ) -> Tuple[datetime, datetime]:
        """Finds earliest non-overlapping interval inside the machine's configured operating window."""
        win_start_hm = _parse_hhmm(getattr(machine, "operating_window_start", "08:00"), 8, 0)
        win_end_hm = _parse_hhmm(getattr(machine, "operating_window_end", "18:00"), 18, 0)

        target_start = cls._clamp_to_operating_window(earliest_start, duration_minutes, win_start_hm, win_end_hm)
        target_end = target_start + timedelta(minutes=duration_minutes)

        sorted_intervals = sorted((iv for iv in machine_intervals if iv[1] > earliest_start), key=lambda iv: iv[0])

        changed = True
        guard = 0
        while changed and guard < 100:
            changed = False
            guard += 1
            for item_start, item_end in sorted_intervals:
                if target_start < item_end and target_end > item_start:
                    pushed = item_end + timedelta(minutes=15)
                    target_start = cls._clamp_to_operating_window(pushed, duration_minutes, win_start_hm, win_end_hm)
                    target_end = target_start + timedelta(minutes=duration_minutes)
                    changed = True
                    break

        return target_start, target_end

    @classmethod
    def _estimate_spoilage(
        cls,
        booking: Booking,
        harvest: Harvest,
        arrival_dt: datetime,
        start_dt: datetime,
        end_dt: datetime,
        cat_by_id: Dict[int, CropCategory],
        cat_by_name: Dict[str, CropCategory],
    ) -> Tuple[int, float, str]:
        waiting_minutes = max(0, int((start_dt - arrival_dt).total_seconds() / 60))
        shelf_life_days, std_loss_pct, _ = cls._resolve_crop_meta(harvest, cat_by_id, cat_by_name)
        storage_mult = cls._storage_multiplier(harvest.storage_conditions)
        harvest_age_days = max(0, (booking.delivery_date - harvest.harvest_date).days) if harvest.harvest_date else 0

        effective_life_hours = max(8.0, shelf_life_days * 24.0 * storage_mult - harvest_age_days * 24.0)
        exposure_hours = max(0.5, (end_dt - arrival_dt).total_seconds() / 3600.0)
        predicted_pct = round(
            min(45.0, (std_loss_pct * 0.25) + (exposure_hours / effective_life_hours) * std_loss_pct * 2.2),
            2,
        )
        if predicted_pct >= 12.0:
            risk = "Critical"
        elif predicted_pct >= 6.0:
            risk = "High"
        elif predicted_pct >= 2.5:
            risk = "Moderate"
        else:
            risk = "Low"
        return waiting_minutes, predicted_pct, risk

    @classmethod
    def schedule_bookings(
        cls,
        db: Session,
        bookings: List[Booking],
        base_schedule_datetime: datetime,
        prioritize_perishability: bool = True,
        exclude_item_ids: Optional[Set[int]] = None,
    ) -> List[Dict]:
        """
        Runs deterministic scheduling V2 for confirmed bookings using bulk preloaded data.
        """
        # Bulk preload 1: all machines
        all_machines = db.query(Machine).order_by(Machine.id.asc()).all()
        operational_machines = [
            m for m in all_machines if m.status in (MachineStatus.AVAILABLE.value, MachineStatus.IN_USE.value)
        ]
        offline_machines = [
            m for m in all_machines if m.status in (MachineStatus.UNDER_MAINTENANCE.value, MachineStatus.BREAKDOWN.value)
        ]

        # Bulk preload 2: existing active schedule intervals per machine
        active_query = db.query(ScheduleItem).filter(
            ScheduleItem.machine_id.isnot(None),
            ScheduleItem.status.in_([ScheduleItemStatus.SCHEDULED.value, ScheduleItemStatus.IN_PROGRESS.value]),
        )
        if exclude_item_ids:
            active_query = active_query.filter(~ScheduleItem.id.in_(list(exclude_item_ids)))

        intervals_by_machine: Dict[int, List[Tuple[datetime, datetime]]] = {}
        for item in active_query.all():
            intervals_by_machine.setdefault(item.machine_id, []).append((item.start_time, item.end_time))

        # Bulk preload 3: CropCategory master lookup
        categories = db.query(CropCategory).all()
        cat_by_id = {c.id: c for c in categories}
        cat_by_name = {c.name.strip().lower(): c for c in categories}

        # Rank bookings
        scored_bookings = [
            (
                cls.calculate_priority_score(
                    b,
                    cat_by_id=cat_by_id,
                    cat_by_name=cat_by_name,
                    prioritize_perishability=prioritize_perishability,
                ),
                b,
            )
            for b in bookings
        ]
        scored_bookings.sort(key=lambda x: x[0], reverse=True)

        results: List[Dict] = []

        for priority, booking in scored_bookings:
            harvest = booking.harvest
            if not harvest:
                continue

            # Parse actual DeliverySlot arrival time (fallback 08:00)
            slot_hm = _parse_hhmm(booking.slot.start_time if booking.slot else None, 8, 0)
            arrival_dt = datetime.combine(booking.delivery_date, datetime.min.time()).replace(
                hour=slot_hm[0], minute=slot_hm[1]
            )
            earliest_possible = max(base_schedule_datetime, arrival_dt)

            compatible_machines = [
                m for m in operational_machines if cls.is_crop_compatible(m, harvest)
            ]

            if not compatible_machines:
                reason = f"No operational machinery compatible with '{harvest.crop_name}' ({harvest.crop_category})."
                if offline_machines:
                    names = ", ".join(m.name for m in offline_machines)
                    reason += f" Candidate units offline: {names}."

                waiting_mins, pred_loss, risk = cls._estimate_spoilage(
                    booking,
                    harvest,
                    arrival_dt,
                    earliest_possible,
                    earliest_possible + timedelta(hours=2),
                    cat_by_id,
                    cat_by_name,
                )
                results.append(
                    {
                        "booking": booking,
                        "machine": None,
                        "priority_score": priority,
                        "start_time": earliest_possible,
                        "end_time": earliest_possible + timedelta(hours=2),
                        "estimated_duration_minutes": 120,
                        "waiting_minutes": waiting_mins,
                        "predicted_spoilage_pct": pred_loss,
                        "spoilage_risk_level": "Critical",
                        "conflict_detected": True,
                        "conflict_reason": reason,
                    }
                )
                continue

            best_machine: Optional[Machine] = None
            best_start: Optional[datetime] = None
            best_end: Optional[datetime] = None
            min_duration = 0

            for machine in compatible_machines:
                duration_hours = max(0.5, booking.quantity_booked / max(1.0, machine.capacity_per_hour))
                dur_minutes = int(round(duration_hours * 60))
                m_start, m_end = cls.find_earliest_slot_for_machine(
                    machine=machine,
                    earliest_start=earliest_possible,
                    duration_minutes=dur_minutes,
                    machine_intervals=intervals_by_machine.get(machine.id, []),
                )
                if best_end is None or m_end < best_end:
                    best_machine = machine
                    best_start = m_start
                    best_end = m_end
                    min_duration = dur_minutes

            if best_machine is not None and best_start is not None and best_end is not None:
                intervals_by_machine.setdefault(best_machine.id, []).append((best_start, best_end))

            waiting_mins, pred_loss, risk = cls._estimate_spoilage(
                booking, harvest, arrival_dt, best_start, best_end, cat_by_id, cat_by_name
            )

            conflict_detected = False
            conflict_reason = None
            if risk == "Critical":
                conflict_detected = True
                conflict_reason = (
                    f"Critical spoilage alert ({pred_loss:.1f}% predicted loss) due to {waiting_mins} min wait "
                    f"before processing on {best_machine.name if best_machine else 'assigned line'}. Consider earlier slot or extra line."
                )

            results.append(
                {
                    "booking": booking,
                    "machine": best_machine,
                    "priority_score": priority,
                    "start_time": best_start,
                    "end_time": best_end,
                    "estimated_duration_minutes": min_duration,
                    "waiting_minutes": waiting_mins,
                    "predicted_spoilage_pct": pred_loss,
                    "spoilage_risk_level": risk,
                    "conflict_detected": conflict_detected,
                    "conflict_reason": conflict_reason,
                }
            )

        return results

    @staticmethod
    def compute_insights(
        machines: List[Machine],
        items_or_plans: List[Dict],
    ) -> ScheduleInsightsOut:
        """Computes bottleneck machines, utilization percentages, and actionable operational recommendations."""
        total_active = len(items_or_plans)
        conflict_jobs = sum(1 for p in items_or_plans if p.get("conflict_detected"))
        high_risk_jobs = sum(1 for p in items_or_plans if p.get("spoilage_risk_level") in ("High", "Critical"))
        avg_wait = round(
            sum(p.get("waiting_minutes", 0) for p in items_or_plans) / total_active, 1
        ) if total_active else 0.0

        total_pred_spoilage_kg = round(
            sum(
                (p.get("quantity_booked", 0.0) * p.get("predicted_spoilage_pct", 0.0) / 100.0)
                for p in items_or_plans
            ),
            1,
        )

        util_list: List[MachineUtilizationInsight] = []
        bottleneck_names: List[str] = []

        for m in machines:
            sh, sm = _parse_hhmm(getattr(m, "operating_window_start", "08:00"), 8, 0)
            eh, em = _parse_hhmm(getattr(m, "operating_window_end", "18:00"), 18, 0)
            daily_cap_mins = max(60, (eh * 60 + em) - (sh * 60 + sm))

            m_plans = [p for p in items_or_plans if p.get("machine_id") == m.id]
            sched_mins = sum(p.get("estimated_duration_minutes", 0) for p in m_plans)
            util_pct = round(min(100.0, (sched_mins / daily_cap_mins) * 100.0), 1)
            is_bn = util_pct >= 80.0 or (m.status in ("Breakdown", "Under Maintenance") and len(m_plans) > 0)
            if is_bn:
                bottleneck_names.append(f"{m.name} ({m.machine_code})")

            util_list.append(
                MachineUtilizationInsight(
                    machine_id=m.id,
                    machine_code=m.machine_code,
                    machine_name=m.name,
                    status=m.status,
                    operating_window=f"{m.operating_window_start}-{m.operating_window_end}",
                    capacity_per_hour=m.capacity_per_hour,
                    scheduled_jobs_count=len(m_plans),
                    scheduled_minutes=sched_mins,
                    daily_capacity_minutes=daily_cap_mins,
                    utilization_pct=util_pct,
                    is_bottleneck=is_bn,
                )
            )

        recommendations: List[str] = []
        if conflict_jobs > 0:
            recommendations.append(
                f"{conflict_jobs} job(s) currently have scheduling conflicts or breakdown delays. Run 'Auto-Rebalance Conflicts' to reroute to operational lines."
            )
        if high_risk_jobs > 0:
            recommendations.append(
                f"{high_risk_jobs} perishable job(s) face High/Critical spoilage risk (~{total_pred_spoilage_kg} kg est. loss). Prioritize cold-chain storage or split loads."
            )
        offline_cnt = sum(1 for m in machines if m.status in ("Breakdown", "Under Maintenance"))
        if offline_cnt > 0:
            recommendations.append(
                f"{offline_cnt} machine(s) are currently offline for maintenance/breakdown, reducing plant throughput."
            )
        if bottleneck_names:
            recommendations.append(
                f"High load bottleneck detected on: {', '.join(bottleneck_names)}. Consider extending operating windows or adding parallel capacity."
            )
        if not recommendations:
            recommendations.append("All active schedules are balanced within machine operating windows with low spoilage risk.")

        return ScheduleInsightsOut(
            total_active_jobs=total_active,
            conflict_jobs=conflict_jobs,
            avg_waiting_minutes=avg_wait,
            total_predicted_spoilage_kg=total_pred_spoilage_kg,
            high_risk_jobs=high_risk_jobs,
            bottleneck_machines=bottleneck_names,
            machine_utilization=util_list,
            recommendations=recommendations,
        )
