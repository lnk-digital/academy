# Assessments Module (`apps/api/src/modules/assessments/`)

- **Responsibility:** MCQ exams (`placement`, `regular`, `final`), auto-grading, placement rules, optional assignments, attendance progress, and certificates.
- **Owned Tables:** `exams`, `examQuestions`, `placementRules`, `examAttempts`, `assignments`, `assignmentSubmissions`, `attendance`, `certificates`.
- **Routes:** `/exams`, `/exams/:id/take`, `/exams/:id/submit`, `/assignments`, `/groups/:groupId/progress`, `/groups/:groupId/certificate`, `/certificates/verify/:code`.
- **Exports:** `assessmentsRoutes` (`index.ts`).
- **Invariants:** `correctOptionIndex` is stripped on `/take`; certificates require 100% lecture attendance and passing any group `final` exam.
