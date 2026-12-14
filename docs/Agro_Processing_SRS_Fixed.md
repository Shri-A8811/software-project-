# SOFTWARE REQUIREMENTS SPECIFICATION (REVISED & HARMONIZED)

**Title:** AgroFlow — Optimizing Agro-Processing Supply Chains to Minimize Post-Harvest Losses and Machinery Downtime  
**Version:** 2.0 (Harmonized 3-Role Baseline)  
**Date:** December 14, 2026

## Group Members

| Name | PRN | Batch |
|---|---|---|
| Sanket Kongare | 202401040057 | Batch 1 |
| Tejas Kurude | 202401040038 | Batch 1 |
| Raj Dhake | 202401040117 | Batch 1 |
| Shridhar Ambore | 202401040197 | Batch 1 |

---

## Table of Contents

1. Scenario Study & Process Model Identification
2. Introduction
3. Overall Description (3-Role Model)
4. System Scope
5. Functional Requirements (FR-01 to FR-18)
6. Non-Functional Requirements (NFR-01 to NFR-10)
7. External Interface Requirements
8. Data Requirements & Core Entities
9. System Use Cases (UC-01 to UC-14)
10. Intelligent Scheduling & Optimization Logic (V2)
11. System Constraints & Assumptions
12. Security & Privacy Requirements
13. Acceptance Criteria (AC-01 to AC-12)
14. Detailed System Workflows
15. Detailed Use Case Specifications
16. Business Rules & Clearance Gates
17. High-Level System Architecture
18. Scheduling Parameters & Spoilage Model
19. Example Operational Scenario
20. Testing Requirements
21. Requirements Traceability Matrix (RTM)
22. Glossary
23. Conclusion
24. Appendix A: SRS Audit & Consistency Changelog

---

## 1. Scenario Study & Process Model Identification

### 1.1 Scenario Study
Agricultural produce is perishable, while processing factories operate with finite intake capacity, strict machine operating windows, and planned or unplanned equipment maintenance. Uncoordinated harvest arrivals cause truck queues and spoilage during peak periods, and idle machinery during off-peak periods. AgroFlow coordinates **Farmers**, **Factory Managers**, and the **Maintenance Team** through harvest intake audits, atomic capacity-enforced delivery bookings, machine health tracking, and deterministic processing schedules.

### 1.2 Selected Software Process Model: Iterative and Incremental Model
The Iterative and Incremental Model is selected so core capabilities—role-isolated authentication, harvest intake, atomic delivery booking, maintenance fault clearance, scheduling engine V2, and analytics—are delivered and validated in testable stages.

---

## 2. Introduction

### 2.1 Purpose
This Software Requirements Specification defines the authoritative requirements for AgroFlow, a three-role web platform coordinating agricultural supply with industrial factory processing capacity and machinery maintenance.

### 2.2 Problem Statement
Food processing enterprises experience avoidable post-harvest spoilage and equipment downtime when harvest arrivals, intake capacity, and maintenance schedules are managed in silos.

### 2.3 Proposed Solution
Farmers submit expected harvest batches for factory QA review and book capacity-guaranteed delivery slots. Factory Managers maintain delivery slots, machine specs/operating windows, crop master parameters, and user governance, and run the deterministic Scheduling Engine V2. The Maintenance Team monitors machine reliability, logs faults/resources, executes repairs, and enforces the Maintenance Clearance Gate before machinery returns to service.

### 2.4 Intended Audience
- **Farmers:** Suppliers submitting harvests, booking delivery slots, and tracking processing progress.
- **Factory Managers:** Processing coordinators managing QA intake, slots, machine specs, schedules, analytics, and governance.
- **Maintenance Team:** Technicians managing equipment health, fault tickets, spare-part resources, and operational clearance.
- **Developers, Testers, and Project Evaluators.**

---

## 3. Overall Description

### 3.1 Product Perspective
AgroFlow is a modular, role-isolated full-stack web application (React + TypeScript frontend, FastAPI + SQLAlchemy backend, SQLite WAL relational database, and ReportLab/CSV file storage service).

### 3.2 Major System Functions
1. Role-based JWT authentication and strict 3-role authorization.
2. Harvest batch submission, unit normalization (kg/tons/crates), QA intake review, and loss tracking.
3. Delivery slot capacity management and atomic race-free booking reservation.
4. End-to-end processing status tracking for farmers and machine-load visibility for maintenance.
5. Machinery inventory, operating-window configuration, fault/resource tickets, and technician clearance gate.
6. Deterministic Scheduling Engine V2 (operating windows, crop perishability, what-if simulation, conflict rebalance).
7. Role-scoped analytics dashboards, authenticated CSV/PDF exports, governance master data, and audit logging.

### 3.3 User Classes (Strict 3-Role Architecture)

| Actor | Role Identifier | Main Responsibilities | Data Scope & Access |
|---|---|---|---|
| **Farmer** | `farmer` | Submit/edit/withdraw own harvests, book/cancel own delivery slots, track own processing status, view own analytics/exports. | Strictly isolated to own `farmer_id` harvests, bookings, and tracker; **no access** to factory machinery, maintenance tickets, or other farmers. |
| **Factory Manager** | `factory_manager` | Review/accept/reject harvests, record losses, manage delivery slots & bookings, register/edit machine specs & operating windows, run/simulate/rebalance schedules, manage crop master data, user status, and audit logs. | Plant-wide operational & governance oversight; **cannot** bypass the Maintenance Clearance Gate to mark broken machines `Available`. |
| **Maintenance Team** | `maintenance` | Monitor machine health & anonymized machine load, log faults/preventive tickets & resource requirements, update operating hours/PM dates, execute repairs, and certify operational clearance. | Equipment, maintenance tickets, and reliability analytics; **no access** to farmer harvest records, delivery bookings, or farmer PII. |

---

## 4. System Scope

### 4.1 In Scope
- Digital recording and QA auditing of harvest batches with normalized kg weight.
- Delivery-slot creation, updating, closing, deletion, and atomic capacity-enforced booking.
- Factory machine capacity, crop compatibility, and operating-window configuration.
- Maintenance fault/resource reporting, downtime calculation, and safety clearance gate.
- Deterministic processing schedule generation, what-if simulation, bottleneck detection, and conflict rebalancing.
- Role-scoped dashboards, notifications, audit trails, and authenticated CSV/PDF reports.

### 4.2 Out of Scope
- Direct PLC/SCADA physical control of factory machinery or GPS vehicle routing.
- Financial payment settlement and laboratory-grade chemical assay instrumentation.

---

## 5. Functional Requirements

| ID | Requirement | Description | Primary Actor |
|---|---|---|---|
| FR-01 | User Authentication & RBAC | Authenticate users via bcrypt + JWT and enforce strict 3-role isolation on every route and UI view. | All 3 Roles |
| FR-02 | Harvest Data Entry & Edit | Allow farmers to submit, edit (while Submitted/Under Review), or withdraw (while Submitted) harvest batches with normalized kg weights. | Farmer |
| FR-03 | View Processing Status | Allow farmers to track batch progress (`Submitted → Accepted → Scheduled → Delivered → Processed`) and scheduled windows. | Farmer |
| FR-04 | View Delivery Slots | Display available delivery slots with date, time window, and remaining capacity. | Farmer, Factory Manager |
| FR-05 | Atomic Book Delivery Slot | Allow farmers to book an available slot for an `Accepted` harvest with atomic capacity enforcement. | Farmer |
| FR-06 | Manage Delivery Slots | Allow Factory Managers to create, update capacity/status, close, or delete empty delivery slots. | Factory Manager |
| FR-07 | Manage Bookings & Intake QA | Allow Factory Managers to audit harvests (`Accepted`, `Under Review`, `Rejected`), record loss, check in deliveries, reschedule, or cancel bookings. | Factory Manager |
| FR-08 | Machine Specs & Operating Windows | Allow Factory Managers to register and update machine throughput (`kg/hr`), supported crops, and operating windows (`HH:MM–HH:MM`). | Factory Manager |
| FR-09 | View Machine Slots & Load | Allow Factory Managers (full view) and Maintenance Team (anonymized machine load) to inspect scheduled processing windows. | Factory Manager, Maintenance Team |
| FR-10 | Role-Scoped Dashboards | Provide tailored single-call operational dashboards for Farmer, Factory Manager, and Maintenance Team. | All 3 Roles |
| FR-11 | Optimal Processing Schedule & Simulation | Generate daily processing schedules and dry-run what-if previews honoring slot arrivals, crop perishability, operating windows, and machine availability. | Factory Manager |
| FR-12 | Maintenance Status & Clearance Gate | Allow Maintenance Team to start repairs, log repair actions/parts/cost, and exclusively certify `cleared_for_operation` to restore machine `Available` status. | Maintenance Team |
| FR-13 | Resource & Fault Management | Allow Maintenance Team and Managers to log faults with category, priority, resource requirements, and estimated repair time. | Maintenance Team, Factory Manager |
| FR-14 | Schedule Conflict Rebalance | Detect breakdown/reschedule conflicts and provide 1-click conflict rebalancing onto operational compatible machines. | Factory Manager |
| FR-15 | Data Validation & Normalization | Validate required fields, positive quantities, time ranges, and unit-to-kg conversions before persistence. | All 3 Roles |
| FR-16 | Notifications & Audit Feed | Deliver role-relevant in-app notifications and retain immutable timestamped `AuditLog` entries for operational changes. | All 3 Roles |
| FR-17 | User Account Governance | Allow Factory Managers to inspect team/farmer directories and activate or deactivate user accounts. | Factory Manager |
| FR-18 | Crop Master Data Management | Allow Factory Managers to configure `CropCategory` shelf life, baseline loss rate, perishability tier, and ideal storage temperature. | Factory Manager |

---

## 6. Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Usability | Role-specific interfaces with clean labels, toast feedback, and accessible confirmation modals. |
| NFR-02 | Performance | Single-call dashboard summary, SQL-aggregated analytics, eager-loaded relations, and bulk-preloaded scheduler completing under 2 seconds. |
| NFR-03 | Availability | SQLite WAL mode with `busy_timeout=5000` and graceful error handling. |
| NFR-04 | Scalability | Support additional farmers, crop categories, machines, and slots without workflow redesign. |
| NFR-05 | Security | Bcrypt password hashing, HS256 JWT tokens, and server-side RBAC enforcement on all protected endpoints and exports. |
| NFR-06 | Reliability | Atomic conditional SQL updates prevent delivery-slot overbooking under concurrent requests. |
| NFR-07 | Maintainability | Modular service packages (`user_management`, `harvest_management`, `booking_management`, `processing`, `equipment_management`, `reports_notifications`). |
| NFR-08 | Data Integrity | Foreign-key constraints enabled (`PRAGMA foreign_keys=ON`) and atomic transaction commits. |
| NFR-09 | Compatibility | Responsive desktop and mobile web compatibility across modern browsers. |
| NFR-10 | Auditability | All state-mutating operations record user ID, action, entity, details, and UTC timestamp in `audit_logs`. |

---

## 7. External Interface Requirements

### 7.1 User Interface
- Public Landing Page with 1-Click 3-Role Sandbox, Login, and Role Registration screens.
- Role-specific Sidebars and Dashboards for Farmer, Factory Manager, and Maintenance Team.
- Manager Gantt Machine Timeline + What-If Preview + Conflict Rebalance UI; Farmer Processing Tracker; Maintenance Anonymized Machine Load view.

### 7.2 Software & Communication Interfaces
- RESTful JSON API over HTTP/HTTPS (`/api/v1/*`) with OpenAPI documentation (`/api/v1/docs`) and authenticated Blob CSV/PDF downloads.

---

## 8. Data Requirements & Core Entities

| Entity | Key Attributes |
|---|---|
| `User` & Role Profiles | `id`, `email`, `hashed_password`, `full_name`, `role` (`farmer`/`factory_manager`/`maintenance`), `is_active`, `Farmer`/`FactoryManager`/`MaintenanceTeamMember` profile |
| `CropCategory` | `id`, `name`, `default_shelf_life_days`, `standard_loss_rate_pct`, `perishability_tier`, `ideal_storage_temp` |
| `Harvest` | `id`, `harvest_code`, `farmer_id`, `crop_name`, `crop_category_id`, `quantity`, `unit`, `quantity_kg`, `harvest_date`, `expected_delivery_date`, `quality_grade`, `storage_conditions`, `status`, `loss_quantity` |
| `DeliverySlot` | `id`, `slot_date`, `start_time`, `end_time`, `max_capacity`, `booked_capacity`, `status` |
| `Booking` | `id`, `booking_code`, `harvest_id`, `farmer_id`, `slot_id`, `delivery_date`, `quantity_booked`, `booking_status` |
| `Machine` | `id`, `machine_code`, `name`, `machine_type`, `capacity_per_hour`, `supported_crops`, `operating_window_start`, `operating_window_end`, `status`, `operating_hours`, `next_scheduled_maintenance_date` |
| `MaintenanceTask` | `id`, `task_code`, `machine_id`, `assigned_technician_id`, `reported_by_user_id`, `fault_category`, `priority`, `maintenance_type`, `status`, `resource_requirements`, `estimated_repair_minutes`, `downtime_minutes`, `repair_action`, `parts_used`, `cost`, `cleared_for_operation` |
| `ProcessingSchedule` & `ScheduleItem` | `id`, `schedule_code`, `title`, `manager_id`, `booking_id`, `machine_id`, `priority_score`, `start_time`, `end_time`, `estimated_duration_minutes`, `waiting_minutes`, `predicted_spoilage_pct`, `spoilage_risk_level`, `status`, `conflict_detected`, `conflict_reason` |
| `Notification` | `id`, `user_id`, `title`, `message`, `category`, `link_url`, `is_read`, `created_at` |
| `AuditLog` | `id`, `user_id`, `action`, `entity_type`, `entity_id`, `details`, `timestamp` |

---

## 9. System Use Cases

| ID | Use Case | Primary Actor | Summary |
|---|---|---|---|
| UC-01 | Login & Role Routing | Farmer, Factory Manager, Maintenance Team | User authenticates and is routed exclusively to their role's workspace. |
| UC-02 | Enter & Manage Harvest | Farmer | Farmer submits, edits, or withdraws harvest batches. |
| UC-03 | View Processing Status | Farmer | Farmer tracks batch inspection, booking, queued window, and completion. |
| UC-04 | View Delivery Slots | Farmer, Factory Manager | Users inspect available intake windows and remaining capacity. |
| UC-05 | Book Delivery Slot | Farmer | Farmer books an available slot for an `Accepted` batch using atomic reservation. |
| UC-06 | Manage Delivery Slots | Factory Manager | Manager creates, edits, closes, or deletes empty delivery slots. |
| UC-07 | Manage Intake & Bookings | Factory Manager | Manager audits harvests, records loss, reschedules, checks in, or cancels bookings. |
| UC-08 | View Machine Slots & Load | Factory Manager, Maintenance Team | Manager inspects Gantt schedule; Maintenance inspects anonymized machine load. |
| UC-09 | Operational Dashboards & Analytics | Farmer, Factory Manager, Maintenance Team | Each role views scoped KPIs, charts, and authenticated CSV/PDF exports. |
| UC-10 | Generate, Simulate & Rebalance Schedule | Factory Manager | Engine computes optimal processing schedule, dry-run preview, and conflict rebalance. |
| UC-11 | View Maintenance Status & Health | Maintenance Team, Factory Manager | Monitor machine health, downtime metrics, and open tickets. |
| UC-12 | Manage Faults, Resources & Clearance | Maintenance Team | Technicians start repairs, log resources/parts/cost, and certify `cleared_for_operation`. |
| UC-13 | Manage User Account Status | Factory Manager | Manager reviews user directory and activates/deactivates accounts. |
| UC-14 | Manage Crop Master Data & Audit | Factory Manager | Manager maintains `CropCategory` shelf-life/spoilage parameters and reviews `AuditLog`. |

---

## 10. Intelligent Scheduling & Optimization Logic (V2)

1. **Bulk Preload:** Preload machines, active schedule intervals, and `CropCategory` shelf-life data in flat queries.
2. **Urgency & Perishability Scoring:** Score each confirmed booking using delivery proximity, `CropCategory.perishability_tier`, harvest age relative to shelf life, and quality grade.
3. **Machine Filtering:** Include only `Available` / `In Use` machines compatible with the crop; exclude `Breakdown`, `Under Maintenance`, and `Inactive` units.
4. **Arrival & Operating Window Placement:** Start no earlier than `DeliverySlot.start_time` on `delivery_date`; clamp processing intervals inside `[operating_window_start, operating_window_end]` with 15-minute sanitization buffers between jobs.
5. **Spoilage Prediction & Bottleneck Detection:** Compute waiting time and storage-adjusted spoilage risk (`Low`/`Moderate`/`High`/`Critical`), flag critical risks or missing capacity as conflicts, and emit per-machine utilization & bottleneck recommendations.

---

## 11. System Constraints & Assumptions
- Normal operation requires web browser access and backend API availability.
- Booking quantities are validated against normalized kilogram weights (`1 ton = 1000 kg`, `1 crate = 25 kg`).
- Harvest batches must be reviewed and marked `Accepted` before delivery slot booking is permitted.

---

## 12. Security & Privacy Requirements
- All passwords hashed with `bcrypt`; never stored or logged in plain text.
- Strict 3-role backend enforcement prevents cross-role data leakage (`farmer` cannot access machinery/maintenance/other farmers; `maintenance` cannot access harvests/bookings/farmer PII; `factory_manager` cannot bypass technician maintenance clearance).
- Parameterized SQLAlchemy ORM queries prevent SQL injection; authenticated Blob downloads protect CSV/PDF exports.

---

## 13. Acceptance Criteria

| ID | Acceptance Criterion |
|---|---|
| AC-01 | Registered users across all 3 roles log in and see strictly role-scoped navigation and dashboards. |
| AC-02 | A farmer can submit, edit, withdraw (when Submitted), and track processing status of own harvests only. |
| AC-03 | A farmer cannot overbook a slot's remaining capacity or book unaccepted harvests. |
| AC-04 | A factory manager can create, update, close, and delete empty delivery slots, and reschedule/check-in/cancel bookings. |
| AC-05 | A factory manager can configure machine specs and operating windows (`HH:MM–HH:MM`), but cannot clear a broken machine back to `Available`. |
| AC-06 | A maintenance technician can log faults, transition tasks to `In Progress`, and exclusively certify machine clearance to `Available`. |
| AC-07 | The scheduler excludes `Breakdown`/`Under Maintenance`/`Inactive` machines and flags impacted jobs on breakdown. |
| AC-08 | The scheduler honors delivery slot arrival times, machine operating windows, non-overlapping intervals, and conflict rebalancing. |
| AC-09 | Dashboards, analytics, and CSV/PDF exports reflect live database state scoped strictly to the authenticated user's role. |
| AC-10 | Invalid inputs, unauthorized cross-role requests, and illegal state transitions are rejected with clear HTTP 400/403 messages. |

---

## 14–22. Workflows, Business Rules, Architecture, RTM & Glossary (Consolidated)
- **Business Rules Summary:** Atomic slot capacity; `Accepted` harvest gate; Maintenance Clearance Gate (technician-only clearance); operating-window & non-overlap schedule invariants; cancellation capacity restoration & scheduled-item cancellation.
- **RTM Fix:** `FR-09 View Machine Slots` maps to `UC-08`; `FR-10 Role-Scoped Dashboards` maps to `UC-09`; `FR-11` & `FR-14` map to `UC-10`.

---

## 23. Conclusion
AgroFlow delivers an end-to-end, strictly role-isolated, bottleneck-hardened agro-processing coordination platform aligning Farmers, Factory Managers, and Maintenance Teams around real-time capacity, perishability-aware scheduling, and equipment reliability.

---

## 24. Appendix A: SRS Audit & Consistency Changelog

| Area | Defect in `Agro_Processing_SRS_Cleaned.pdf` | Resolution in Harmonized SRS v2.0 & Codebase |
|---|---|---|
| **Role Architecture** | Flipped inconsistently between 3 roles (Sec 1, 1.4, 2.1, UC-01 p.11) and an unintegrated 4th `System Administrator` role (Sec 2.3, FR-17/18, UC-13/14). | Standardized strictly on the **3 operational roles** (`Farmer`, `Factory Manager`, `Maintenance Team`), assigning governance, crop master data, and user status control to `Factory Manager`. |
| **Table of Contents** | Stopped at Section 14 despite document running through Section 24. | Complete TOC covering Sections 1–24 and Appendix A. |
| **Duplicate Conclusion** | Contained both `14. Conclusion` and `24. Conclusion`. | Consolidated into a single `23. Conclusion`. |
| **Group Members Table** | `Raj Dhake` listed as `Batch` (missing batch number). | Corrected to `Batch 1`. |
| **Traceability Matrix** | `FR-09 Machine Slots` erroneously mapped to `UC-09`. | Corrected `FR-09 → UC-08` (`View Machine Slots`). |
| **Booking Flow Ambiguity** | `UC-05` implied instant confirmation while `FR-07` implied manager approval of bookings. | Clarified: Manager audits harvest QA (`Accepted` gate), then Farmer atomically confirms slot reservation; Manager retains reschedule, check-in, and cancellation control. |
| **Machine Clearance Ownership** | `FR-08/AC-05` vs `FR-12/FR-13/AC-06` overlapped on who restores machine `Available` status. | Enforced **Maintenance Clearance Gate**: Manager configures machine specs/windows; Maintenance Team exclusively certifies repair completion and restores `Available` status. |
| **Missing Entities & Fields** | Omitted `CropCategory`, `AuditLog`, `Notification`, and `Machine.operating_window` from Sec 7.1 despite referencing them in Sec 19 & AC-08. | Added full schemas and implemented `operating_window_start/end`, `quantity_kg`, `fault_category`, `resource_requirements`, and spoilage risk fields across backend and frontend. |
