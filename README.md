# AgroFlow — Smart Agro-Processing Supply Chain Management System

> **“Optimizing Agro-Processing Supply Chains to Minimize Post-Harvest Losses and Machinery Downtime.”**

AgroFlow is a full-stack, enterprise-grade agricultural processing and supply chain management web application built strictly in accordance with the specifications in `SYSTEM ARCHITECTURE AND DESIGN_2 (1).pdf`.

---

## 1. Architectural Architecture & UML Mapping

The application preserves the logical services, physical deployment nodes, and package boundaries specified in the architecture document:

### A. Component Diagram Mapping
- **Farmer Client & Factory Manager Client**: Modern responsive React + TypeScript + Vite web application styled with Tailwind CSS, accessible modals, and interactive Recharts.
- **Web Application (UI + API)**: FastAPI RESTful API controller with JWT authentication, role-based access control (RBAC), and OpenAPI documentation.
- **User Management Service**: Handles User, Farmer, FactoryManager, and MaintenanceTeam records with password hashing.
- **Harvest Management Service**: Enforces harvest intake submission, quality grading, review workflows, and loss tracking.
- **Booking Management Service**: Manages delivery slots, remaining capacity meters, and pessimistic concurrency protection against overbooking.
- **Processing / Scheduling Service**: Contains the deterministic `SchedulingEngine` mapping crop perishability, arrival proximity, and machine availability without double-booking.
- **Equipment Management Service**: Monitors industrial machinery inventory, status transitions, breakdown tickets, and maintenance clearances.
- **Report & Notification Service**: Persistent in-app notifications and calculated operational analytics with CSV and PDF generation.
- **Database Server**: Relational SQLite storage (`agrofam.db`) via SQLAlchemy ORM with Alembic migrations.
- **File Storage**: Dedicated storage layer generating and serving reports, documents, and exports.

### B. Composite Structure Diagram
- Exposes port-level collaboration:
  - **User Authentication & Identity** forwarded to Harvest and Equipment management.
  - **Confirmed Booking Information** fed directly into the Processing module.
  - **Machine Availability & Maintenance Status** queried by the `SchedulingEngine` to prevent scheduling jobs onto machines in `Breakdown` or `Under Maintenance`.
  - Multiplicity: `ProcessingSchedule` owning multiple `ScheduleItem`s, and `Booking` referencing `DeliverySlot`.

### C. Deployment Diagram
- **Client Tier**: Web Browser (Desktop & Mobile-responsive).
- **Application Tier**: FastAPI application server and Vite development/static runtime.
- **Database Tier**: SQLite3 database (`agrofam.db`).
- **File Storage**: Local directory abstraction (`./storage_uploads`).

### D. Package Diagram
Structured into cohesive packages:
- `app.modules.user_management`
- `app.modules.harvest_management`
- `app.modules.booking_management`
- `app.modules.processing`
- `app.modules.equipment_management`
- `app.modules.reports_notifications`

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts, Axios, date-fns.
- **Backend**: Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic, ReportLab.
- **Security**: JWT Access Tokens (HS256) with native bcrypt password hashing.
- **Database**: SQLite3 (`agrofam.db`).
- **Testing**: pytest & HTTPX for backend, Vitest & React Testing Library for frontend.

---

## 3. Demo Credentials

The database comes pre-seeded with realistic operational accounts:

| Role | Email | Password | Details |
|---|---|---|---|
| **Farmer** | `farmer@agroflow.io` | `Password123!` | John Miller — Green Valley Agro Farms (120 acres) |
| **Factory Manager** | `manager@agroflow.io` | `Password123!` | Sarah Jenkins — Operations & Scheduling Lead |
| **Maintenance Team** | `maintenance@agroflow.io` | `Password123!` | Alex Rivera — Senior Electro-Mechanical Technician |

> **Tip**: You can also use the **1-Click Role Sandbox** buttons directly on the public landing page to instantly test any role without manual typing.

---

## 4. Key Business Rules Implemented

1. **Capacity Enforcement**: Bookings cannot exceed delivery slot max capacity. Concurrent requests are protected using transaction locks.
2. **Eligibility Requirement**: Only harvest batches audited and marked as `Accepted` by factory managers can book a delivery slot.
3. **Role-Based Isolation**: Farmers can only view and manage their own harvest batches and bookings. Factory managers have site-wide oversight.
4. **Machine Availability Lock**: Machines marked in `Breakdown` or `Under Maintenance` are excluded from new scheduling assignments.
5. **No Overlapping Jobs**: Processing start and finish times are calculated from machine hourly capacity, with non-overlapping intervals strictly validated on the backend.
6. **Maintenance Clearance Gate**: A machine undergoing repair can only be returned to `Available` status when the technician certifies it as cleared for operation.
7. **Accurate Post-Harvest Loss**: Loss rates are calculated strictly from recorded batch loss quantities.
8. **Capacity Restoration**: Cancelling a booking automatically restores the delivery slot's capacity and returns harvest status to `Accepted`.

---

## 5. Quick Start (Windows PowerShell)

### Step 1. Initialize Database & Seed Demo Data
```powershell
cd backend
python scripts/seed.py
```

### Step 2. Run Automated Test Suites

**Run Backend Tests:**
```powershell
cd backend
pytest tests/test_api.py -v
```

**Run Frontend Tests:**
```powershell
cd frontend
npm test
```

### Step 3. Launch the Application

**Terminal 1 — Start Backend Server:**
```powershell
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
*Backend runs at: [http://127.0.0.1:8000](http://127.0.0.1:8000)*  
*Interactive Swagger UI: [http://127.0.0.1:8000/api/v1/docs](http://127.0.0.1:8000/api/v1/docs)*

**Terminal 2 — Start Frontend Application:**
```powershell
cd frontend
npm run dev
```
*Frontend runs at: [http://localhost:5173/](http://localhost:5173/)*

---

## 6. API Endpoints Overview

- **Authentication**:
  - `POST /api/v1/auth/register` — Create user and role profile
  - `POST /api/v1/auth/login` — JSON JWT authentication
  - `POST /api/v1/auth/token` — Swagger OAuth2 password form
  - `GET /api/v1/auth/me` — Current profile
- **Harvest Management**:
  - `GET /api/v1/harvests/` — List harvests with crop and status filters
  - `POST /api/v1/harvests/` — Submit harvest batch
  - `POST /api/v1/harvests/{id}/review` — Factory manager acceptance/rejection
  - `POST /api/v1/harvests/{id}/loss` — Record post-harvest loss quantity and cause
- **Delivery & Bookings**:
  - `GET /api/v1/bookings/slots` — List delivery slots with capacity meters
  - `POST /api/v1/bookings/slots` — Create delivery slot (Manager)
  - `POST /api/v1/bookings/` — Book slot with capacity enforcement
  - `PUT /api/v1/bookings/{id}/status` — Cancel booking and restore slot capacity
- **Processing & Scheduling**:
  - `POST /api/v1/processing/auto-generate` — Deterministic scheduling engine
  - `GET /api/v1/processing/items` — List scheduled job intervals
  - `PUT /api/v1/processing/items/{id}` — Reschedule job with collision check
- **Equipment & Maintenance**:
  - `GET /api/v1/equipment/` — Machine inventory and status
  - `POST /api/v1/equipment/` — Register new machine
  - `POST /api/v1/maintenance/` — Report breakdown and create service ticket
  - `POST /api/v1/maintenance/{id}/complete` — Record repair, calculate downtime, and clear machine
- **Analytics & Exports**:
  - `GET /api/v1/reports/analytics` — KPI summary and chart data
  - `GET /api/v1/reports/export/csv` — Stream CSV reports
  - `GET /api/v1/reports/export/pdf` — Generate formatted PDF document
