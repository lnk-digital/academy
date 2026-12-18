import { z } from 'zod';

export const createStudentTicketSchema = z.object({
  subject: z.string().trim().min(3, 'عنوان التذكرة مطلوب'),
  body: z.string().trim().min(2, 'تفاصيل الرسالة مطلوبة'),
  lectureId: z.string().trim().min(1).nullable().optional(),
  targetRole: z.enum(['admin', 'supervisor']).default('supervisor'),
});

export const createInternalCommSchema = z.object({
  subject: z.string().trim().min(3, 'الموضوع مطلوب'),
  body: z.string().trim().min(2, 'نص الرسالة مطلوب'),
  targetRole: z.enum(['admin', 'supervisor']).default('admin'),
});

export const ticketMessageSchema = z.object({
  body: z.string().trim().min(1, 'نص الرد مطلوب'),
});

export const fcmTokenSchema = z.object({
  token: z.string().trim().min(10, 'رمز الإشعارات غير صالح'),
});
