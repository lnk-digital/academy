# QA Executive Report — Academy Source

**Date:** 2026-12-15  
**Runner:** `npm.cmd run qa:full` (`scripts/qa-full-suite.mjs`)  
**Result:** **36 PASS / 0 FAIL** across all three suites.

---

## 1. Suite Results

| Suite | Scope | Passed | Failed |
| --- | --- | :---: | :---: |
| **Suite A** | LNK Player Protocol & Local Real MP4 Stream (`206 Partial Content`, `ftyp` check, token replay `401`, `403 DEVICE_MISMATCH`, Admin unbind, auto-attendance) | 12 | 0 |
| **Suite B** | Full UI End-to-End Journey (Headless Playwright: Public Landing/Courses/Detail, Student, Teacher, Supervisor, Admin, zero page errors, zero 5xx, zero 403 console errors) | 18 | 0 |
| **Suite C** | 10-Coworker Concurrent Stress & Race-Condition Tests (10 concurrent role sessions, 2-Supervisor ticket claim race, 5x simultaneous handshake replay race, concurrent read/write load) | 6 | 0 |

---

## 2. Performance & Resource Metrics

- **Total API Requests Measured:** 50
- **Average Latency:** `148.2 ms`
- **p95 Latency:** `785.0 ms`
- **Max Latency:** `975.1 ms`
- **Peak QA Runner Node RSS:** `165.8 MB`

---

## 3. Bugs & Race Conditions Fixed

1. **Atomic One-Time Launch Token Consumption (`apps/api/src/modules/player/player.service.ts`):**
   - **Issue:** `exchangeLaunchToken` previously performed a `SELECT` followed by an unconditional `UPDATE`, creating a TOCTOU race condition under concurrent handshake requests.
   - **Fix:** Replaced with a single atomic `UPDATE launch_tokens SET used_at = ? WHERE token = ? AND used_at IS NULL AND expires_at > ? RETURNING *` so at most one concurrent request can consume a token (`200`), and all replays fail cleanly (`401 INVALID_OR_EXPIRED_TOKEN`).

2. **Atomic Support Ticket Claim (`apps/api/src/modules/support/support.routes.ts`):**
   - **Issue:** `POST /api/support/tickets/:id/claim` previously checked `ticket.status === 'closed'` and updated unconditionally, allowing two supervisors to claim the same open ticket simultaneously.
   - **Fix:** Replaced with an atomic `UPDATE tickets SET status = 'claimed', claimed_by = ?, updated_at = ? WHERE id = ? AND status = 'open' RETURNING *`, returning `409 TICKET_ALREADY_CLAIMED` (or `400 TICKET_CLOSED` / `404 TICKET_NOT_FOUND`) to losing racers.

3. **Local Dev MP4 Stream Fallback (`apps/api/src/modules/player/`):**
   - Added `apps/api/dev-assets/sample-lecture.mp4` (`12,854` bytes, gitignored) and `GET /api/player/dev-stream/:token` supporting `Content-Type: video/mp4`, `Accept-Ranges: bytes`, and HTTP `206 Partial Content` when R2 credentials are not configured. Production `signR2GetUrl` remains untouched when R2 is configured.
