# Catalog Module (`apps/web/src/modules/catalog/`)

- **Responsibility:** Public landing page, filterable course catalog, course & syllabus details, and public certificate verification.
- **Endpoints:** `GET /api/catalog/landing`, `GET /api/catalog/courses/:id`, `GET /api/assessments/certificates/verify/:code`, `POST /api/player/launch`, `GET /api/content/attachments/:id/download`.
- **Exports:** `LandingPage`, `CoursesPage`, `CourseDetailPage`, `VerifyCertificatePage`.
- **Key Invariants:** Uses `taxonomyConfig` for dynamic labels; image-first Warm Stone & terracotta editorial UX; zero developer-facing text.
