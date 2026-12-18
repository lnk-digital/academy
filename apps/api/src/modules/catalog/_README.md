# Catalog Module (`apps/api/src/modules/catalog/`)

- **Responsibility:** Public landing/course syllabus browsing, admin/supervisor CRUD for categories/courses/groups, and teacher group requests.
- **Owned Tables:** `categories`, `courses`, `groups` (reads `siteSettings`, `lectures`, `attachments`, `users`).
- **Routes:** `GET /landing`, `GET /courses/:id`, admin CRUD (`/categories`, `/courses`, `/groups`), `POST /teacher/groups`.
- **Exports:** `catalogRoutes` (`index.ts`).
- **Invariants:** Public endpoints never expose `videoKey`, `fileKey`, or `chatLink`; teacher-submitted groups always default to `isApproved: false`.
