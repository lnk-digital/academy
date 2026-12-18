# Support Module (`apps/api/src/modules/support/`)

- **Responsibility:** Student support tickets (free-text only, claimable), isolated internal staff communications, notifications, and FCM push tokens.
- **Owned Tables:** `tickets`, `ticketMessages`, `notifications`, `fcmTokens`.
- **Routes:** `/tickets`, `/tickets/:id/claim`, `/tickets/:id/messages`, `/tickets/:id/close`, `/internal`, `/notifications`, `/notifications/:id/read`, `/fcm-token`.
- **Exports:** `supportRoutes` (`index.ts`).
- **Invariants:** `internal_comm` is strictly forbidden (`403`) for students; no canned replies; ticket replies update `updatedAt` and notify participants.
