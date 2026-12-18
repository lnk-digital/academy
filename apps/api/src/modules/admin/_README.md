# Admin Module (`apps/api/src/modules/admin/`)

- **Responsibility:** User & teacher approval management, supervisor permissions, device unbinding, operational site settings, events CRUD, operational reports, and audit logs.
- **Owned Tables:** `siteSettings`, `events`, `auditLogs` (manages `users`, reads `payments`, `attendance`, `groups`, `lectures`, `subscriptions`).
- **Routes:** `/users`, `/users/:id/teacher-approval`, `/users/:id/permissions`, `/users/:id/unbind-device`, `/settings`, `/events`, `/reports`, `/audit-logs`.
- **Exports:** `adminRoutes` (`index.ts`).
- **Invariants:** Never exposes `passwordHash`; unbinding a device always logs a human-readable Arabic audit entry.
