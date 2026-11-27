# CampusOne — Smart College Campus ERP

**CampusOne** is a full-stack, role-scoped College Campus ERP platform unifying Web, Mobile, Biometric Hardware Integration, Geofenced QR Event Attendance, Real-Time Socket.io Notifications, and a Lightweight Reusable Anti-Cheat Assessment Engine.

---

## Architecture Overview

| Workspace | Stack | Purpose |
| :--- | :--- | :--- |
| `backend/` | Node.js (ESM), Express 5, Prisma 6, PostgreSQL, Socket.io, Zod, Helmet, JWT | REST API, RBAC + department scope enforcement, timetable conflict engine, biometric webhook, QR geofencing, anti-cheat proctoring, analytics & immutable audit logging |
| `web/` | React 19, Vite 8, Tailwind CSS v4, React Router 7, Axios, Recharts, Socket.io-client | Dedicated dashboards for **Student**, **Faculty**, **Higher Authority (HOD/Registrar)**, and **System Admin** |
| `mobile/` | React Native, Expo SDK 58, SecureStore | Student & Faculty mobile companion apps |
| `biometric-bridge/` | Node.js hardware gateway | Streams classroom, lab, and library fingerprint scanner punches (ZKTeco / Mock mode) to `/api/attendance/biometric` via `X-Device-Api-Key` |

---

## Core Capabilities

1. **Identity, RBAC & Department Scope Isolation**
   - 4 strict roles: `student`, `faculty`, `authority` (with `department_scope` such as `CSE` or `ALL`), and `admin`.
   - Short-lived JWT access tokens + rotating `httpOnly` cookie / SecureStore refresh tokens with replay detection.
   - Instant session invalidation when a student is blocked via disciplinary action.
2. **Academic Operations & Conflict-Free Timetable**
   - Departments, Courses, Classes/Sections, Faculty, Students, and Master Timetable with server-side faculty & room overlap prevention.
3. **Smart Biometric & Geofenced QR Attendance**
   - Hardware gateway webhook (`POST /api/attendance/biometric`) matching classroom punches to live lectures and toggling `entry`/`exit` on lab/library scanners without skewing lecture attendance percentages.
   - Rotating 45-second signed QR projector (`POST /api/events/:id/qr-token`) + Haversine geofencing validation (`POST /api/events/:id/checkin`) + single-use nonce anti-replay protection.
4. **Faculty Desk & Reusable Anti-Cheat Assessment Engine**
   - Biometric pre-filled lecture attendance roster with manual overrides.
   - Single & CSV bulk marks publishing (`POST /api/marks/bulk`).
   - Proctored assessments with per-student cryptographic seed shuffling, answer-key stripping, server-synced countdown timer, live fullscreen/visibility/blur/copy-paste/DevTools guards, Socket.io strike alerts, 3-strike automatic submission, MCQ auto-grading, and subjective review queue.
5. **Higher Authority & System Admin Governance**
   - Department-scoped Recharts analytics (attendance averages, `<75%` risk tracking, tuition collection rate, fines, exam forms, proctoring alerts).
   - Exam form approval workflow, fine imposition/waiver, and audited student block/restrict/unblock controls.
   - Admin Immutable Audit Log Explorer (`GET /api/admin/audit-logs`), System Health telemetry, and Audited Record Overrides (`POST /api/admin/overrides`) requiring mandatory justification and capturing before/after JSON snapshots.

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `>= 20.19.0`
- PostgreSQL 15+

### 2. Install & Configure
```bash
npm install
cp backend/.env.example backend/.env
# Edit backend/.env with your DATABASE_URL and JWT secrets
```

### 3. Apply Schema & Seed Demo Dataset
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### 4. Launch Backend + Web Together
```bash
npm run dev
```
- **API Server**: `http://localhost:5000/api` (Health check: `GET /api/health`)
- **Web App**: `http://localhost:5173` (proxies `/api` and `/socket.io` automatically)

### 5. Optional — Run Biometric Hardware Bridge (Mock Mode)
```bash
SEED_DEVICE_API_KEY=campusone-demo-device-key-2026 node biometric-bridge/index.js --mock --once
```

---

## Seeded Demo Accounts

All seeded accounts share the default development password: **`CampusOne@123`**

| Role | Email | Scope / Profile |
| :--- | :--- | :--- |
| System Admin | `admin@campusone.edu` | Full campus administration |
| Registrar (Authority) | `registrar@campusone.edu` | `department_scope: ALL` |
| HOD CSE (Authority) | `hod.cse@campusone.edu` | `department_scope: CSE` |
| Faculty (CSE) | `faculty@campusone.edu` | Dr. Arvind Tiwari — CSE |
| Faculty (ECE) | `faculty.ece@campusone.edu` | Dr. Sunita Rao — ECE |
| Student (CSE Sec A) | `student@campusone.edu` | Ananya Sharma (`CO-2026-CSE-001`) |
| Student (CSE Sec A) | `rohan.verma@campusone.edu` | Rohan Verma (`CO-2026-CSE-002`) |
| Student (CSE Sec B) | `meera.joshi@campusone.edu` | Meera Joshi (`CO-2026-CSE-003`) |
| Student (ECE Sec A) | `kabir.singh@campusone.edu` | Kabir Singh (`CO-2026-ECE-001`) |

---

## Testing & Verification

```bash
# 1. Jest unit & domain-logic test suite (Auth/RBAC, Timetable conflicts, Attendance aggregation, Anti-Cheat grader, Haversine geofencing)
npm test

# 2. Stage 1 & Stage 2 automated integration verification
npm run verify

# 3. Live Stage 6 security & penetration test suite (requires running API + PostgreSQL)
npm run verify:security

# 4. Code quality & Web production bundle check
npm run lint
npm run build:web
```

---

## Deployment Blueprints

- **Backend + PostgreSQL (Render):** Ready via root [`render.yaml`](./render.yaml). Set `ALLOWED_ORIGINS` to your deployed Web URL.
- **Web Dashboard (Vercel):** Ready via [`web/vercel.json`](./web/vercel.json) with SPA fallback rewrites and security headers. Set `VITE_API_BASE_URL` to your Render API URL.
- **Mobile App (Expo EAS):** Ready via [`mobile/eas.json`](./mobile/eas.json). Run `npx eas build --platform android --profile preview` inside `mobile/`.
