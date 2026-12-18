import type { SupervisorPermissions, TeacherProfile, UserRole, UserStatus } from '../../core/auth';

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  summary: string;
  category: 'enrollment' | 'payment' | 'user' | 'content' | 'system';
  createdAt: string | number;
}

export interface AdminOverviewData {
  counts: {
    activeStudents: number;
    pendingPayments: number;
    pendingTeachers: number;
    openTickets: number;
  };
  recentLogs: AuditLogItem[];
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  role: UserRole;
  status: UserStatus;
  teacherProfile: TeacherProfile | null;
  boundDeviceId: string | null;
  supervisorPermissions: SupervisorPermissions | null;
  createdAt: string | number;
}

export interface AdminCategoryRow {
  id: string;
  parentId: string | null;
  nameAr: string;
  nameEn: string;
  imageKey: string | null;
  sortOrder: number;
}

export interface AdminCourseRow {
  id: string;
  categoryId: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  imageKey: string | null;
  placementTestRequired: boolean;
  sortOrder: number;
}

export interface AdminGroupRow {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  imageKey: string | null;
  capacity: number | null;
  billingModel: 'monthly' | 'one_time' | 'free';
  price: number;
  chatLink: string | null;
  chatLinkType: 'whatsapp' | 'telegram' | null;
  isApproved: boolean;
  attributes: Record<string, unknown> | null;
}

export interface AdminEventRow {
  id: string;
  title: string;
  description: string | null;
  imageKey: string | null;
  eventDate: string | number;
}

export interface AdminPaymentRow {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string | null;
  studentWhatsapp: string | null;
  groupId: string;
  groupTitle: string;
  amount: number;
  method: 'vodafone_cash' | 'instapay';
  senderNumber: string;
  receiptKey: string;
  receiptUrl: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
  createdAt: string | number;
}

export interface AdminSubscriptionRow {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  groupId: string;
  groupTitle: string;
  status: 'active' | 'expired' | 'cancelled';
  startsAt: string | number;
  expiresAt: string | number | null;
}

export interface AdminCouponRow {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | number | null;
  isActive: boolean;
}

export interface AdminGrantRow {
  id: string;
  studentId: string;
  groupId: string;
  grantedBy: string;
  note: string | null;
  createdAt: string | number;
}

export interface FinanceSummaryData {
  totalRevenue: number;
  totalPayouts: number;
  totalExpenses: number;
  netProfit: number;
  paymentsCount: number;
}

export interface PayoutRuleRow {
  id: string;
  teacherId: string;
  groupId: string | null;
  ruleType: 'percentage' | 'per_student' | 'per_lecture';
  value: number;
}

export interface PayoutRow {
  id: string;
  teacherId: string;
  periodStart: string | number;
  periodEnd: string | number;
  calculatedAmount: number;
  manualAdjustment: number;
  adjustmentNote: string | null;
  status: 'pending' | 'paid';
  paidAt: string | number | null;
}

export interface ExpenseRow {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string | number;
  note: string | null;
}

export interface BackupRow {
  key: string;
  size: number;
  uploadedAt: string;
}

export interface SupportTicketRow {
  id: string;
  channel: 'student_support' | 'internal_comm';
  targetRole: 'admin' | 'supervisor';
  subject: string;
  status: 'open' | 'claimed' | 'closed';
  createdBy: string;
  claimedBy: string | null;
  createdAt: string | number;
  updatedAt: string | number;
}

export interface SupportMessageRow {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string | number;
}

export interface OperationalReportData {
  period: 'daily' | 'weekly';
  newStudentsCount: number;
  revenue: number;
  pendingPaymentsCount: number;
  teacherRosterChanges: AuditLogItem[];
  inactiveStudentDays: number;
  idleGroupDays: number;
  inactiveStudents: Array<{ studentId: string; name: string; email: string }>;
  idleGroups: Array<{ id: string; title: string }>;
}

export interface OperationalSettingsData {
  heroTitleAr?: string;
  heroTitleEn?: string;
  heroSubtitleAr?: string;
  heroSubtitleEn?: string;
  heroImageKey?: string | null;
  vodafoneCashNumber?: string;
  instapayAccount?: string;
  inactiveStudentDays?: number;
  idleGroupDays?: number;
  maintenanceMode?: boolean;
}
