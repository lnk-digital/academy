import { z } from 'zod';

const billingModelSchema = z.enum(['monthly', 'one_time', 'free']);
const chatLinkTypeSchema = z.enum(['whatsapp', 'telegram']);

export const categoryCreateSchema = z.object({
  parentId: z.string().trim().min(1).nullable().optional(),
  nameAr: z.string().trim().min(2, 'الاسم بالعربية مطلوب'),
  nameEn: z.string().trim().min(2, 'الاسم بالإنجليزية مطلوب'),
  imageKey: z.string().trim().min(1).nullable().optional(),
  sortOrder: z.number().int().default(0),
  attributes: z.record(z.unknown()).nullable().optional(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const courseCreateSchema = z.object({
  categoryId: z.string().trim().min(1, 'التصنيف مطلوب'),
  titleAr: z.string().trim().min(2, 'عنوان الكورس بالعربية مطلوب'),
  titleEn: z.string().trim().min(2, 'عنوان الكورس بالإنجليزية مطلوب'),
  descriptionAr: z.string().trim().nullable().optional(),
  descriptionEn: z.string().trim().nullable().optional(),
  imageKey: z.string().trim().min(1).nullable().optional(),
  placementTestRequired: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  attributes: z.record(z.unknown()).nullable().optional(),
});

export const courseUpdateSchema = courseCreateSchema.partial();

export const groupCreateSchema = z.object({
  courseId: z.string().trim().min(1, 'الكورس مطلوب'),
  teacherId: z.string().trim().min(1, 'المعلم مطلوب'),
  title: z.string().trim().min(2, 'اسم المجموعة مطلوب'),
  imageKey: z.string().trim().min(1).nullable().optional(),
  capacity: z.number().int().positive().nullable().optional(),
  billingModel: billingModelSchema.default('monthly'),
  price: z.number().int().min(0).default(0),
  chatLink: z.string().trim().url('رابط المجموعة غير صالح').nullable().optional(),
  chatLinkType: chatLinkTypeSchema.nullable().optional(),
  isApproved: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  attributes: z.record(z.unknown()).nullable().optional(),
});

export const groupUpdateSchema = groupCreateSchema.partial();

export const teacherGroupRequestSchema = z.object({
  id: z.string().trim().min(1).optional(),
  courseId: z.string().trim().min(1, 'الكورس مطلوب'),
  title: z.string().trim().min(2, 'اسم المجموعة مطلوب'),
  imageKey: z.string().trim().min(1).nullable().optional(),
  capacity: z.number().int().positive().nullable().optional(),
  billingModel: billingModelSchema.default('monthly'),
  price: z.number().int().min(0).default(0),
  chatLink: z.string().trim().url('رابط المجموعة غير صالح').nullable().optional(),
  chatLinkType: chatLinkTypeSchema.nullable().optional(),
  sortOrder: z.number().int().default(0),
  attributes: z.record(z.unknown()).nullable().optional(),
});
