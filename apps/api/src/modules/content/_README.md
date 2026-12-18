# Content Module (`apps/api/src/modules/content/`)

- **Responsibility:** R2 media upload URLs, lectures & attachments CRUD, gated attachment downloads, group announcements, staff-only private notes, student lecture notes, and teacher student-roster adjustments.
- **Owned Tables:** `lectures`, `attachments`, `announcements`, `privateNotes`, `studentNotes` (reads/updates `subscriptions`, creates `notifications`, writes `auditLogs`).
- **Routes:** `/upload-url`, `/lectures`, `/attachments`, `/attachments/:id/download`, `/groups/:groupId/announcements`, `/groups/:groupId/students/:studentId/private-notes`, `/lectures/:lectureId/my-note`, `/groups/:groupId/students`.
- **Exports:** `contentRoutes` (`index.ts`).
- **Invariants:** `privateNotes` strictly returns `403` for students; teacher `POST /groups/:groupId/students` always logs an `enrollment` audit entry.
