# AgroFlow — Smart Agro-Processing Supply Chain Management System

> **“Optimizing Agro-Processing Supply Chains to Minimize Post-Harvest Losses and Machinery Downtime.”**

AgroFlow is a full-stack, enterprise-grade agricultural processing and supply chain management web application built strictly in accordance with the harmonized SRS specifications in `docs/Agro_Processing_SRS_Fixed.md` and `docs/Agro_Processing_SRS_Fixed.pdf`.

---

## Project Structure

```text
MDM/
├── .dockerignore                   # Docker build context exclusions
├── .env.example                    # Sample environment variables (backend & frontend)
├── .gitignore                      # Root ignore rules (venvs, node_modules, DBs, exports)
├── Dockerfile                      # Multi-stage build (Vite frontend + FastAPI backend)
├── README.md
├── render.yaml                     # Render Blueprint for free auto-deploying full-stack hosting
├── docs/
│   ├── Agro_Processing_SRS_Fixed.md
│   └── Agro_Processing_SRS_Fixed.pdf
├── backend/
│   ├── alembic/                    # Alembic migration scaffold
│   ├── alembic.ini
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                 # FastAPI application entrypoint
│   │   ├── api/                    # Versioned API router, dependencies & endpoints
│   │   ├── core/                   # Settings, SQLAlchemy DB setup, JWT security, utils
│   │   ├── models/                 # SQLAlchemy ORM models
│   │   ├── modules/                # Domain service packages & scheduling engine
│   │   ├── schemas/                # Pydantic request/response schemas
│   │   └── services/               # File storage service (CSV/PDF exports)
│   ├── scripts/                    # Database seeding & SRS PDF generator
│   └── tests/                      # Pytest API & integration test suite
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── components/             # Shared UI primitives, modals, toasts
        ├── context/                # AuthContext
        ├── layouts/                # Role-aware DashboardLayout
        ├── pages/                  # Landing, auth, and operational views
        ├── services/               # Axios API client
        ├── test/                   # Vitest + React Testing Library specs
        ├── types/                  # TypeScript domain interfaces
        └── utils/                  # Formatting helpers
```

---

## 1. System Architecture & UML Mapping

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
| **Farmer** | `farmer@agroflow.io` | `Password123!` | Rajesh Patil — Sahyadri Agro Farms (12.5 acres, Baramati, Pune) |
| **Farmer (2nd tenant)** | `clara.farmer@agroflow.io` | `Password123!` | Meera Kulkarni — Deccan Organic Orchards (8.5 acres, Nashik) |
| **Factory Manager** | `manager@agroflow.io` | `Password123!` | Ananya Deshmukh — Operations & Processing Scheduling |
| **Maintenance Team** | `maintenance@agroflow.io` | `Password123!` | Vikram Singh — Electro-Mechanical & Industrial Hydraulic Systems |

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

### Step 1. Configure Environment Variables (Optional)
```powershell
Copy-Item .env.example .env
```
Edit `.env` as needed (recommended for production: set a strong `SECRET_KEY` and optionally `STAFF_INVITE_CODE`).

### Step 2. Install Dependencies & Seed Demo Data

**Backend Setup:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python scripts/seed.py
```
> **Note**: Tables are initialized automatically on startup via SQLAlchemy and `scripts/seed.py`. Alembic is scaffolded under `backend/alembic/` for future migrations.

**Frontend Setup:**
```powershell
cd frontend
npm install
```

### Step 3. Run Automated Test Suites

**Run Backend Tests:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests/test_api.py -v
```

**Run Frontend Tests:**
```powershell
cd frontend
npm test
```

### Step 4. Launch the Application

**Terminal 1 — Start Backend Server:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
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

## 6. Deployment (Free Auto-Deploy on Render)

AgroFlow includes a multi-stage [`Dockerfile`](Dockerfile) and a [`render.yaml`](render.yaml) Blueprint that build and serve **both** the React/Vite frontend and FastAPI backend together as a single free-tier web service with automatic redeploys on every `git push` to `main`.

1. Open the 1-Click Render Blueprint link:  
   **[Deploy to Render](https://render.com/deploy?repo=https://github.com/Shri-A8811/software-project-)**
2. Sign in with GitHub, review the `agroflow-app` Blueprint (`plan: free`, `autoDeployTrigger: commit`), and click **Apply**.

After initial setup, any commit pushed to `main` automatically rebuilds and redeploys both backend and frontend without manual steps.

> **Optional persistent PostgreSQL:** On Render's free tier, local SQLite (`agrofam.db`) resets on redeploy and automatically re-seeds demo data on startup. To persist data across deploys for free, create a PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and set `DATABASE_URL` in Render's **Environment** tab.

---

## 7. API Endpoints Overview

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
