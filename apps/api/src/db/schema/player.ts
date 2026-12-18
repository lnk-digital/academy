import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { lectures } from './content';
import { users } from './users';

export const launchTokens = sqliteTable('launch_tokens', {
  token: text('token').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  lectureId: text('lecture_id')
    .notNull()
    .references(() => lectures.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  usedAt: integer('used_at', { mode: 'timestamp_ms' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});
