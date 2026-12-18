import { z } from 'zod';

export const receiptUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1, 'اسم الملف مطلوب'),
  contentType: z.string().trim().min(1).optional(),
});

export const submitPaymentSchema = z.object({
  groupId: z.string().trim().min(1, 'المجموعة مطلوبة'),
  method: z.enum(['vodafone_cash', 'instapay']),
  senderNumber: z.string().trim().min(4, 'رقم المحول مطلوب'),
  receiptKey: z.string().trim().min(3, 'صورة الإيصال مطلوبة'),
  couponCode: z.string().trim().min(1).optional(),
});

export const reviewPaymentSchema = z
  .object({
    action: z.enum(['approve', 'reject']),
    rejectionReason: z.string().trim().optional(),
  })
  .refine(
    (data) => data.action === 'approve' || (data.rejectionReason && data.rejectionReason.length >= 3),
    {
      message: 'يرجى كتابة سبب الرفض',
      path: ['rejectionReason'],
    }
  );

export const subscriptionStatusSchema = z.object({
  status: z.enum(['active', 'cancelled']),
});

export const moveSubscriptionSchema = z.object({
  targetGroupId: z.string().trim().min(1, 'المجموعة المستهدفة مطلوبة'),
});

export const bulkExtendGroupSchema = z.object({
  days: z.number().int().min(1, 'عدد الأيام يجب أن يكون 1 على الأقل').max(365),
});

const couponBaseSchema = z.object({
  code: z.string().trim().toUpperCase().min(2, 'كود الخصم مطلوب'),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().int().positive('قيمة الخصم يجب أن تكون أكبر من صفر'),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const couponCreateSchema = couponBaseSchema.refine(
  (data) => data.discountType !== 'percentage' || data.discountValue <= 100,
  { message: 'نسبة الخصم لا يمكن أن تتجاوز 100%', path: ['discountValue'] }
);

export const couponUpdateSchema = couponBaseSchema.partial().refine(
  (data) =>
    data.discountType !== 'percentage' ||
    data.discountValue === undefined ||
    data.discountValue <= 100,
  { message: 'نسبة الخصم لا يمكن أن تتجاوز 100%', path: ['discountValue'] }
);

export const grantCreateSchema = z.object({
  studentId: z.string().trim().min(1, 'الطالب مطلوب'),
  groupId: z.string().trim().min(1, 'المجموعة مطلوبة'),
  note: z.string().trim().optional(),
  durationDays: z.number().int().positive().nullable().optional(),
});
