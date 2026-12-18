import { z } from 'zod';

export const examCreateSchema = z.object({
  courseId: z.string().trim().min(1, 'الكورس مطلوب'),
  groupId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(2, 'عنوان الاختبار مطلوب'),
  type: z.enum(['placement', 'regular', 'final']),
  passingScore: z.number().int().min(0).max(100).default(60),
  scheduledAt: z.number().int().positive().nullable().optional(),
});

export const examUpdateSchema = examCreateSchema.partial();

export const questionCreateSchema = z.object({
  question: z.string().trim().min(2, 'نص السؤال مطلوب'),
  options: z.array(z.string().trim().min(1)).min(2, 'يجب إضافة خيارين على الأقل'),
  correctOptionIndex: z.number().int().min(0),
  sortOrder: z.number().int().default(0),
});

export const questionUpdateSchema = questionCreateSchema.partial();

export const placementRuleCreateSchema = z.object({
  minScore: z.number().int().min(0).max(100),
  maxScore: z.number().int().min(0).max(100),
  targetGroupId: z.string().trim().min(1, 'المجموعة المستهدفة مطلوبة'),
  recommendationText: z.string().trim().min(2, 'نص التوصية مطلوب'),
});

export const examSubmitSchema = z.object({
  answers: z.record(z.number().int().min(0)),
});

export const assignmentCreateSchema = z.object({
  groupId: z.string().trim().min(1, 'المجموعة مطلوبة'),
  title: z.string().trim().min(2, 'عنوان الواجب مطلوب'),
  description: z.string().trim().nullable().optional(),
  fileKey: z.string().trim().min(1).nullable().optional(),
  dueAt: z.number().int().positive().nullable().optional(),
});

export const assignmentUploadUrlSchema = z.object({
  kind: z.enum(['file', 'audio']).default('file'),
  fileName: z.string().trim().min(1, 'اسم الملف مطلوب'),
});

export const assignmentSubmitSchema = z.object({
  fileKey: z.string().trim().min(1).nullable().optional(),
  audioKey: z.string().trim().min(1).nullable().optional(),
});

export const assignmentGradeSchema = z.object({
  grade: z.number().int().min(0).max(100),
  feedbackText: z.string().trim().nullable().optional(),
  feedbackAudioKey: z.string().trim().min(1).nullable().optional(),
});
