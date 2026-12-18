# Auth Module (`apps/web/src/modules/auth`)

- **Responsibility:** Student & teacher registration, sign-in, and password recovery pages.
- **Endpoints:** `/api/auth/login`, `/api/auth/register/student`, `/api/auth/register/teacher`, `/api/auth/forgot-password`, `/api/auth/reset-password`.
- **Dependencies:** `core/api`, `core/auth`, `core/i18n`, `components/ui`.
- **Invariants:** Teacher sign-ups remain `pending_approval` and show a confirmation screen rather than auto-logging in.
