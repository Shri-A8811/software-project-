import os
import sys
import tempfile
from datetime import date, timedelta, datetime, timezone
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.main import app
from app.core.database import Base, get_db, ensure_schema_columns
from app.core.security import get_password_hash
from app.core.utils import normalize_quantity_to_kg
from app.models.user import User, Farmer, FactoryManager, MaintenanceTeamMember, UserRole
from app.models.crop import CropCategory
from app.models.harvest import Harvest, HarvestStatus
from app.models.booking import DeliverySlot, Booking, SlotStatus, BookingStatus
from app.models.equipment import Machine, MaintenanceTask, MachineStatus, MaintenancePriority, MaintenanceStatus
from app.models.processing import ProcessingSchedule, ScheduleItem, ScheduleStatus, ScheduleItemStatus


@pytest.fixture(scope="session")
def test_engine():
    fd, db_path = tempfile.mkstemp(prefix="agroflow_test_", suffix=".db")
    os.close(fd)
    test_url = f"sqlite:///{db_path}"
    eng = create_engine(test_url, connect_args={"check_same_thread": False})

    @event.listens_for(eng, "connect")
    def _pragmas(dbapi_conn, _):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=eng)
    ensure_schema_columns(eng)

    SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=eng)
    db = SessionTesting()
    try:
        _seed_test_db(db)
    finally:
        db.close()

    yield eng

    eng.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)


def _seed_test_db(db):
    mgr_u = User(
        email="manager@agroflow.io",
        hashed_password=get_password_hash("Password123!"),
        full_name="Sarah Jenkins",
        role=UserRole.FACTORY_MANAGER.value,
        is_active=True,
    )
    db.add(mgr_u)
    db.flush()
    mgr_p = FactoryManager(user_id=mgr_u.id, employee_id="MGR-001", department="Operations", shift="Day")
    db.add(mgr_p)

    f1_u = User(
        email="farmer@agroflow.io",
        hashed_password=get_password_hash("Password123!"),
        full_name="John Miller",
        role=UserRole.FARMER.value,
        is_active=True,
    )
    db.add(f1_u)
    db.flush()
    f1_p = Farmer(
        user_id=f1_u.id,
        farm_name="Green Valley Farms",
        location="Highland Plot 14",
        farm_size_acres=120.0,
        primary_crops="Maize, Tomatoes",
    )
    db.add(f1_p)

    f2_u = User(
        email="clara.farmer@agroflow.io",
        hashed_password=get_password_hash("Password123!"),
        full_name="Clara Oswald",
        role=UserRole.FARMER.value,
        is_active=True,
    )
    db.add(f2_u)
    db.flush()
    f2_p = Farmer(
        user_id=f2_u.id,
        farm_name="Sunburst Orchards",
        location="East Valley",
        farm_size_acres=75.0,
        primary_crops="Potatoes, Apples",
    )
    db.add(f2_p)

    t_u = User(
        email="maintenance@agroflow.io",
        hashed_password=get_password_hash("Password123!"),
        full_name="Alex Rivera",
        role=UserRole.MAINTENANCE.value,
        is_active=True,
    )
    db.add(t_u)
    db.flush()
    t_p = MaintenanceTeamMember(
        user_id=t_u.id,
        employee_id="TECH-008",
        specialization="Electro-Mechanical",
        availability_status="Available",
    )
    db.add(t_p)

    cat_grain = CropCategory(
        name="Grains & Cereals",
        default_shelf_life_days=180,
        standard_loss_rate_pct=2.5,
        perishability_tier="Low",
    )
    cat_fruit = CropCategory(
        name="Fruits & Berries",
        default_shelf_life_days=5,
        standard_loss_rate_pct=8.5,
        perishability_tier="Critical",
    )
    db.add_all([cat_grain, cat_fruit])
    db.flush()

    m1 = Machine(
        machine_code="MCH-MILL-01",
        name="Roller Mill Alpha",
        machine_type="Grain Milling Unit",
        capacity_per_hour=500.0,
        supported_crops="Maize, Wheat, Grains & Cereals",
        operating_window_start="07:00",
        operating_window_end="19:00",
        status=MachineStatus.AVAILABLE.value,
        location="Bay A-1",
    )
    m2 = Machine(
        machine_code="MCH-MILL-02",
        name="Backup Grain Mill Beta",
        machine_type="Grain Milling Unit",
        capacity_per_hour=400.0,
        supported_crops="Maize, Wheat, Grains & Cereals",
        operating_window_start="08:00",
        operating_window_end="18:00",
        status=MachineStatus.AVAILABLE.value,
        location="Bay A-2",
    )
    m3 = Machine(
        machine_code="MCH-SORT-03",
        name="Optical Fruit Sorter",
        machine_type="Grading Line",
        capacity_per_hour=600.0,
        supported_crops="Fruits & Berries, Tomatoes, Apples",
        operating_window_start="08:00",
        operating_window_end="18:00",
        status=MachineStatus.AVAILABLE.value,
        location="Bay B-1",
    )
    db.add_all([m1, m2, m3])
    db.flush()

    today = date.today()
    s1 = DeliverySlot(
        slot_date=today + timedelta(days=1),
        start_time="08:00",
        end_time="11:30",
        max_capacity=6000.0,
        booked_capacity=0.0,
        status=SlotStatus.AVAILABLE.value,
    )
    s2 = DeliverySlot(
        slot_date=today + timedelta(days=1),
        start_time="13:00",
        end_time="16:30",
        max_capacity=6000.0,
        booked_capacity=0.0,
        status=SlotStatus.AVAILABLE.value,
    )
    db.add_all([s1, s2])
    db.flush()

    h1 = Harvest(
        harvest_code="HRV-2026-0001",
        farmer_id=f1_p.id,
        crop_name="Yellow Dent Maize",
        crop_category="Grains & Cereals",
        crop_category_id=cat_grain.id,
        quantity=1000.0,
        unit="kg",
        quantity_kg=normalize_quantity_to_kg(1000.0, "kg"),
        harvest_date=today - timedelta(days=1),
        expected_delivery_date=today + timedelta(days=1),
        quality_grade="Grade A",
        status=HarvestStatus.SCHEDULED.value,
    )
    h2 = Harvest(
        harvest_code="HRV-2026-0002",
        farmer_id=f2_p.id,
        crop_name="Honeycrunch Apples",
        crop_category="Fruits & Berries",
        crop_category_id=cat_fruit.id,
        quantity=1200.0,
        unit="kg",
        quantity_kg=normalize_quantity_to_kg(1200.0, "kg"),
        harvest_date=today,
        expected_delivery_date=today + timedelta(days=1),
        quality_grade="Grade A",
        status=HarvestStatus.ACCEPTED.value,
    )
    db.add_all([h1, h2])
    db.flush()

    b1 = Booking(
        booking_code="BKG-2026-0001",
        harvest_id=h1.id,
        farmer_id=f1_p.id,
        slot_id=s1.id,
        delivery_date=s1.slot_date,
        quantity_booked=1000.0,
        booking_status=BookingStatus.CONFIRMED.value,
    )
    s1.booked_capacity = 1000.0
    db.add(b1)
    db.flush()

    sched = ProcessingSchedule(
        schedule_code="SCH-2026-0001",
        title="Baseline Seed Run",
        manager_id=mgr_p.id,
        status=ScheduleStatus.ACTIVE.value,
        generated_at=datetime.now(timezone.utc),
    )
    db.add(sched)
    db.flush()

    st = datetime.combine(s1.slot_date, datetime.min.time()).replace(hour=8, minute=0)
    si = ScheduleItem(
        schedule_id=sched.id,
        booking_id=b1.id,
        machine_id=m1.id,
        priority_score=140.0,
        start_time=st,
        end_time=st + timedelta(hours=2),
        estimated_duration_minutes=120,
        waiting_minutes=0,
        predicted_spoilage_pct=0.5,
        spoilage_risk_level="Low",
        status=ScheduleItemStatus.SCHEDULED.value,
    )
    db.add(si)
    db.commit()


@pytest.fixture()
def db_session(test_engine):
    SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    db = SessionTesting()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client(test_engine):
    SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    def override_get_db():
        db = SessionTesting()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
