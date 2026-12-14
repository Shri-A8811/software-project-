from datetime import date, timedelta


def _login_headers(client, email: str, password: str = "Password123!"):
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_login_successful_and_invalid(client):
    resp = client.post("/api/v1/auth/login", json={"email": "manager@agroflow.io", "password": "Password123!"})
    assert resp.status_code == 200
    assert resp.json()["role"] == "factory_manager"

    bad = client.post("/api/v1/auth/login", json={"email": "manager@agroflow.io", "password": "WrongPassword!"})
    assert bad.status_code == 401


def test_strict_3_role_rbac_isolation(client):
    farmer_h = _login_headers(client, "farmer@agroflow.io")
    farmer2_h = _login_headers(client, "clara.farmer@agroflow.io")
    mgr_h = _login_headers(client, "manager@agroflow.io")
    tech_h = _login_headers(client, "maintenance@agroflow.io")

    # 1. Farmer blocked from machinery, maintenance, schedules, governance, and factory exports
    assert client.get("/api/v1/equipment/", headers=farmer_h).status_code == 403
    assert client.get("/api/v1/maintenance/", headers=farmer_h).status_code == 403
    assert client.get("/api/v1/processing/schedules", headers=farmer_h).status_code == 403
    assert client.get("/api/v1/users/", headers=farmer_h).status_code == 403
    assert client.get("/api/v1/users/audit-logs", headers=farmer_h).status_code == 403
    assert client.get("/api/v1/reports/export/csv?report_type=equipment", headers=farmer_h).status_code == 403
    assert client.get("/api/v1/reports/export/pdf?report_type=summary", headers=farmer_h).status_code == 403

    # Farmer cannot inspect another farmer's harvest
    farmer2_harvests = client.get("/api/v1/harvests/", headers=farmer2_h).json()
    assert len(farmer2_harvests) >= 1
    assert client.get(f"/api/v1/harvests/{farmer2_harvests[0]['id']}", headers=farmer_h).status_code == 403

    # 2. Maintenance blocked from harvests, bookings, slots, crops, schedule generation, and harvest exports
    assert client.get("/api/v1/harvests/", headers=tech_h).status_code == 403
    assert client.get("/api/v1/bookings/", headers=tech_h).status_code == 403
    assert client.get("/api/v1/bookings/slots", headers=tech_h).status_code == 403
    assert client.get("/api/v1/crops/", headers=tech_h).status_code == 403
    assert client.post("/api/v1/processing/auto-generate", headers=tech_h, json={}).status_code == 403
    assert client.get("/api/v1/reports/export/csv?report_type=harvests", headers=tech_h).status_code == 403

    # Maintenance cannot edit machine throughput specs or operating windows
    machines = client.get("/api/v1/equipment/", headers=tech_h).json()
    assert client.put(f"/api/v1/equipment/{machines[0]['id']}", headers=tech_h, json={"capacity_per_hour": 999}).status_code == 403

    # Maintenance schedule items redact farmer booking PII
    maint_items = client.get("/api/v1/processing/items", headers=tech_h).json()
    assert all(it["booking"] is None for it in maint_items)

    # 3. Manager cannot bypass Maintenance Clearance Gate (cannot complete repair directly)
    assert client.post("/api/v1/maintenance/999/complete", headers=mgr_h, json={"repair_action": "hack", "cleared_for_operation": True}).status_code == 403


def test_farmer_harvest_edit_withdraw_and_booking_capacity(client):
    farmer_h = _login_headers(client, "farmer@agroflow.io")
    mgr_h = _login_headers(client, "manager@agroflow.io")

    # Submit harvest in tons -> normalized to kg (1.5 tons = 1500 kg)
    h_resp = client.post(
        "/api/v1/harvests/",
        headers=farmer_h,
        json={
            "crop_name": "Sweet Corn Test",
            "crop_category": "Grains & Cereals",
            "quantity": 1.5,
            "unit": "tons",
            "harvest_date": str(date.today()),
            "expected_delivery_date": str(date.today() + timedelta(days=2)),
            "quality_grade": "Grade A",
        },
    )
    assert h_resp.status_code == 201
    h_id = h_resp.json()["id"]
    assert h_resp.json()["quantity_kg"] == 1500.0

    # Test Under Review status normalization (regression fix for .capitalize() bug)
    ur_resp = client.post(f"/api/v1/harvests/{h_id}/review", headers=mgr_h, json={"status": "Under Review"})
    assert ur_resp.status_code == 200
    assert ur_resp.json()["status"] == "Under Review"

    # Accept harvest
    acc_resp = client.post(f"/api/v1/harvests/{h_id}/review", headers=mgr_h, json={"status": "Accepted"})
    assert acc_resp.status_code == 200

    # Create a tight slot (max_capacity 1200 kg) and test overbooking rejection
    slot_date = str(date.today() + timedelta(days=5))
    slot_resp = client.post(
        "/api/v1/bookings/slots",
        headers=mgr_h,
        json={"slot_date": slot_date, "start_time": "13:00", "end_time": "16:00", "max_capacity": 1200.0},
    )
    assert slot_resp.status_code == 201
    slot_id = slot_resp.json()["id"]

    over_resp = client.post(
        "/api/v1/bookings/",
        headers=farmer_h,
        json={"harvest_id": h_id, "slot_id": slot_id, "delivery_date": slot_date, "quantity_booked": 1500.0},
    )
    assert over_resp.status_code == 400

    # Valid booking for 1000 kg
    book_resp = client.post(
        "/api/v1/bookings/",
        headers=farmer_h,
        json={"harvest_id": h_id, "slot_id": slot_id, "delivery_date": slot_date, "quantity_booked": 1000.0},
    )
    assert book_resp.status_code == 201
    booking_id = book_resp.json()["id"]

    # Farmer cannot mark own booking Completed
    assert client.put(f"/api/v1/bookings/{booking_id}/status", headers=farmer_h, json={"booking_status": "Completed"}).status_code == 403

    # Cancel restores slot capacity
    cancel_resp = client.put(
        f"/api/v1/bookings/{booking_id}/status",
        headers=farmer_h,
        json={"booking_status": "Cancelled", "cancellation_reason": "Truck delay"},
    )
    assert cancel_resp.status_code == 200
    slots = client.get(f"/api/v1/bookings/slots?slot_date={slot_date}", headers=farmer_h).json()
    matched = next(s for s in slots if s["id"] == slot_id)
    assert matched["remaining_capacity"] == 1200.0

    # Submit and withdraw another harvest
    w_resp = client.post(
        "/api/v1/harvests/",
        headers=farmer_h,
        json={
            "crop_name": "Temp Barley",
            "crop_category": "Grains & Cereals",
            "quantity": 300.0,
            "unit": "kg",
            "harvest_date": str(date.today()),
            "expected_delivery_date": str(date.today() + timedelta(days=3)),
        },
    )
    assert w_resp.status_code == 201
    assert client.delete(f"/api/v1/harvests/{w_resp.json()['id']}", headers=farmer_h).status_code == 204


def test_maintenance_lifecycle_and_clearance_gate(client):
    tech_h = _login_headers(client, "maintenance@agroflow.io")
    mgr_h = _login_headers(client, "manager@agroflow.io")

    machines = client.get("/api/v1/equipment/", headers=tech_h).json()
    target = next(m for m in machines if m["machine_code"] == "MCH-SORT-03")

    # Report breakdown
    rep = client.post(
        "/api/v1/maintenance/",
        headers=tech_h,
        json={
            "machine_id": target["id"],
            "issue_description": "Optical sensor drift",
            "fault_category": "Electrical & Sensors",
            "priority": "High",
            "maintenance_type": "Corrective Breakdown",
            "resource_requirements": "Calibration target + sensor board",
        },
    )
    assert rep.status_code == 201
    task_id = rep.json()["id"]
    assert client.get(f"/api/v1/equipment/{target['id']}", headers=tech_h).json()["status"] == "Breakdown"

    # Manager cannot clear broken machine directly via PUT /equipment
    assert client.put(f"/api/v1/equipment/{target['id']}", headers=mgr_h, json={"status": "Available"}).status_code == 403

    # Start repair ("In Progress" regression test!)
    prog = client.put(f"/api/v1/maintenance/{task_id}", headers=tech_h, json={"status": "In Progress"})
    assert prog.status_code == 200
    assert prog.json()["status"] == "In Progress"
    assert prog.json()["start_time"] is not None
    assert client.get(f"/api/v1/equipment/{target['id']}", headers=tech_h).json()["status"] == "Under Maintenance"

    # Manager still cannot complete repair
    assert client.post(
        f"/api/v1/maintenance/{task_id}/complete",
        headers=mgr_h,
        json={"repair_action": "Override", "cleared_for_operation": True},
    ).status_code == 403

    # Technician completes and clears
    comp = client.post(
        f"/api/v1/maintenance/{task_id}/complete",
        headers=tech_h,
        json={
            "repair_action": "Recalibrated optical array and replaced sensor board",
            "parts_used": "OPT-S12",
            "cost": 120.0,
            "cleared_for_operation": True,
        },
    )
    assert comp.status_code == 200
    assert comp.json()["status"] == "Cleared"
    assert comp.json()["cleared_for_operation"] is True
    assert client.get(f"/api/v1/equipment/{target['id']}", headers=tech_h).json()["status"] == "Available"


def test_scheduling_engine_v2_simulation_and_rebalance(client):
    farmer2_h = _login_headers(client, "clara.farmer@agroflow.io")
    mgr_h = _login_headers(client, "manager@agroflow.io")
    tech_h = _login_headers(client, "maintenance@agroflow.io")

    # Book clara's accepted apples (HRV-2026-0002, 1200 kg) into an afternoon slot (13:00-16:30)
    slots = client.get("/api/v1/bookings/slots?only_available=true", headers=farmer2_h).json()
    afternoon_slot = next(s for s in slots if s["start_time"] == "13:00")
    harvests = client.get("/api/v1/harvests/", headers=farmer2_h).json()
    apple_h = next(h for h in harvests if h["harvest_code"] == "HRV-2026-0002")

    bk = client.post(
        "/api/v1/bookings/",
        headers=farmer2_h,
        json={
            "harvest_id": apple_h["id"],
            "slot_id": afternoon_slot["id"],
            "delivery_date": afternoon_slot["slot_date"],
            "quantity_booked": 1200.0,
        },
    )
    assert bk.status_code == 201
    apple_booking_id = bk.json()["id"]

    # 1. Simulate first (dry-run should NOT create any DB ScheduleItem)
    sim = client.post("/api/v1/processing/simulate", headers=mgr_h, json={})
    assert sim.status_code == 200
    sim_data = sim.json()
    assert sim_data["pending_bookings_count"] >= 1
    apple_plan = next(p for p in sim_data["planned_items"] if p["booking_id"] == apple_booking_id)
    # Must honor afternoon slot start (13:00), not hardcoded 09:00!
    assert "T13:00" in apple_plan["start_time"] or "13:00" in apple_plan["start_time"]

    # 2. Auto-generate real schedule
    gen = client.post("/api/v1/processing/auto-generate", headers=mgr_h, json={"schedule_title": "V2 Test Run"})
    assert gen.status_code == 201

    # 3. Trigger breakdown on MCH-MILL-01 -> seed job BKG-2026-0001 becomes conflicted/delayed -> rebalance moves it to MCH-MILL-02!
    machines = client.get("/api/v1/equipment/", headers=mgr_h).json()
    mill1 = next(m for m in machines if m["machine_code"] == "MCH-MILL-01")
    rep = client.post(
        "/api/v1/maintenance/",
        headers=tech_h,
        json={
            "machine_id": mill1["id"],
            "issue_description": "Roller bearing seizure",
            "priority": "Critical",
            "maintenance_type": "Corrective Breakdown",
        },
    )
    assert rep.status_code == 201
    task_id = rep.json()["id"]

    reb = client.post("/api/v1/processing/rebalance", headers=mgr_h)
    assert reb.status_code == 200
    assert reb.json()["rebalanced_count"] >= 1
    moved_item = reb.json()["updated_items"][0]
    assert moved_item["machine"]["machine_code"] == "MCH-MILL-02"
    assert moved_item["conflict_detected"] is False

    # Restore mill1 cleanly
    client.post(
        f"/api/v1/maintenance/{task_id}/complete",
        headers=tech_h,
        json={"repair_action": "Bearing replaced", "cleared_for_operation": True},
    )


def test_role_scoped_analytics_dashboard_and_exports(client):
    farmer_h = _login_headers(client, "farmer@agroflow.io")
    mgr_h = _login_headers(client, "manager@agroflow.io")
    tech_h = _login_headers(client, "maintenance@agroflow.io")

    # Single-call dashboard summaries
    assert client.get("/api/v1/reports/dashboard-summary", headers=farmer_h).json()["role"] == "farmer"
    assert client.get("/api/v1/reports/dashboard-summary", headers=mgr_h).json()["role"] == "factory_manager"
    assert client.get("/api/v1/reports/dashboard-summary", headers=tech_h).json()["role"] == "maintenance"

    # Role-scoped analytics
    f_ana = client.get("/api/v1/reports/analytics", headers=farmer_h).json()
    assert f_ana["role_scope"] == "farmer"
    assert f_ana["machine_downtime"] == []

    t_ana = client.get("/api/v1/reports/analytics", headers=tech_h).json()
    assert t_ana["role_scope"] == "maintenance"
    assert t_ana["crop_distribution"] == []

    # Exports
    assert "text/csv" in client.get("/api/v1/reports/export/csv?report_type=harvests", headers=farmer_h).headers["content-type"]
    assert "application/pdf" in client.get("/api/v1/reports/export/pdf?report_type=maintenance", headers=tech_h).headers["content-type"]
    assert "application/pdf" in client.get("/api/v1/reports/export/pdf?report_type=summary", headers=mgr_h).headers["content-type"]

    # Notification feed & governance audit logs
    assert "unread_count" in client.get("/api/v1/notifications/feed", headers=mgr_h).json()
    assert len(client.get("/api/v1/users/audit-logs", headers=mgr_h).json()) >= 1
