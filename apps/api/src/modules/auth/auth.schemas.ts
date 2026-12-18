import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().email('البريد الإلكتروني غير صالح');
const passwordSchema = z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل');

export const registerStudentSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(2, 'الاسم مطلوب'),
  phone: z.string().trim().min(6, 'رقم الهاتف غير صالح').optional(),
  whatsapp: z.string().trim().min(6, 'رقم الواتساب غير صالح').optional(),
});

export const registerTeacherSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(2, 'الاسم مطلوب'),
  phone: z.string().trim().min(6, 'رقم الهاتف غير صالح').optional(),
  whatsapp: z.string().trim().min(6, 'رقم الواتساب غير صالح').optional(),
  teacherProfile: z.object({
    job: z.string().trim().min(2, 'المسمى الوظيفي مطلوب'),
    specialty: z.string().trim().min(2, 'التخصص مطلوب'),
    subjects: z.union([z.array(z.string().trim().min(1)), z.string().trim().min(1)]),
    bio: z.string().trim().min(10, 'النبذة التعريفية قصيرة جداً').optional(),
    yearsOfExperience: z.number().int().min(0).optional(),
  }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'كلمة المرور مطلوبة'),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'رمز الاستعادة غير صالح'),
  newPassword: passwordSchema,
});
