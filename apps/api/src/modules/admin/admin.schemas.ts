import { z } from 'zod';

export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('البريد الإلكتروني غير صالح'),
  password: z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
  name: z.string().trim().min(2, 'الاسم مطلوب'),
  phone: z.string().trim().nullable().optional(),
  whatsapp: z.string().trim().nullable().optional(),
  role: z.enum(['student', 'teacher', 'supervisor', 'admin']),
  status: z.enum(['active', 'pending_approval', 'suspended']).default('active'),
  supervisorPermissions: z
    .object({
      canApprovePayments: z.boolean().optional(),
      canManageUsers: z.boolean().optional(),
      canManageContent: z.boolean().optional(),
      canHandleSupport: z.boolean().optional(),
      canViewFinance: z.boolean().optional(),
    })
    .nullable()
    .optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().nullable().optional(),
  whatsapp: z.string().trim().nullable().optional(),
  role: z.enum(['student', 'teacher', 'supervisor', 'admin']).optional(),
  status: z.enum(['active', 'pending_approval', 'suspended']).optional(),
});

export const teacherApprovalSchema = z.object({
  action: z.enum(['approve', 'reject']),
});

export const supervisorPermissionsSchema = z.object({
  canApprovePayments: z.boolean().optional(),
  canManageUsers: z.boolean().optional(),
  canManageContent: z.boolean().optional(),
  canHandleSupport: z.boolean().optional(),
  canViewFinance: z.boolean().optional(),
});

export const unbindDeviceSchema = z.object({
  reason: z.string().trim().optional(),
});

export const operationalSettingsSchema = z.object({
  heroTitleAr: z.string().trim().optional(),
  heroTitleEn: z.string().trim().optional(),
  heroSubtitleAr: z.string().trim().optional(),
  heroSubtitleEn: z.string().trim().optional(),
  heroImageKey: z.string().trim().nullable().optional(),
  vodafoneCashNumber: z.string().trim().nullable().optional(),
  instapayAddress: z.string().trim().nullable().optional(),
  inactiveStudentDays: z.number().int().min(1).max(365).optional(),
  idleGroupDays: z.number().int().min(1).max(365).optional(),
  maintenanceMode: z.boolean().optional(),
});

export const eventCreateSchema = z.object({
  title: z.string().trim().min(2, 'عنوان الفعالية مطلوب'),
  description: z.string().trim().nullable().optional(),
  imageKey: z.string().trim().min(1).nullable().optional(),
  eventDate: z.number().int().positive('تاريخ الفعالية مطلوب'),
});

export const eventUpdateSchema = eventCreateSchema.partial();
