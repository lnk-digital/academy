import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { groups } from './catalog';
import { users } from './users';

export const teacherPayoutRules = sqliteTable('teacher_payout_rules', {
  id: text('id').primaryKey(),
  teacherId: text('teacher_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  groupId: text('group_id')
    .notNull()
    .references(() => groups.id, { onDelete: 'cascade' }),
  model: text('model', { enum: ['percentage', 'per_student', 'per_lecture'] }).notNull(),
  value: integer('value').notNull(),
});

export const teacherPayouts = sqliteTable('teacher_payouts', {
  id: text('id').primaryKey(),
  teacherId: text('teacher_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  periodLabel: text('period_label').notNull(),
  calculatedAmount: integer('calculated_amount').notNull(),
  manualAdjustment: integer('manual_adjustment').notNull().default(0),
  adjustmentNote: text('adjustment_note'),
  status: text('status', { enum: ['pending', 'paid'] })
    .notNull()
    .default('pending'),
  paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
});

export const expenses = sqliteTable('expenses', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  amount: integer('amount').notNull(),
  expenseDate: integer('expense_date', { mode: 'timestamp_ms' }).notNull(),
  note: text('note'),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
});

export const backups = sqliteTable('backups', {
  id: text('id').primaryKey(),
  fileKey: text('file_key').notNull(),
  label: text('label').notNull(),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});
