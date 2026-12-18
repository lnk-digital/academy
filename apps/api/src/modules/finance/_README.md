# Finance Module (`apps/api/src/modules/finance/`)

- **Responsibility:** Admin-only financial summary, flexible teacher payout rules & calculations, expenses CRUD, UTF-8 BOM CSV exports, and R2 data backups.
- **Owned Tables:** `teacherPayoutRules`, `teacherPayouts`, `expenses`, `backups` (reads `payments`, `subscriptions`, `lectures`, `groups`, `users`).
- **Routes:** `/summary`, `/payout-rules`, `/payouts`, `/payouts/calculate`, `/expenses`, `/export/:type`, `/backups`.
- **Exports:** `financeRoutes` (`index.ts`).
- **Invariants:** Strictly `requireRole('admin')` across all routes; CSV exports include UTF-8 BOM (`\uFEFF`) for Excel.
