# CampusOne

**Smart College Campus ERP** — a unified campus management platform spanning web and Android for
students, faculty, department authorities, and system administrators.

---

## Architecture & Packages

CampusOne is organized as a three-package monorepo:

```
CampusOne/
├── backend/    Node.js + Express + Prisma + PostgreSQL REST API
├── web/        React (Vite) + Tailwind CSS + React Router web application
├── mobile/     React Native (Expo Dev Client) Android application
├── LICENSE
└── package.json
```

### Role Model

| Role | Scope |
| --- | --- |
| `student` | Own records only |
| `faculty` | Own timetable and students in assigned classes/subjects |
| `authority` | Academic administration scoped by `department_scope` (specific department code/name or `ALL` for Principal/Registrar accounts) |
| `admin` | System configuration, user/role management, master data, record overrides, and audit logs |

---

## Tech Stack

- **Backend**: Node.js, Express 5, Prisma ORM, PostgreSQL, Zod validation, JWT (15-minute access token + 7-day rotating refresh token), bcrypt, Helmet, CORS, Express Rate Limit
- **Web**: React 19, Vite 8, Tailwind CSS 4, React Router 7, Motion, GSAP, Lucide Icons
- **Mobile**: React Native, Expo Dev Client (`expo-dev-client`), `expo-secure-store` (Android Keystore / iOS Keychain token storage)

---

## Prerequisites

- **Node.js** `>= 20.19.0` and **npm**
- **PostgreSQL** 15 or newer (local installation or Docker)
- **Android Studio / Expo Dev Client** (only required when running the `/mobile` app on an Android emulator or device)

---

## Running Locally

### 1. Clone and install dependencies

```bash
git clone https://github.com/ashish231309/CampusOne.git
cd CampusOne
npm install
```

To install mobile dependencies separately:

```bash
cd mobile && npm install && cd ..
```

### 2. Configure environment variables

Copy the example environment files. `.env` files are gitignored and must not be committed.

```bash
cp backend/.env.example backend/.env
cp web/.env.example web/.env.local       # optional — defaults proxy /api to localhost:5000
cp mobile/.env.example mobile/.env       # optional — defaults to http://10.0.2.2:5000/api
```

#### `backend/.env`

| Variable | Description | Default |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode (`development` / `production` / `test`) | `development` |
| `HOST` | Bind address | `0.0.0.0` |
| `PORT` | API server port | `5000` |
| `API_PREFIX` | Base path for all API endpoints | `/api` |
| `DATABASE_URL` | PostgreSQL connection URL | `postgresql://postgres:postgres@localhost:5432/campusone?schema=public` |
| `JWT_ACCESS_SECRET` | Access token signing secret (required in production) | development fallback |
| `JWT_REFRESH_SECRET` | Refresh token signing secret — must differ from access secret | development fallback |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime | `7d` |
| `REFRESH_COOKIE_NAME` | Name of the web `httpOnly` refresh cookie | `campusone_refresh_token` |
| `COOKIE_SAME_SITE` | Refresh cookie SameSite attribute | `lax` |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost factor | `10` |
| `CLIENT_ORIGIN` | Comma-separated allowed browser origins | `http://localhost:5173` |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | Global API rate limit | `900000` / `500` |
| `AUTH_RATE_LIMIT_WINDOW_MS` / `AUTH_RATE_LIMIT_MAX` | Auth endpoint rate limit | `900000` / `30` |

Generate strong production secrets with:

```bash
openssl rand -hex 32
```

#### `web/.env.local`

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | API base path called by the browser | `/api` |
| `VITE_API_PROXY_TARGET` | Backend URL proxied by Vite in development | `http://localhost:5000` |
| `VITE_API_TIMEOUT_MS` | Request timeout in milliseconds | `15000` |

#### `mobile/.env`

| Variable | Description | Default |
| --- | --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | Backend API base URL reachable from emulator/device | `http://10.0.2.2:5000/api` |

### 3. Start PostgreSQL & run Prisma setup

Start a local PostgreSQL instance (or via Docker):

```bash
docker run --name campusone-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=campusone \
  -p 5432:5432 -d postgres:16
```

Generate the Prisma client, apply migrations, and seed local development accounts:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

Seeded local accounts (default password: `CampusOne@123`, configurable via `SEED_DEFAULT_PASSWORD`):

| Role | Email | `department_scope` |
| --- | --- | --- |
| `admin` | `admin@campusone.edu` | `null` |
| `authority` (Registrar) | `registrar@campusone.edu` | `ALL` |
| `authority` (HOD CSE) | `hod.cse@campusone.edu` | `CSE` |
| `faculty` | `faculty@campusone.edu` | `null` |
| `student` | `student@campusone.edu` | `null` |

### 4. Run the application

Start the backend API and web app together:

```bash
npm run dev
```

- Web app: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

To run the Android app with Expo Dev Client (not managed Expo Go):

```bash
cd mobile
npx expo run:android     # builds & installs the native Dev Client on emulator/device
npm run start            # starts Metro with --dev-client
```

---

## API Endpoints (Stage 1)

All responses use `{ success: true, data, meta? }` on success and `{ success: false, error: { code, message, details? } }` on error.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API and PostgreSQL connectivity status |
| `POST` | `/api/auth/login` | Public | Sign in with email & password (sets `httpOnly` cookie for web; returns `refreshToken` when `X-Client-Type: mobile` is set) |
| `POST` | `/api/auth/refresh` | Refresh token | Rotates refresh token and issues a new access token (revokes token family on replay) |
| `POST` | `/api/auth/logout` | Optional | Revokes active refresh token family and clears refresh cookie |
| `GET` | `/api/auth/me` | Bearer JWT | Returns current user identity, role, `department_scope`, and linked profile |

---

## Verification & Quality Checks

```bash
npm run prisma:validate   # validates Prisma schema syntax and relations
npm run verify            # runs Stage 1 auth, RBAC, validation, error-handling & audit-log checks
npm run lint              # runs ESLint across backend and web
npm run build:web         # verifies production web bundle
```

---

## License

MIT — see [LICENSE](./LICENSE).
