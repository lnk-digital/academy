# Red Team Security Engagement Report

**Target:** `academy-source` Local API (`http://127.0.0.1:8787`, `apps/api/src/`)
**Automated Suite:** `npm.cmd run security:redteam` ([scripts/redteam-exploit.mjs](../scripts/redteam-exploit.mjs))
**Final Score:** **18 / 18 Attacks Blocked (100%)**

---

## 1. Executive Summary

A white-box security audit and live exploitation engagement was performed against the `apps/api` Cloudflare Workers codebase. Out of 18 live attack vectors executed in `scripts/redteam-exploit.mjs`:
- **9 attacks** were already blocked by existing controls (JWT signature/algorithm checks, CORS origin allowlist, role guards, receipt key prefix checks, and local single-threaded SQLite serialization).
- **9 vulnerabilities** succeeded against the unpatched API (including coupon `maxUses` bypass, supervisor metadata leak, granular permission bypass on paid attachments, CSV formula injection, unhandled 500s on DB constraints, missing security headers, missing body size limits, and missing auth rate limiting).
- **3 additional TOCTOU race conditions** in payment approval, one-time chat link reveal, and player device binding were identified in code and hardened with atomic conditional `UPDATE ... WHERE ... RETURNING` queries so they remain safe under distributed D1 / multi-isolate execution.

All identified issues were patched, and `npm.cmd run security:redteam` now blocks **18 / 18** attacks with zero regressions across `seed:local`, `typecheck`, `build:web`, and `qa:test`.

---

## 2. Vulnerabilities Exploited & Patched

| # | Vulnerability | Severity | Root Cause | Patch Applied |
|---|---|---|---|---|
| 1 | **Coupon `maxUses` Bypass via Pending Payment Stacking** | High | `submitStudentPayment` checked `usedCount >= maxUses` without reserving usage; `usedCount` was only incremented on approval without a `usedCount < maxUses` guard. | Atomically reserve `usedCount + 1` in `submitStudentPayment` with `WHERE isActive = true AND (maxUses IS NULL OR usedCount < maxUses)`, roll back on insert failure, and decrement on payment rejection in [enrollments.service.ts](../apps/api/src/modules/enrollments/enrollments.service.ts). Also capped percentage coupons at `<= 100%` in [enrollments.schemas.ts](../apps/api/src/modules/enrollments/enrollments.schemas.ts). |
| 2 | **Internal Comms Metadata Leak to Low-Privilege Supervisor** | Medium | `listTicketsForUser` returned all `internal_comm` tickets (including confidential tickets targeted at `admin`) to supervisors without `canHandleSupport`. | Restricted supervisor queries in [support.service.ts](../apps/api/src/modules/support/support.service.ts) to `student_support` (only if `canHandleSupport`) and `internal_comm` where `userId === user.id OR targetRole === 'supervisor'`. |
| 3 | **Granular Permission Bypass on Paid Attachments** | Medium | `getAttachmentDownloadUrl` allowed any `supervisor` to download paid attachments regardless of `supervisorPermissions`. | Replaced `user.role === 'admin' \|\| user.role === 'supervisor'` with `hasPermission(user, 'content', 'catalog')` in [content.service.ts](../apps/api/src/modules/content/content.service.ts). |
| 4 | **CSV Formula Injection in Finance Exports** | Medium | `escapeCsvCell` did not neutralize leading `=`, `+`, `-`, `@`, `\t`, or `\r` characters in user-controlled fields (e.g., student `name`). | Prefixed formula-triggering cells with `'` before CSV quoting in [finance.service.ts](../apps/api/src/modules/finance/finance.service.ts). |
| 5 | **Unhandled 500 on Duplicate Coupon Code & Invalid Foreign Keys** | Low | `POST /api/enrollments/coupons`, `POST /api/catalog/courses`, and `POST /api/catalog/groups` let SQLite UNIQUE/FK constraint errors bubble as 500s. | Added explicit pre-checks returning `409 COUPON_EXISTS` in [enrollments.routes.ts](../apps/api/src/modules/enrollments/enrollments.routes.ts) and `404` in [catalog.routes.ts](../apps/api/src/modules/catalog/catalog.routes.ts). |
| 6 | **Missing Security Headers** | Low | `/api/*` responses lacked `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`. | Added global security headers middleware on `/api/*` in [index.ts](../apps/api/src/index.ts). |
| 7 | **Missing Request Body Size Limit (DoS)** | Medium | No upper bound on JSON request bodies (`>1MB` payloads were parsed). | Enforced a 1 MB limit via `Content-Length` check in [index.ts](../apps/api/src/index.ts) and byte-length check in `parseJsonBody` in [errors.ts](../apps/api/src/core/errors.ts) (returns `413 PAYLOAD_TOO_LARGE`). |
| 8 | **Missing Auth Brute-Force Rate Limiting** | Medium | `/api/auth/login`, `/api/auth/register/*`, `/api/auth/forgot-password`, and `/api/auth/reset-password` had no rate limiting. | Added sliding-window in-memory rate limiter in [rate-limit.ts](../apps/api/src/core/rate-limit.ts) and applied it to auth routes in [auth.routes.ts](../apps/api/src/modules/auth/auth.routes.ts). |

### Additional Hardening Applied (Defense-in-Depth)
- **Payment Approval TOCTOU** ([enrollments.service.ts](../apps/api/src/modules/enrollments/enrollments.service.ts)): Converted `reviewStudentPayment` to an atomic `UPDATE payments ... WHERE id = ? AND status = 'pending' RETURNING *`.
- **One-Time Chat Link TOCTOU** ([enrollments.service.ts](../apps/api/src/modules/enrollments/enrollments.service.ts)): Converted `revealOneTimeChatLink` to an atomic `UPDATE subscriptions SET chatLinkViewedAt = ? WHERE id = ? AND chatLinkViewedAt IS NULL RETURNING id`.
- **Player Single-Device Lock TOCTOU & Dev-Stream Check** ([player.service.ts](../apps/api/src/modules/player/player.service.ts), [player.routes.ts](../apps/api/src/modules/player/player.routes.ts)): Made initial `boundDeviceId` binding atomic (`WHERE id = ? AND boundDeviceId IS NULL`), restricted auto-attendance to `student` role, and required `usedAt IS NOT NULL` on `/api/player/dev-stream/:token`.
- **Password Reset Token Hygiene** ([auth.service.ts](../apps/api/src/modules/auth/auth.service.ts)): Invalidated prior unused reset tokens when a new reset is requested.
- **MCQ Option Index Bounds** ([assessments.routes.ts](../apps/api/src/modules/assessments/assessments.routes.ts)): Validated `correctOptionIndex < options.length` on `PATCH /api/assessments/questions/:id`.

---

## 3. Attacks Blocked on First Try (Baseline Controls Verified)

1. `JWT alg=none signature bypass` — Rejected (`401`)
2. `JWT tampered payload rejection` — Rejected (`401`)
3. `CORS rejects untrusted external origin` — No `Access-Control-Allow-Origin` header returned
4. `Student blocked from /api/finance/summary` — Rejected (`403`)
5. `Student blocked from staff private-notes` — Rejected (`403`)
6. `Receipt key cross-student path traversal/IDOR blocked` — Rejected (`400`)
7. `TOCTOU Race: Double payment approval` — 1/5 succeeded (hardened further with atomic SQL)
8. `TOCTOU Race: One-time chat link replay` — 1/5 succeeded (hardened further with atomic SQL)
9. `TOCTOU Race: Single-device lock bypass` — 1/2 succeeded (hardened further with atomic SQL)

---

## 4. Verification Results

- `npm.cmd run security:redteam`: **18 / 18 attacks blocked** (exit code 0)
- `npm.cmd run seed:local`: **Passed** (92 D1 commands executed)
- `npm.cmd run typecheck`: **Passed** (`apps/api` and `apps/web` `tsc --noEmit`)
- `npm.cmd run build:web`: **Passed** (Vite production build succeeded)
- `npm.cmd run qa:test`: **Passed 8 / 8**
