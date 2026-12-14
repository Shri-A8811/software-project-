import argparse
import os
import sys
from datetime import datetime, date, timedelta, timezone

# Add backend directory to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.database import SessionLocal, Base, engine, ensure_schema_columns
from app.core.security import get_password_hash
from app.core.utils import normalize_quantity_to_kg
from app.models.user import User, Farmer, FactoryManager, MaintenanceTeamMember, UserRole
from app.models.crop import CropCategory
from app.models.harvest import Harvest, HarvestStatus
from app.models.booking import DeliverySlot, Booking, SlotStatus, BookingStatus
from app.models.equipment import Machine, MaintenanceTask, MachineStatus, MaintenancePriority, MaintenanceStatus
from app.models.processing import ProcessingSchedule, ScheduleItem, ScheduleStatus, ScheduleItemStatus
from app.models.notification import Notification
from app.models.audit import AuditLog


def seed_database(reset: bool = False):
    if reset:
        print("Resetting database: dropping and recreating all tables...")
        Base.metadata.drop_all(bind=engine)

    print("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns(engine)
    db = SessionLocal()

    try:
        # Check if already seeded
        if not reset and db.query(User).filter(User.email == "manager@agroflow.io").first():
            print("Database already contains seed data. Use --reset to rebuild cleanly.")
            return

        print("Seeding Users and Profiles...")
        # 1. Factory Manager
        manager_user = User(
            email="manager@agroflow.io",
            hashed_password=get_password_hash("Password123!"),
            full_name="Ananya Deshmukh",
            role=UserRole.FACTORY_MANAGER.value,
            phone="+91 98201 45678",
            is_active=True,
        )
        db.add(manager_user)
        db.flush()

        manager_profile = FactoryManager(
            user_id=manager_user.id,
            employee_id="MGR-001",
            department="Operations & Processing Scheduling",
            shift="Day",
        )
        db.add(manager_profile)

        # 2. Farmer 1
        farmer_user = User(
            email="farmer@agroflow.io",
            hashed_password=get_password_hash("Password123!"),
            full_name="Rajesh Patil",
            role=UserRole.FARMER.value,
            phone="+91 98765 43210",
            is_active=True,
        )
        db.add(farmer_user)
        db.flush()

        farmer_profile = Farmer(
            user_id=farmer_user.id,
            farm_name="Sahyadri Agro Farms",
            location="Baramati, Pune District, Maharashtra",
            farm_size_acres=12.5,
            primary_crops="Sharbati Wheat, Maize, Alphonso Mangoes, Nashik Tomatoes, Soybeans",
        )
        db.add(farmer_profile)

        # 3. Second Farmer (multi-tenant isolation verification)
        farmer_user_2 = User(
            email="clara.farmer@agroflow.io",
            hashed_password=get_password_hash("Password123!"),
            full_name="Meera Kulkarni",
            role=UserRole.FARMER.value,
            phone="+91 97654 11220",
            is_active=True,
        )
        db.add(farmer_user_2)
        db.flush()

        farmer_profile_2 = Farmer(
            user_id=farmer_user_2.id,
            farm_name="Deccan Organic Orchards",
            location="Nashik District, Maharashtra",
            farm_size_acres=8.5,
            primary_crops="Pomegranates, Grapes, Onions, Potatoes",
        )
        db.add(farmer_profile_2)

        # 4. Maintenance Team
        tech_user = User(
            email="maintenance@agroflow.io",
            hashed_password=get_password_hash("Password123!"),
            full_name="Vikram Singh",
            role=UserRole.MAINTENANCE.value,
            phone="+91 98112 34567",
            is_active=True,
        )
        db.add(tech_user)
        db.flush()

        tech_profile = MaintenanceTeamMember(
            user_id=tech_user.id,
            employee_id="TECH-008",
            specialization="Electro-Mechanical & Industrial Hydraulic Systems",
            availability_status="Available",
        )
        db.add(tech_profile)

        print("Seeding Crop Categories...")
        categories = [
            CropCategory(
                name="Grains & Cereals",
                description="Wheat, Maize, Barley, Rice",
                default_shelf_life_days=180,
                standard_loss_rate_pct=2.5,
                perishability_tier="Low",
                ideal_storage_temp="Dry Ambient (15-20°C)",
            ),
            CropCategory(
                name="Fruits & Berries",
                description="Apples, Strawberries, Peaches, Tomatoes",
                default_shelf_life_days=5,
                standard_loss_rate_pct=8.5,
                perishability_tier="Critical",
                ideal_storage_temp="Cold Storage (2-4°C)",
            ),
            CropCategory(
                name="Tubers & Roots",
                description="Potatoes, Yams, Cassava, Carrots",
                default_shelf_life_days=30,
                standard_loss_rate_pct=4.0,
                perishability_tier="Medium",
                ideal_storage_temp="Cool Dark (8-12°C)",
            ),
            CropCategory(
                name="Oilseeds & Pulses",
                description="Soybeans, Canola, Sunflower, Lentils",
                default_shelf_life_days=120,
                standard_loss_rate_pct=3.0,
                perishability_tier="Low",
                ideal_storage_temp="Ventilated Dry",
            ),
            CropCategory(
                name="Vegetables",
                description="Leafy Greens, Peppers, Broccoli, Squash",
                default_shelf_life_days=4,
                standard_loss_rate_pct=9.5,
                perishability_tier="High",
                ideal_storage_temp="Refrigerated (4-7°C)",
            ),
        ]
        db.add_all(categories)
        db.flush()

        print("Seeding Machinery Inventory...")
        today = date.today()
        machines = [
            Machine(
                machine_code="MCH-MILL-01",
                name="Industrial Grain Roller Mill Alpha",
                machine_type="Grain Milling Unit",
                capacity_per_hour=500.0,
                supported_crops="Maize, Wheat, Grains & Cereals, Soybeans",
                operating_window_start="07:00",
                operating_window_end="19:00",
                status=MachineStatus.AVAILABLE.value,
                last_maintenance_date=today - timedelta(days=15),
                next_scheduled_maintenance_date=today + timedelta(days=45),
                operating_hours=420.5,
                location="Factory Floor Bay A-1",
                notes="Primary heavy-duty flour and grit roller mill.",
            ),
            Machine(
                machine_code="MCH-EXTR-02",
                name="Hydraulic Cold Press Extractor",
                machine_type="Oil Extraction Unit",
                capacity_per_hour=300.0,
                supported_crops="Oilseeds & Pulses, Soybeans, Sunflower",
                operating_window_start="08:00",
                operating_window_end="18:00",
                status=MachineStatus.AVAILABLE.value,
                last_maintenance_date=today - timedelta(days=30),
                next_scheduled_maintenance_date=today + timedelta(days=60),
                operating_hours=315.0,
                location="Factory Floor Bay A-2",
                notes="Precision cold-press screw expeller for edible oils.",
            ),
            Machine(
                machine_code="MCH-SORT-03",
                name="Optical Color Sorter & Grader",
                machine_type="Fruit & Vegetable Grading Line",
                capacity_per_hour=800.0,
                supported_crops="Fruits & Berries, Tubers & Roots, Vegetables, Apples, Tomatoes, Peaches, Potatoes",
                operating_window_start="06:00",
                operating_window_end="20:00",
                status=MachineStatus.AVAILABLE.value,
                last_maintenance_date=today - timedelta(days=10),
                next_scheduled_maintenance_date=today + timedelta(days=20),
                operating_hours=180.0,
                location="Factory Floor Bay B-1",
                notes="Multi-spectral high-speed camera sorting & wash line.",
            ),
            Machine(
                machine_code="MCH-DRY-04",
                name="Continuous Flow Thermal Grain Dryer",
                machine_type="Thermal Grain Dryer",
                capacity_per_hour=600.0,
                supported_crops="Maize, Wheat, Grains & Cereals",
                operating_window_start="08:00",
                operating_window_end="18:00",
                status=MachineStatus.UNDER_MAINTENANCE.value,
                last_maintenance_date=today - timedelta(days=2),
                next_scheduled_maintenance_date=today + timedelta(days=1),
                operating_hours=650.0,
                location="Factory Floor Bay C-1",
                notes="Heating coil inspection and thermostat recalibration underway.",
            ),
            Machine(
                machine_code="MCH-PST-05",
                name="Aseptic Pasteurization & Packaging Line",
                machine_type="Thermal Processing & Bottling",
                capacity_per_hour=450.0,
                supported_crops="Fruits & Berries, Tomatoes, Apples, Tubers & Roots",
                operating_window_start="08:00",
                operating_window_end="18:00",
                status=MachineStatus.BREAKDOWN.value,
                last_maintenance_date=today - timedelta(days=45),
                next_scheduled_maintenance_date=today - timedelta(days=5),
                operating_hours=510.0,
                location="Factory Floor Bay B-2",
                notes="High-pressure homogenizer seal failure causing leakage.",
            ),
        ]
        db.add_all(machines)
        db.flush()

        print("Seeding Maintenance Tasks & Downtime History...")
        now = datetime.now(timezone.utc)
        m_tasks = [
            MaintenanceTask(
                task_code="MNT-2026-0001",
                machine_id=machines[3].id,  # MCH-DRY-04
                assigned_technician_id=tech_profile.id,
                reported_by_user_id=manager_user.id,
                issue_description="Heater sensor thermistor calibration drifting off target by +8°C.",
                fault_category="Electrical & Sensors",
                priority=MaintenancePriority.MEDIUM.value,
                maintenance_type="Routine Scheduled",
                status=MaintenanceStatus.IN_PROGRESS.value,
                resource_requirements="PID Thermistor Probe PT100, Fluke Multimeter",
                estimated_repair_minutes=240,
                reported_time=now - timedelta(hours=6),
                start_time=now - timedelta(hours=3),
                downtime_minutes=180,
                repair_action="Replacing PID thermistor probe and recalibrating burner valve.",
                cleared_for_operation=False,
            ),
            MaintenanceTask(
                task_code="MNT-2026-0002",
                machine_id=machines[4].id,  # MCH-PST-05
                assigned_technician_id=tech_profile.id,
                reported_by_user_id=tech_user.id,
                issue_description="Homogenizer seal rupture under 150 bar load. Aseptic barrier compromised.",
                fault_category="Hydraulic & Seals",
                priority=MaintenancePriority.CRITICAL.value,
                maintenance_type="Corrective Breakdown",
                status=MaintenanceStatus.REPORTED.value,
                resource_requirements="Food-grade Viton Gasket Assembly Kit, Torque Wrench",
                estimated_repair_minutes=180,
                reported_time=now - timedelta(hours=14),
                downtime_minutes=840,
                repair_action="Awaiting replacement food-grade viton gasket assembly kit.",
                cleared_for_operation=False,
            ),
            MaintenanceTask(
                task_code="MNT-2026-0003",
                machine_id=machines[0].id,  # MCH-MILL-01 (completed)
                assigned_technician_id=tech_profile.id,
                reported_by_user_id=tech_user.id,
                issue_description="Drive belt tension slack detected during pre-shift inspection.",
                fault_category="Mechanical",
                priority=MaintenancePriority.LOW.value,
                maintenance_type="Preventive",
                status=MaintenanceStatus.CLEARED.value,
                resource_requirements="Belt Tension Gauge, Grease Gun",
                estimated_repair_minutes=90,
                reported_time=now - timedelta(days=15, hours=4),
                start_time=now - timedelta(days=15, hours=3),
                completion_time=now - timedelta(days=15, hours=1),
                downtime_minutes=120,
                repair_action="Tensioned dual V-belts and greased roller bearings.",
                parts_used="Optibelt Super TX M-14",
                cost=12500.0,
                cleared_for_operation=True,
            ),
        ]
        db.add_all(m_tasks)
        db.flush()

        print("Seeding Delivery Slots...")
        slots = []
        for d in range(0, 7):
            slot_d = today + timedelta(days=d)
            slots.append(
                DeliverySlot(
                    slot_date=slot_d,
                    start_time="08:00",
                    end_time="11:30",
                    max_capacity=6000.0,
                    booked_capacity=0.0,
                    status=SlotStatus.AVAILABLE.value,
                    notes="Morning intake slot with express weighbridge inspection.",
                )
            )
            slots.append(
                DeliverySlot(
                    slot_date=slot_d,
                    start_time="12:30",
                    end_time="16:00",
                    max_capacity=6000.0,
                    booked_capacity=0.0,
                    status=SlotStatus.AVAILABLE.value,
                    notes="Afternoon intake slot with refrigerated bay access.",
                )
            )
        db.add_all(slots)
        db.flush()

        print("Seeding Harvest Batches...")
        harvests = [
            Harvest(
                harvest_code="HRV-2026-0001",
                farmer_id=farmer_profile.id,
                crop_name="Golden Makka (Yellow Maize)",
                crop_category="Grains & Cereals",
                crop_category_id=categories[0].id,
                quantity=45.0,
                unit="quintals",
                quantity_kg=normalize_quantity_to_kg(45.0, "quintals"),
                harvest_date=today - timedelta(days=2),
                expected_delivery_date=today + timedelta(days=1),
                quality_grade="Grade A",
                storage_conditions="Dry Godown",
                harvest_location="Baramati Plot 4",
                notes="Optimal moisture content at 13.5%. Clean grain with no pest infestation.",
                status=HarvestStatus.SCHEDULED.value,
                loss_quantity=0.0,
            ),
            Harvest(
                harvest_code="HRV-2026-0002",
                farmer_id=farmer_profile.id,
                crop_name="Kinnaur Crisp Apples",
                crop_category="Fruits & Berries",
                crop_category_id=categories[1].id,
                quantity=32.0,
                unit="quintals",
                quantity_kg=normalize_quantity_to_kg(32.0, "quintals"),
                harvest_date=today - timedelta(days=1),
                expected_delivery_date=today + timedelta(days=1),
                quality_grade="Grade A",
                storage_conditions="Cold Storage (3°C)",
                harvest_location="Sahyadri Orchard Block B",
                notes="Hand-picked dessert quality apples. High brix sweetness.",
                status=HarvestStatus.ACCEPTED.value,
                loss_quantity=0.0,
            ),
            Harvest(
                harvest_code="HRV-2026-0003",
                farmer_id=farmer_profile.id,
                crop_name="Nashik Roma Tomatoes",
                crop_category="Fruits & Berries",
                crop_category_id=categories[1].id,
                quantity=4500.0,
                unit="kg",
                quantity_kg=normalize_quantity_to_kg(4500.0, "kg"),
                harvest_date=today,
                expected_delivery_date=today + timedelta(days=2),
                quality_grade="Grade A",
                storage_conditions="Cooled Ventilated (10°C)",
                harvest_location="Baramati Polyhouse 1-3",
                notes="Firm pulpy tomatoes ready for puree processing.",
                status=HarvestStatus.SUBMITTED.value,
                loss_quantity=0.0,
            ),
            Harvest(
                harvest_code="HRV-2026-0004",
                farmer_id=farmer_profile.id,
                crop_name="Malwa Soybeans",
                crop_category="Oilseeds & Pulses",
                crop_category_id=categories[3].id,
                quantity=60.0,
                unit="quintals",
                quantity_kg=normalize_quantity_to_kg(60.0, "quintals"),
                harvest_date=today - timedelta(days=4),
                expected_delivery_date=today,
                quality_grade="Grade B",
                storage_conditions="Dry Godown",
                harvest_location="Baramati South Plot",
                notes="Delivered on schedule. Recorded minor 80 kg pod shatter loss during transport.",
                status=HarvestStatus.DELIVERED.value,
                loss_quantity=80.0,
                loss_reason="Transport pod shatter & handling loss",
            ),
            Harvest(
                harvest_code="HRV-2026-0005",
                farmer_id=farmer_profile_2.id,
                crop_name="Agra Red Potatoes",
                crop_category="Tubers & Roots",
                crop_category_id=categories[2].id,
                quantity=3500.0,
                unit="kg",
                quantity_kg=normalize_quantity_to_kg(3500.0, "kg"),
                harvest_date=today - timedelta(days=3),
                expected_delivery_date=today + timedelta(days=2),
                quality_grade="Grade A",
                storage_conditions="Cool Dark Godown",
                harvest_location="Deccan Field 8, Nashik",
                notes="Large grading tubers intended for chipping and starch processing.",
                status=HarvestStatus.SCHEDULED.value,
                loss_quantity=0.0,
            ),
            Harvest(
                harvest_code="HRV-2026-0006",
                farmer_id=farmer_profile_2.id,
                crop_name="Sharbati MP Wheat",
                crop_category="Grains & Cereals",
                crop_category_id=categories[0].id,
                quantity=50.0,
                unit="quintals",
                quantity_kg=normalize_quantity_to_kg(50.0, "quintals"),
                harvest_date=today - timedelta(days=6),
                expected_delivery_date=today - timedelta(days=2),
                quality_grade="Grade C",
                storage_conditions="Open Mandi Shed",
                harvest_location="Nashik Basin Plot",
                notes="High moisture content detected upon pre-screening (>19.5%). High fungal risk.",
                status=HarvestStatus.REJECTED.value,
                rejection_reason="Excessive moisture content (>19.5%) exceeds safe intake threshold (max 14.0%).",
                loss_quantity=250.0,
                loss_reason="Pre-intake spoilage due to unseasonal rain exposure",
            ),
        ]
        db.add_all(harvests)
        db.flush()

        print("Seeding Delivery Bookings...")
        b1 = Booking(
            booking_code="BKG-2026-0001",
            harvest_id=harvests[0].id,
            farmer_id=farmer_profile.id,
            slot_id=slots[0].id,
            delivery_date=slots[0].slot_date,
            quantity_booked=4000.0,
            booking_status=BookingStatus.CONFIRMED.value,
            confirmation_timestamp=now - timedelta(hours=12),
            notes="First tractor-trolley load of Golden Makka (Yellow Maize).",
        )
        slots[0].booked_capacity += 4000.0

        b2 = Booking(
            booking_code="BKG-2026-0002",
            harvest_id=harvests[3].id,
            farmer_id=farmer_profile.id,
            slot_id=slots[1].id,
            delivery_date=slots[1].slot_date,
            quantity_booked=5000.0,
            booking_status=BookingStatus.COMPLETED.value,
            confirmation_timestamp=now - timedelta(days=1),
            notes="Malwa Soybean delivery successfully unloaded and weighed.",
        )
        slots[1].booked_capacity += 5000.0

        b3 = Booking(
            booking_code="BKG-2026-0003",
            harvest_id=harvests[4].id,
            farmer_id=farmer_profile_2.id,
            slot_id=slots[2].id,
            delivery_date=slots[2].slot_date,
            quantity_booked=3500.0,
            booking_status=BookingStatus.CONFIRMED.value,
            confirmation_timestamp=now - timedelta(hours=6),
            notes="Agra Red Potatoes bulk tempo delivery.",
        )
        slots[2].booked_capacity += 3500.0

        db.add_all([b1, b2, b3])
        db.flush()

        print("Seeding Processing Schedule & Timeline Items...")
        schedule = ProcessingSchedule(
            schedule_code="SCH-2026-0001",
            title="Weekly High-Throughput Processing Plan",
            manager_id=manager_profile.id,
            status=ScheduleStatus.ACTIVE.value,
            generated_at=now - timedelta(hours=8),
            notes="Generated using deterministic urgency, perishability, and operating-window optimization.",
        )
        db.add(schedule)
        db.flush()

        start_job1 = datetime.combine(today + timedelta(days=1), datetime.min.time()).replace(hour=8, minute=30)
        item1 = ScheduleItem(
            schedule_id=schedule.id,
            booking_id=b1.id,
            machine_id=machines[0].id,
            priority_score=145.0,
            start_time=start_job1,
            end_time=start_job1 + timedelta(hours=8),
            estimated_duration_minutes=480,
            waiting_minutes=30,
            predicted_spoilage_pct=0.4,
            spoilage_risk_level="Low",
            status=ScheduleItemStatus.SCHEDULED.value,
            conflict_detected=False,
            notes="Direct milling to coarse grit and fortified cornmeal.",
        )

        start_job2 = datetime.combine(today, datetime.min.time()).replace(hour=13, minute=0)
        item2 = ScheduleItem(
            schedule_id=schedule.id,
            booking_id=b2.id,
            machine_id=machines[1].id,
            priority_score=120.0,
            start_time=start_job2,
            end_time=start_job2 + timedelta(hours=5),
            estimated_duration_minutes=300,
            waiting_minutes=30,
            predicted_spoilage_pct=0.8,
            spoilage_risk_level="Low",
            status=ScheduleItemStatus.COMPLETED.value,
            conflict_detected=False,
            notes="Cold press soybean oil extraction. Cake byproduct routed to animal feed.",
        )

        start_job3 = datetime.combine(today + timedelta(days=2), datetime.min.time()).replace(hour=9, minute=0)
        item3 = ScheduleItem(
            schedule_id=schedule.id,
            booking_id=b3.id,
            machine_id=machines[4].id,
            priority_score=155.0,
            start_time=start_job3,
            end_time=start_job3 + timedelta(hours=4),
            estimated_duration_minutes=240,
            waiting_minutes=60,
            predicted_spoilage_pct=1.9,
            spoilage_risk_level="Moderate",
            status=ScheduleItemStatus.DELAYED.value,
            conflict_detected=True,
            conflict_reason="Target machine MCH-PST-05 is offline due to breakdown (MNT-2026-0002). Reassignment recommended to MCH-SORT-03.",
            notes="Processing run paused pending machine reassignment.",
        )
        db.add_all([item1, item2, item3])
        db.flush()

        print("Seeding Audit Logs & Notifications...")
        audits = [
            AuditLog(
                user_id=farmer_user.id,
                action="HARVEST_SUBMITTED",
                entity_type="Harvest",
                entity_id=harvests[0].id,
                details="Submitted 45 quintals (4500 kg) of Golden Makka (HRV-2026-0001)",
                timestamp=now - timedelta(hours=16),
            ),
            AuditLog(
                user_id=manager_user.id,
                action="HARVEST_ACCEPTED",
                entity_type="Harvest",
                entity_id=harvests[0].id,
                details="Reviewed by Ananya Deshmukh: Accepted",
                timestamp=now - timedelta(hours=14),
            ),
            AuditLog(
                user_id=farmer_user.id,
                action="BOOKING_CONFIRMED",
                entity_type="Booking",
                entity_id=b1.id,
                details="Confirmed BKG-2026-0001 for 4000 kg",
                timestamp=now - timedelta(hours=12),
            ),
            AuditLog(
                user_id=tech_user.id,
                action="MAINTENANCE_REPORTED",
                entity_type="MaintenanceTask",
                entity_id=m_tasks[1].id,
                details="Reported critical homogenizer seal rupture on MCH-PST-05 (MNT-2026-0002)",
                timestamp=now - timedelta(hours=14),
            ),
            AuditLog(
                user_id=manager_user.id,
                action="SCHEDULE_GENERATED",
                entity_type="ProcessingSchedule",
                entity_id=schedule.id,
                details="Generated schedule SCH-2026-0001 with 3 processing jobs",
                timestamp=now - timedelta(hours=8),
            ),
        ]
        db.add_all(audits)

        notifs = [
            Notification(
                user_id=farmer_user.id,
                title="Harvest Batch Approved",
                message="Your harvest batch HRV-2026-0001 (Golden Makka) has been ACCEPTED. Delivery slot booking is now enabled.",
                category="harvest",
                link_url="harvests",
                is_read=True,
                created_at=now - timedelta(hours=14),
            ),
            Notification(
                user_id=farmer_user.id,
                title="Delivery Booking Confirmed",
                message="Delivery booking BKG-2026-0001 confirmed for 4,000 kg on slot 08:00 - 11:30.",
                category="booking",
                link_url="bookings",
                is_read=False,
                created_at=now - timedelta(hours=12),
            ),
            Notification(
                user_id=manager_user.id,
                title="Equipment Breakdown Alert",
                message="Critical breakdown reported on MCH-PST-05 (Homogenizer seal rupture). Task MNT-2026-0002 opened.",
                category="equipment",
                link_url="maintenance",
                is_read=False,
                created_at=now - timedelta(hours=13),
            ),
            Notification(
                user_id=tech_user.id,
                title="Maintenance Assignment",
                message="You have been assigned to critical breakdown MNT-2026-0002 on machine MCH-PST-05.",
                category="maintenance",
                link_url="maintenance",
                is_read=False,
                created_at=now - timedelta(hours=13),
            ),
        ]
        db.add_all(notifs)

        db.commit()
        print("\nSeed data successfully committed to database!")
        print("Demo Accounts:")
        print("1. Farmer:           farmer@agroflow.io      | Password123!")
        print("2. Factory Manager:  manager@agroflow.io     | Password123!")
        print("3. Maintenance Team: maintenance@agroflow.io | Password123!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed AgroFlow database")
    parser.add_argument("--reset", action="store_true", help="Drop and recreate all tables before seeding")
    args = parser.parse_args()
    seed_database(reset=args.reset)
