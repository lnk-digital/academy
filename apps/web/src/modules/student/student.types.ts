export interface StudentSubscription {
  id: string;
  groupId: string;
  groupTitle: string;
  courseId: string;
  courseTitleAr: string;
  courseTitleEn: string;
  status: 'active' | 'expired' | 'cancelled';
  startsAt: string | number;
  expiresAt: string | number | null;
  hasChatLink: boolean;
  chatLinkType: 'whatsapp' | 'telegram' | null;
  chatLinkViewed: boolean;
  chatLinkViewedAt: string | number | null;
}

export interface StudentPayment {
  id: string;
  groupId: string;
  groupTitle: string;
  amount: number;
  method: 'vodafone_cash' | 'instapay';
  senderNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
  createdAt: string | number;
}

export interface MyEnrollmentsResponse {
  subscriptions: StudentSubscription[];
  payments: StudentPayment[];
}

export interface GroupProgressResponse {
  groupId: string;
  totalLectures: number;
  watchedCount: number;
  completionPercentage: number;
  watchedLectures: Array<{
    id: string;
    title: string;
    sortOrder: number;
    scheduledAt: string | number | null;
    watchedAt: string | number;
  }>;
  remainingLectures: Array<{
    id: string;
    title: string;
    sortOrder: number;
    scheduledAt: string | number | null;
  }>;
}

export interface GroupAnnouncement {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string | number;
}

export interface GroupExamSummary {
  id: string;
  courseId: string;
  groupId: string | null;
  title: string;
  type: 'placement' | 'regular' | 'final';
  passingScore: number;
  scheduledAt: string | number | null;
}

export interface IssuedCertificate {
  id: string;
  studentId: string;
  groupId: string;
  verificationCode: string;
  issuedAt: string | number;
}

export interface ExamQuestionItem {
  id: string;
  examId: string;
  question: string;
  options: string[];
  sortOrder: number;
}

export interface ExamTakeResponse {
  exam: GroupExamSummary;
  questions: ExamQuestionItem[];
}

export interface ExamSubmitResponse {
  attemptId: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  recommendations?: Array<{
    targetGroupId: string;
    groupTitle: string;
    recommendationText: string;
  }>;
}

export interface SupportTicket {
  id: string;
  channel: 'student_support' | 'internal_comm';
  createdBy: string;
  targetRole: string;
  claimedBy: string | null;
  lectureId: string | null;
  subject: string;
  status: 'open' | 'claimed' | 'closed';
  createdAt: string | number;
  updatedAt: string | number;
}

export interface TicketMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string | number;
}
