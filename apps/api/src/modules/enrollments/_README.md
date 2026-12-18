# Enrollments Module (`apps/api/src/modules/enrollments/`)

- **Responsibility:** Student payment submissions, R2 receipt uploads, one-time chat links, admin payment review, subscription lifecycle, coupons, and free grants.
- **Owned Tables:** `payments`, `subscriptions`, `coupons`, `grants` (creates `notifications`, writes `auditLogs`).
- **Routes:** `/receipt-upload-url`, `/payments`, `/my`, `/subscriptions/:id/chat-link`, `/payments/:id/review`, subscription management, `/groups/:groupId/extend`, `/coupons`, `/grants`.
- **Exports:** `enrollmentsRoutes` (`index.ts`).
- **Invariants:** One-time chat link sets `chatLinkViewedAt` on first view and returns HTTP `410` thereafter; payment approval activates/extends subscription and logs Arabic audit.
