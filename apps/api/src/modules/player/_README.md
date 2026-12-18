# Player Module (`apps/api/src/modules/player/`)

- **Responsibility:** LNK Player launch-token issuance, one-time token exchange, single-device binding, auto-attendance, and R2 media signing.
- **Owned Tables:** `launchTokens` (reads `lectures`, `groups`, `courses`, `subscriptions`, updates `users.boundDeviceId`, upserts `attendance`).
- **Routes:** `POST /launch`, `POST /handshake` (with `POST /exchange` alias for backward compatibility).
- **Exports:** `playerRoutes` (`index.ts`).
- **Invariants:** Tokens expire in 60s and are single-use; `boundDeviceId` is strictly enforced on `/handshake` (`/exchange`) (`403 DEVICE_MISMATCH`), never on web login.
