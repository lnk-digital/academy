# Teacher Studio Module (`apps/web/src/modules/teacher`)

- **Responsibility:** Teacher Studio overview (`TeacherDashboardPage`), tabbed group studio (`TeacherGroupStudioPage` for lectures/R2 uploads, students/attendance/private notes, MCQ exams/placement rules, announcements, and feature-flagged assignments), and internal communications with management (`TeacherCommsPage`).
- **Exports:** `TeacherDashboardPage`, `TeacherGroupStudioPage`, `TeacherCommsPage`.
- **Dependencies:** `core/api`, `core/i18n`, `components/ui`, `@config/features.config`.
- **Invariants:** Zero financial/payout data or developer-facing text in UI; R2 uploads use signed PUT URLs via `/api/content/upload-url`; assignments tab renders only when `featuresConfig.assignments === true`.
