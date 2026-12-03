# UniEvents — Campus Event Management, QR Ticketing & Verifiable Certification Portal

UniEvents is a decoupled full-stack campus event platform built with **React 18 (Vite) + Tailwind CSS v3**, a modular **PHP 8.2+ stateless REST API**, and **MySQL 8.0+ (InnoDB)**. It unifies event publishing, concurrency-safe seat booking, cryptographic QR gate check-in, verifiable A4 PDF certification, and institutional governance.

---

## Key Architecture & Security Highlights

- **3-Tier Role-Based Access Control (`admin`, `organizer`, `participant`):**
  - Enforced independently in PHP middleware (`AuthMiddleware.php`) and React Router guards (`ProtectedRoute.jsx`).
  - Resource ownership enforcement ensures organizers can only edit, scan, or issue certificates for events they created (`events.created_by === user_id`), while Super Admins oversee campus-wide governance.
  - Organizers are blocked from registering as participants in their own events (`403 Forbidden`).
- **Stateless HS256 Authentication & Hardening:**
  - Passwords hashed with Bcrypt (`cost => 12`).
  - Pure PHP HS256 JWT validated via `hash_equals()` with `iss`, `iat`, `exp` (≤ 24h), `sub`, and `role` claims, plus live `users.is_active = 1` verification on every authenticated request.
  - Strict JSON key whitelisting, `PDO::ATTR_EMULATE_PREPARES => false` prepared statements, XSS-safe JSON encoding (`JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE`), and `finfo_file()` binary MIME-validated banner uploads inside a PHP-disabled directory (`php_flag engine off`).
- **ACID Concurrency & Verification Integrity:**
  - Seat registration executes inside an InnoDB transaction with `SELECT ... FOR UPDATE` row locking on `events` to prevent last-seat race-condition overbooking.
  - Idempotent bulk certificate issuance (`CERT-YYYY-XXXXXX`) with immutable `audit_logs` records for role changes, cancellations, manual check-ins, and certificate revocations.
- **Performance & Code Splitting:**
  - Heavy modules (`QrScannerModal` / `html5-qrcode`, `html2canvas`, `jspdf`, `ParticipantDashboard`, `EventRoster`, `AdminDashboard`) are lazy-loaded on demand so the public event discovery feed loads fast.

---

## Repository Layout

```text
├── backend/
│   ├── .htaccess
│   └── api/
│       ├── config/        # database.php, env.example.php, env.php (gitignored)
│       ├── core/          # Response, Validator, JwtHandler, AuthMiddleware, AuditLogger
│       ├── controllers/   # Auth, Event, Registration, Certificate, Admin
│       ├── routes/        # index.php front-controller REST router
│       └── uploads/       # banners/ (.htaccess disables PHP execution)
└── frontend/
    ├── index.html
    ├── vite.config.js     # Dev proxy (/api -> http://127.0.0.1:8000)
    └── src/
        ├── api/           # axiosClient + domain service modules
        ├── components/    # common/, navigation/, events/, tickets/, certificates/, admin/
        ├── context/       # AuthContext, ToastContext
        ├── hooks/         # useDebounce, useDocumentTitle
        ├── layouts/       # PublicLayout, DashboardLayout
        ├── pages/         # public/, participant/, organizer/, admin/
        ├── routes/        # AppRoutes, ProtectedRoute
        └── utils/         # formatters.js
```

---

## Local Setup Guide

### Prerequisites
- PHP 8.2+ (with `pdo_mysql`, `fileinfo`, `mbstring`, `openssl` extensions)
- MySQL 8.0+ or MariaDB 10.6+ (InnoDB engine)
- Node.js 18+ and npm

### 1. Database Initialization
Create and seed the `unievents_db` database by importing your relational schema SQL file into MySQL/MariaDB.

### 2. Backend Configuration & Server
1. Copy `backend/api/config/env.example.php` to `backend/api/config/env.php` and configure:
   - `DB_HOST`, `DB_PORT`, `DB_NAME` (`unievents_db`), `DB_USER`, `DB_PASS`
   - `JWT_SECRET` (64-character random hex string)
   - `CORS_ORIGIN` (`http://localhost:5173`)
2. Start the local PHP API server from the project root:
   ```bash
   php -S 127.0.0.1:8000 -t backend backend/api/routes/index.php
   ```

### 3. Frontend Development & Production Build
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies all `/api/*` requests directly to `http://127.0.0.1:8000`.

To create a production bundle:
```bash
cd frontend
npm run build
```

---

## Seed Test Accounts

Default password for all seeded accounts: `Test@1234`

| Role | Email | Registration No | Default Redirect |
| :--- | :--- | :--- | :--- |
| Super Admin (`admin`) | `admin@unievents.edu.pk` | — | `/admin` |
| Event Organizer (`organizer`) | `organizer@unievents.edu.pk` | `22-CS-001` | `/organizer` |
| Participant (`participant`) | `student@unievents.edu.pk` | `23-CS-045` | `/dashboard` |

---

## REST API Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API readiness check |
| `POST` | `/api/auth/register` | Public | Register a new `participant` account |
| `POST` | `/api/auth/login` | Public | Authenticate credentials & issue HS256 JWT |
| `GET` | `/api/auth/me` | Authenticated | Fetch active user profile |
| `GET` | `/api/events` | Public | List events (`?category=`, `?status=`, `?search=`, `?mine=1`) |
| `GET` | `/api/events/{id}` | Public | Event details + optional `user_registration` |
| `POST` | `/api/events` | `organizer`, `admin` | Create event (JSON or `multipart/form-data` with banner) |
| `PUT` | `/api/events/{id}` | Owner / `admin` | Update event (supports `POST` with `_method=PUT` for banner) |
| `PATCH` | `/api/events/{id}/status` | Owner / `admin` | Transition status (`upcoming`, `ongoing`, `completed`, `cancelled`) |
| `POST` | `/api/events/{id}/register` | `participant`, `organizer` | Concurrency-safe booking (`FOR UPDATE`) + QR `ticket_code` |
| `DELETE` | `/api/events/{id}/register` | `participant`, `organizer` | Cancel booking before deadline & check-in |
| `GET` | `/api/participant/tickets` | `participant`, `organizer` | List logged-in user's Digital Event Passes |
| `GET` | `/api/events/{id}/roster` | Owner / `admin` | Attendee roster (`?search=`, `?attendance=`) & live counts |
| `POST` | `/api/events/{id}/checkin` | Owner / `admin` | Gate check-in via `{ ticket_code }` or manual `{ reg_id }` |
| `POST` | `/api/events/{id}/issue-certificates` | Owner / `admin` | Complete event & idempotently issue `CERT-YYYY-XXXXXX` UIDs |
| `GET` | `/api/participant/certificates` | `participant`, `organizer` | List logged-in user's earned certificates |
| `GET` | `/api/certificates/verify/{uid}` | Public | Public verification lookup (`valid` / `revoked` / `404`) |
| `PATCH` | `/api/admin/certificates/{uid}/revoke` | `admin` | Permanently revoke a certificate & log `CERT_REVOKED` |
| `GET` | `/api/admin/users` | `admin` | List users (`?role=`, `?search=`) |
| `PATCH` | `/api/admin/users/{id}/role` | `admin` | Promote/demote role or suspend/activate account |
| `GET` | `/api/admin/analytics` | `admin` | Campus KPIs, top departments & recent audit trail |
