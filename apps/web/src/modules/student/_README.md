# Student Module (`apps/web/src/modules/student/`)

- **Responsibility:** Student dashboard, group learning workspace (lectures, LNK Player launch, attachments, notes, announcements, one-time chat link, progress, exams, certificates), checkout, subscriptions, MCQ exam runner, and support tickets.
- **Endpoints:** `/api/enrollments/*`, `/api/player/launch`, `/api/content/*`, `/api/assessments/*`, `/api/support/tickets*`.
- **Exports:** `StudentDashboardPage`, `GroupLearningPage`, `PaymentCheckoutPage`, `MySubscriptionsPage`, `ExamTakePage`, `StudentSupportPage`.
- **Key Invariants:** Zero developer-facing text; Warm Stone & terracotta editorial UX; one-time chat link hidden if unconfigured or already viewed.
