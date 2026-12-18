import type { SupportedLanguage } from '@config/platform.config';
import { apiFetch, IS_STATIC_MODE } from '../../core/api';

export interface TeacherCourseOption {
  id: string;
  titleAr: string;
  titleEn: string;
}

export interface TeacherGroupSummaryItem {
  id: string;
  courseId: string;
  courseTitleAr: string;
  courseTitleEn: string;
  teacherId: string;
  title: string;
  imageKey: string | null;
  imageUrl: string | null;
  capacity: number | null;
  billingModel: 'monthly' | 'one_time' | 'free';
  price: number;
  chatLink: string | null;
  chatLinkType: 'whatsapp' | 'telegram' | null;
  isApproved: boolean;
  studentCount: number;
  lectureCount: number;
  attendanceRate: number;
  createdAt: string | number;
}

export interface TeacherDashboardSummary {
  activeGroupsCount: number;
  pendingGroupsCount: number;
  totalStudents: number;
  averageAttendanceRate: number;
}

export interface TeacherAttachmentItem {
  id: string;
  lectureId: string;
  title: string;
  fileKey: string;
  isFree: boolean;
}

export interface TeacherLectureItem {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  thumbnailKey: string | null;
  thumbnailUrl: string | null;
  videoKey: string | null;
  isFree: boolean;
  scheduledAt: string | number | null;
  sortOrder: number;
  attachments: TeacherAttachmentItem[];
  attendanceCount: number;
}

export interface TeacherGroupMeta {
  id: string;
  courseId: string;
  title: string;
  billingModel: 'monthly' | 'one_time' | 'free';
  isApproved: boolean;
  capacity: number | null;
}

export interface TeacherGroupStudentRow {
  studentId: string;
  name: string;
  email: string;
  phone: string | null;
  status: 'active' | 'expired' | 'cancelled';
  startsAt: string | number;
  expiresAt: string | number | null;
  attendedLectureIds: string[];
  attendedCount: number;
  totalLectures: number;
  progressPercent: number;
  privateNotesCount: number;
}

export interface TeacherPrivateNote {
  id: string;
  note: string;
  authorId: string;
  authorName: string;
  createdAt: string | number;
}

export interface TeacherExamItem {
  id: string;
  courseId: string;
  groupId: string | null;
  title: string;
  type: 'placement' | 'regular' | 'final';
  passingScore: number;
  scheduledAt: string | number | null;
}

export interface TeacherExamQuestion {
  id: string;
  examId: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  sortOrder: number;
}

export interface TeacherPlacementRule {
  id: string;
  examId: string;
  minScore: number;
  maxScore: number;
  targetGroupId: string;
  recommendationText: string;
}

export interface TeacherAnnouncement {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string | number;
}

export interface TeacherAssignment {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  fileKey: string | null;
  dueAt: string | number | null;
  createdAt: string | number;
}

export interface TeacherAssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  fileKey: string | null;
  fileUrl: string | null;
  audioKey: string | null;
  audioUrl: string | null;
  feedbackText: string | null;
  feedbackAudioKey: string | null;
  feedbackAudioUrl: string | null;
  grade: number | null;
  submittedAt: string | number;
  gradedAt: string | number | null;
}

export interface InternalCommTicket {
  id: string;
  channel: 'student_support' | 'internal_comm';
  targetRole: 'admin' | 'supervisor';
  subject: string;
  status: 'open' | 'claimed' | 'closed';
  createdAt: string | number;
  updatedAt: string | number;
}

export interface InternalCommMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string | number;
}

export async function uploadFileToR2(params: {
  groupId: string;
  kind: 'thumbnail' | 'video' | 'attachment';
  file: File;
  lang: SupportedLanguage;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const { groupId, kind, file, lang, onProgress } = params;

  const { uploadUrl, key } = await apiFetch<{ uploadUrl: string; key: string }>(
    '/api/content/upload-url',
    {
      method: 'POST',
      body: {
        kind,
        groupId,
        fileName: file.name,
      },
      lang,
    }
  );

  if (IS_STATIC_MODE) {
    onProgress?.(100);
    return key;
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    if (file.type) {
      xhr.setRequestHeader('Content-Type', file.type);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(
          new Error(
            lang === 'ar'
              ? 'تعذر رفع الملف، يرجى المحاولة مرة أخرى.'
              : 'Failed to upload file. Please try again.'
          )
        );
      }
    };
    xhr.onerror = () => {
      reject(
        new Error(
          lang === 'ar'
            ? 'تعذر الاتصال بخدمة التخزين أثناء رفع الملف.'
            : 'Network error while uploading file.'
        )
      );
    };
    xhr.send(file);
  });

  return key;
}
