import { z } from 'zod';

export const payoutRuleCreateSchema = z.object({
  teacherId: z.string().trim().min(1, 'المعلم مطلوب'),
  groupId: z.string().trim().min(1, 'المجموعة مطلوبة'),
  model: z.enum(['percentage', 'per_student', 'per_lecture']),
  value: z.number().int().min(0, 'القيمة يجب أن تكون موجبة'),
});

export const payoutRuleUpdateSchema = payoutRuleCreateSchema.partial();

export const calculatePayoutsSchema = z.object({
  periodLabel: z.string().trim().min(2, 'اسم الفترة مطلوب'),
  teacherId: z.string().trim().min(1).optional(),
  from: z.number().int().positive().optional(),
  to: z.number().int().positive().optional(),
});

export const updatePayoutSchema = z.object({
  manualAdjustment: z.number().int().optional(),
  adjustmentNote: z.string().trim().nullable().optional(),
  status: z.enum(['pending', 'paid']).optional(),
});

export const expenseCreateSchema = z.object({
  title: z.string().trim().min(2, 'عنوان المصروف مطلوب'),
  category: z.string().trim().min(2, 'فئة المصروف مطلوبة'),
  amount: z.number().int().positive('المبلغ يجب أن يكون أكبر من صفر'),
  expenseDate: z.number().int().positive(),
  note: z.string().trim().nullable().optional(),
});

export const expenseUpdateSchema = expenseCreateSchema.partial();

export const backupCreateSchema = z.object({
  label: z.string().trim().min(2, 'وصف النسخة الاحتياطية مطلوب').optional(),
});
