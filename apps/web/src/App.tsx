import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, RequireRole } from './core/auth';
import { I18nProvider } from './core/i18n';
import { ThemeProvider } from './core/theme';
import { AppLayout } from './layouts/AppLayout';
import { PublicLayout } from './layouts/PublicLayout';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterStudentPage,
  RegisterTeacherPage,
  ResetPasswordPage,
} from './modules/auth';
import {
  CourseDetailPage,
  CoursesPage,
  LandingPage,
  VerifyCertificatePage,
} from './modules/catalog';
import {
  ExamTakePage,
  GroupLearningPage,
  MySubscriptionsPage,
  PaymentCheckoutPage,
  StudentDashboardPage,
  StudentSupportPage,
} from './modules/student';
import {
  TeacherCommsPage,
  TeacherDashboardPage,
  TeacherGroupStudioPage,
} from './modules/teacher';
import {
  AdminCatalogPage,
  AdminFinancePage,
  AdminOverviewPage,
  AdminPaymentsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminSupportPage,
  AdminUsersPage,
} from './modules/admin';

function AppRoutes() {
  return (
    <Routes>
      {/* Public & Auth Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/:courseId" element={<CourseDetailPage />} />
        <Route path="/verify" element={<VerifyCertificatePage />} />
        <Route path="/verify/:code" element={<VerifyCertificatePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterStudentPage />} />
        <Route path="/register/teacher" element={<RegisterTeacherPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Student Portal */}
      <Route
        path="/student"
        element={
          <RequireRole roles={['student']}>
            <AppLayout />
          </RequireRole>
        }
      >
        <Route index element={<StudentDashboardPage />} />
        <Route path="courses" element={<StudentDashboardPage />} />
        <Route path="groups/:groupId" element={<GroupLearningPage />} />
        <Route path="checkout/:groupId" element={<PaymentCheckoutPage />} />
        <Route path="subscriptions" element={<MySubscriptionsPage />} />
        <Route path="exams/:examId" element={<ExamTakePage />} />
        <Route path="support" element={<StudentSupportPage />} />
        <Route path="certificates" element={<VerifyCertificatePage />} />
        <Route path="assignments" element={<StudentDashboardPage />} />
        <Route path="*" element={<Navigate to="/student" replace />} />
      </Route>

      {/* Teacher Portal */}
      <Route
        path="/teacher"
        element={
          <RequireRole roles={['teacher']}>
            <AppLayout />
          </RequireRole>
        }
      >
        <Route index element={<TeacherDashboardPage />} />
        <Route path="courses" element={<TeacherDashboardPage />} />
        <Route path="groups" element={<TeacherDashboardPage />} />
        <Route path="groups/:groupId" element={<TeacherGroupStudioPage />} />
        <Route path="assignments" element={<TeacherDashboardPage />} />
        <Route path="students" element={<TeacherDashboardPage />} />
        <Route path="comms" element={<TeacherCommsPage />} />
        <Route path="*" element={<Navigate to="/teacher" replace />} />
      </Route>

      {/* Admin & Supervisor Portal */}
      <Route
        path="/admin"
        element={
          <RequireRole roles={['admin', 'supervisor']}>
            <AppLayout />
          </RequireRole>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="users" element={<AdminUsersPage defaultTab="students" />} />
        <Route path="teachers" element={<AdminUsersPage defaultTab="teachers" />} />
        <Route path="courses" element={<AdminCatalogPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route
          path="finance"
          element={
            <RequireRole roles={['admin']}>
              <AdminFinancePage />
            </RequireRole>
          }
        />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="support" element={<AdminSupportPage />} />
        <Route
          path="settings"
          element={
            <RequireRole roles={['admin']}>
              <AdminSettingsPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
