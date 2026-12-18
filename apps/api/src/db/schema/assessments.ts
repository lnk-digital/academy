import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { courses, groups } from './catalog';
import { lectures } from './content';
import { users } from './users';

export const exams = sqliteTable('exams', {
  id: text('id').primaryKey(),
  courseId: text('course_id')
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  groupId: text('group_id').references(() => groups.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  type: text('type', { enum: ['placement', 'regular', 'final'] }).notNull(),
  passingScore: integer('passing_score').notNull().default(60),
  scheduledAt: integer('scheduled_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const examQuestions = sqliteTable('exam_questions', {
  id: text('id').primaryKey(),
  examId: text('exam_id')
    .notNull()
    .references(() => exams.id, { onDelete: 'cascade' }),
  question: text('question').notNull(),
  options: text('options', { mode: 'json' }).$type<string[]>().notNull(),
  correctOptionIndex: integer('correct_option_index').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const placementRules = sqliteTable('placement_rules', {
  id: text('id').primaryKey(),
  examId: text('exam_id')
    .notNull()
    .references(() => exams.id, { onDelete: 'cascade' }),
  minScore: integer('min_score').notNull(),
  maxScore: integer('max_score').notNull(),
  targetGroupId: text('target_group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  recommendationText: text('recommendation_text').notNull(),
});

export const examAttempts = sqliteTable('exam_attempts', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  examId: text('exam_id')
    .notNull()
    .references(() => exams.id, { onDelete: 'cascade' }),
  score: integer('score').notNull(),
  total: integer('total').notNull(),
  passed: integer('passed', { mode: 'boolean' }).notNull(),
  answers: text('answers', { mode: 'json' }).$type<Record<string, number>>().notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const assignments = sqliteTable('assignments', {
  id: text('id').primaryKey(),
  groupId: text('group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  fileKey: text('file_key'),
  dueAt: integer('due_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const assignmentSubmissions = sqliteTable('assignment_submissions', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id')
    .notNull()
    .references(() => assignments.id, { onDelete: 'cascade' }),
  studentId: text('student_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  fileKey: text('file_key'),
  audioKey: text('audio_key'),
  feedbackText: text('feedback_text'),
  feedbackAudioKey: text('feedback_audio_key'),
  grade: integer('grade'),
  submittedAt: integer('submitted_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
  gradedAt: integer('graded_at', { mode: 'timestamp_ms' }),
});

export const attendance = sqliteTable(
  'attendance',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lectureId: text('lecture_id')
      .notNull()
      .references(() => lectures.id, { onDelete: 'cascade' }),
    groupId: text('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    watchedAt: integer('watched_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex('attendance_student_lecture_idx').on(table.studentId, table.lectureId)]
);

export const certificates = sqliteTable('certificates', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  groupId: text('group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  verificationCode: text('verification_code').notNull().unique(),
  issuedAt: integer('issued_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});
