# Admin & Supervisor Control Panel (`apps/web/src/modules/admin`)

- **Responsibility:** Operational control panel for Admins and Supervisors (`AdminOverviewPage`, `AdminUsersPage`, `AdminCatalogPage`, `AdminPaymentsPage`, `AdminFinancePage`, `AdminSupportPage`, `AdminReportsPage`, `AdminSettingsPage`).
- **Exports:** All 8 admin pages via `index.ts`.
- **Dependencies:** `core/api`, `core/auth`, `core/i18n`, `components/ui`.
- **Invariants:** Supervisors only access sections allowed by `supervisorPermissions` and never see Finance or Operational Site Settings; zero developer-facing text or AI-fluff titles.
