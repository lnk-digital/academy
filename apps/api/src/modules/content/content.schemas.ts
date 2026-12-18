import { z } from 'zod';

export const contentUploadUrlSchema = z.object({
  kind: z.enum(['thumbnail', 'video', 'attachment']),
  groupId: z.string().trim().min(1, 'المجموعة مطلوبة'),
  fileName: z.string().trim().min(1, 'اسم الملف مطلوب'),
});

export const lectureCreateSchema = z.object({
  groupId: z.string().trim().min(1, 'المجموعة مطلوبة'),
  title: z.string().trim().min(2, 'عنوان المحاضرة مطلوب'),
  description: z.string().trim().nullable().optional(),
  thumbnailKey: z.string().trim().min(1).nullable().optional(),
  videoKey: z.string().trim().min(1).nullable().optional(),
  isFree: z.boolean().default(false),
  scheduledAt: z.number().int().positive().nullable().optional(),
  sortOrder: z.number().int().default(0),
});

export const lectureUpdateSchema = lectureCreateSchema.omit({ groupId: true }).partial();

export const attachmentCreateSchema = z.object({
  lectureId: z.string().trim().min(1, 'المحاضرة مطلوبة'),
  title: z.string().trim().min(2, 'عنوان المرفق مطلوب'),
  fileKey: z.string().trim().min(1, 'مسار الملف مطلوب'),
  isFree: z.boolean().default(false),
});

export const attachmentUpdateSchema = attachmentCreateSchema.omit({ lectureId: true }).partial();

export const announcementCreateSchema = z.object({
  body: z.string().trim().min(2, 'نص الإعلان مطلوب'),
});

export const privateNoteCreateSchema = z.object({
  note: z.string().trim().min(1, 'نص الملاحظة مطلوب'),
});

export const studentNoteUpsertSchema = z.object({
  note: z.string().trim().min(1, 'نص الملاحظة مطلوب'),
});

export const groupStudentActionSchema = z.object({
  studentId: z.string().trim().min(1, 'الطالب مطلوب'),
  action: z.enum(['add', 'remove']),
  durationDays: z.number().int().positive().nullable().optional(),
});
