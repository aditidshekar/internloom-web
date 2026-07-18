# InternLoom Talent Matching Backend

Hackathon 2026 — Web Dev Track submission.

## Stack
Node.js + Express + PostgreSQL + Prisma ORM + JWT auth (bcrypt for password hashing).

## Run locally (< 5 minutes)

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Set up Postgres and environment variables**
   ```bash
   cp .env.example .env
   # edit .env: set DATABASE_URL to a running Postgres instance
   ```
3. **Run migrations and seed the demo data**
   ```bash
   npx prisma migrate dev --name init
   npm run prisma:seed
   ```
   This creates a pre-approved demo company (`hiring@acmecorp.com` / `DemoPass123!`) and a
   starter skills list.
4. **Start the server**
   ```bash
   npm run dev
   ```
   Server runs at `http://localhost:4000`. Health check: `GET /health`.

## Environment Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | Server port (default: 4000) |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens |
| `JWT_ACCESS_EXPIRY` | Access token TTL (e.g., `1h`) |
| `JWT_REFRESH_EXPIRY` | Refresh token TTL (e.g., `7d`) |
| `ALLOWED_COLLEGE_DOMAINS` | Comma-separated extra college domains |
| `ADMIN_SECRET` | Secret for `X-Admin-Secret` header (audit log) |

## Project Structure
```
src/
  app.js                       Express app + middleware + route mounting
  server.js                    Entry point
  config/db.js                 Prisma client singleton
  middleware/
    auth.js                    requireAuth / requireRole / requireVerified
    validate.js                Zod request-body validation
    errorHandler.js            Global error handler → consistent response envelope
    rateLimiter.js             In-memory rate limiter (100 req/15 min per IP)
  utils/
    response.js                success()/failure() envelope helpers
    apiError.js                Structured ApiError class
    jwt.js                     Access/refresh token sign & verify
    emailValidation.js         College-email domain check
    asyncHandler.js            try/catch wrapper for async route handlers
    pagination.js              parsePagination / buildPaginationMeta
    matchingEngine.js          calculateMatchScore (0–100)
    profileCompleteness.js     calculateProfileCompleteness (0–100)
    auditLogger.js             Fire-and-forget audit log insert
  modules/
    auth/                      Registration, OTP verification, login, refresh, logout
    students/                  Profile CRUD + completeness score
    companies/                 Company profile
    listings/                  Job listings + state machine + matching engine
    applications/              Apply / withdraw / status lifecycle + bulk update
    notifications/             In-app notification log
    audit/                     Audit log viewer (admin-only)
prisma/
  schema.prisma                Full database schema
  seed.js                      Seeds pre-approved demo company + starter skills
scripts/
  concurrent-apply.js          Bonus B: concurrency stress test
DESIGN_DECISIONS.md
AI_USAGE_LOG.md
```

## API Overview

### Auth
| Method | Path | Actor | Description |
|--------|------|-------|-------------|
| POST | `/api/auth/students/register` | Public | Register student (college email required) |
| POST | `/api/auth/students/verify-otp` | Public | Verify OTP |
| POST | `/api/auth/companies/register` | Public | Register company |
| POST | `/api/auth/login` | Public | Login (STUDENT or COMPANY) |
| POST | `/api/auth/refresh` | Public | Rotate refresh token |
| POST | `/api/auth/logout` | Auth | Revoke refresh token |

### Students
| Method | Path | Actor | Description |
|--------|------|-------|-------------|
| GET | `/api/students/me` | STUDENT | Get profile + completeness score |
| PATCH | `/api/students/me` | STUDENT | Update profile (fields + skills) |
| DELETE | `/api/students/me` | STUDENT | Delete account (blocks if active apps) |

### Companies
| Method | Path | Actor | Description |
|--------|------|-------|-------------|
| GET | `/api/companies/me` | COMPANY | Get company profile |
| PATCH | `/api/companies/me` | COMPANY | Update company name |

### Listings
| Method | Path | Actor | Description |
|--------|------|-------|-------------|
| POST | `/api/listings` | COMPANY | Create listing |
| GET | `/api/listings` | Auth | Browse listings (with match scores for students) |
| GET | `/api/listings/:id` | Auth | Get single listing |
| PATCH | `/api/listings/:id` | COMPANY | Update listing (state machine enforced) |
| DELETE | `/api/listings/:id` | COMPANY | Delete listing |
| GET | `/api/listings/:id/applicants` | COMPANY | View applicants with match scores |

### Applications
| Method | Path | Actor | Description |
|--------|------|-------|-------------|
| POST | `/api/applications` | STUDENT (verified) | Apply for listing |
| GET | `/api/applications/me` | STUDENT | My applications |
| PATCH | `/api/applications/:id/withdraw` | STUDENT | Withdraw SUBMITTED app |
| PATCH | `/api/applications/:id/status` | COMPANY | Update application status |
| PATCH | `/api/applications/bulk` | COMPANY | Bulk update statuses |

### Notifications
| Method | Path | Actor | Description |
|--------|------|-------|-------------|
| GET | `/api/notifications` | Auth | List notifications |
| PATCH | `/api/notifications/:id/read` | Auth | Mark one as read |
| PATCH | `/api/notifications/read-all` | Auth | Mark all as read |

### Audit (Bonus C)
| Method | Path | Header | Description |
|--------|------|--------|-------------|
| GET | `/api/audit` | `X-Admin-Secret` | Paginated audit log |

## Response Envelope
Every endpoint returns:
```json
{ "success": true, "data": { ... }, "error": null }
{ "success": false, "data": null, "error": { "code": "...", "message": "..." } }
```

## Rate Limiting
100 requests per 15 minutes per IP on all `/api/*` routes. Returns `429` with `Retry-After` header.

## Matching Engine Weights
| Factor | Points |
|--------|--------|
| Required skill overlap | 40 |
| Preferred skill overlap | 15 |
| Branch match | 10 |
| Graduation year proximity | 10 |
| Profile completeness | 15 |
| Listing recency (≤7 days) | 10 |
| **Total** | **100** |

## Listing State Machine
```
DRAFT → ACTIVE → CLOSED
```
- `DRAFT → ACTIVE`: requires company `isPreApproved = true`
- `ACTIVE → CLOSED`: manual or auto-close when `currentApplicants >= maxApplicants`
- Auto-reopen: if listing was `autoClosedByCap` and a student withdraws, it reopens automatically

## Bonus Features
- **B (Concurrency)**: `node scripts/concurrent-apply.js <token> <listingId> [N]`
- **C (Audit Trail)**: `GET /api/audit` with `X-Admin-Secret` header
- **D (Frontend)**: See `frontend/` directory (Vite + React)

## AI Usage Log
See [AI_USAGE_LOG.md](./AI_USAGE_LOG.md)
