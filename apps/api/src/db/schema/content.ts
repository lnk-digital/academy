import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { groups } from './catalog';
import { users } from './users';

export const lectures = sqliteTable('lectures', {
  id: text('id').primaryKey(),
  groupId: text('group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  thumbnailKey: text('thumbnail_key'),
  videoKey: text('video_key'),
  isFree: integer('is_free', { mode: 'boolean' }).notNull().default(false),
  scheduledAt: integer('scheduled_at', { mode: 'timestamp_ms' }),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const attachments = sqliteTable('attachments', {
  id: text('id').primaryKey(),
  lectureId: text('lecture_id')
    .notNull()
    .references(() => lectures.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  fileKey: text('file_key').notNull(),
  isFree: integer('is_free', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const announcements = sqliteTable('announcements', {
  id: text('id').primaryKey(),
  groupId: text('group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  authorId: text('author_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const privateNotes = sqliteTable('private_notes', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  groupId: text('group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  authorId: text('author_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  note: text('note').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const studentNotes = sqliteTable('student_notes', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  lectureId: text('lecture_id')
    .notNull()
    .references(() => lectures.id, { onDelete: 'cascade' }),
  note: text('note').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});
