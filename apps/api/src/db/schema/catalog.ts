import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  parentId: text('parent_id'),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  imageKey: text('image_key'),
  sortOrder: integer('sort_order').notNull().default(0),
  attributes: text('attributes', { mode: 'json' }).$type<Record<string, unknown> | null>(),
});

export const courses = sqliteTable('courses', {
  id: text('id').primaryKey(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  descriptionAr: text('description_ar'),
  descriptionEn: text('description_en'),
  imageKey: text('image_key'),
  placementTestRequired: integer('placement_test_required', { mode: 'boolean' })
    .notNull()
    .default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  attributes: text('attributes', { mode: 'json' }).$type<Record<string, unknown> | null>(),
});

export const groups = sqliteTable('groups', {
  id: text('id').primaryKey(),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  teacherId: text('teacher_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  title: text('title').notNull(),
  imageKey: text('image_key'),
  capacity: integer('capacity'),
  billingModel: text('billing_model', { enum: ['monthly', 'one_time', 'free'] })
    .notNull()
    .default('monthly'),
  price: integer('price').notNull().default(0),
  chatLink: text('chat_link'),
  chatLinkType: text('chat_link_type', { enum: ['whatsapp', 'telegram'] }),
  isApproved: integer('is_approved', { mode: 'boolean' }).notNull().default(false),
  attributes: text('attributes', { mode: 'json' }).$type<Record<string, unknown> | null>(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});
