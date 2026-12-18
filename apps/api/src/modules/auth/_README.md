# Auth Module (`apps/api/src/modules/auth/`)

- **Responsibility:** Student & teacher registration, web login (no device lock), profile retrieval, and password reset flow.
- **Owned Tables:** `users`, `passwordResets`.
- **Routes:** `POST /register/student`, `POST /register/teacher`, `POST /login`, `GET /me`, `POST /forgot-password`, `POST /reset-password`.
- **Exports:** `authRoutes` (`index.ts`).
- **Invariants:** Teachers start as `pending_approval` and cannot log in until activated; web login never binds `boundDeviceId`.
