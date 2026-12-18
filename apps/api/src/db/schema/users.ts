import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export interface TeacherProfile {
  job?: string;
  specialty?: string;
  subjects?: string[] | string;
  bio?: string;
  bioAr?: string;
  bioEn?: string;
  avatarKey?: string;
  yearsOfExperience?: number;
}

export interface SupervisorPermissions {
  canApprovePayments?: boolean;
  canManageUsers?: boolean;
  canManageContent?: boolean;
  canHandleSupport?: boolean;
  canViewFinance?: boolean;
}

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  whatsapp: text('whatsapp'),
  role: text('role', { enum: ['student', 'teacher', 'supervisor', 'admin'] })
    .notNull()
    .default('student'),
  status: text('status', { enum: ['active', 'pending_approval', 'suspended'] })
    .notNull()
    .default('active'),
  teacherProfile: text('teacher_profile', { mode: 'json' }).$type<TeacherProfile | null>(),
  boundDeviceId: text('bound_device_id'),
  supervisorPermissions: text('supervisor_permissions', {
    mode: 'json',
  }).$type<SupervisorPermissions | null>(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const passwordResets = sqliteTable('password_resets', {
  token: text('token').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  usedAt: integer('used_at', { mode: 'timestamp_ms' }),
});
