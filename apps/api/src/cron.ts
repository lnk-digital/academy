import { and, eq, gt, inArray, lte } from 'drizzle-orm';
import { getDb, groups, notifications, subscriptions, users } from './db';
import { logAudit } from './core/audit';
import type { WorkerBindings } from './core/types';
import {
  findInactiveStudentsAndIdleGroups,
  getOperationalSettings,
} from './modules/admin/admin.service';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Daily scheduled maintenance task (0 6 * * *):
 * 1. Sends 3-day expiration reminders for monthly subscriptions.
 * 2. Expires overdue subscriptions.
 * 3. Alerts admins & supervisors about inactive students and idle groups.
 */
export async function runDailyCron(env: WorkerBindings): Promise<void> {
  const db = getDb(env.DB);
  const now = new Date();
  const nowMs = now.getTime();
  const twoDaysAhead = new Date(nowMs + 2 * MS_PER_DAY);
  const threeDaysAhead = new Date(nowMs + 3 * MS_PER_DAY);

  // 1. 3-day expiration reminders
  const expiringSubs = await db
    .select({
      studentId: subscriptions.studentId,
      groupTitle: groups.title,
    })
    .from(subscriptions)
    .innerJoin(groups, eq(subscriptions.groupId, groups.id))
    .where(
      and(
        eq(subscriptions.status, 'active'),
        gt(subscriptions.expiresAt, twoDaysAhead),
        lte(subscriptions.expiresAt, threeDaysAhead)
      )
    );

  if (expiringSubs.length > 0) {
    await db.insert(notifications).values(
      expiringSubs.map((sub) => ({
        id: crypto.randomUUID(),
        userId: sub.studentId,
        title: 'تذكير بقرب انتهاء الاشتراك',
        body: `سينتهي اشتراكك في مجموعة "${sub.groupTitle}" خلال 3 أيام، يرجى التجديد للاستمرار`,
        type: 'subscription_expiring',
      }))
    );
  }

  // 2. Expire overdue subscriptions
  const overdueSubs = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(and(eq(subscriptions.status, 'active'), lte(subscriptions.expiresAt, now)));

  if (overdueSubs.length > 0) {
    await db
      .update(subscriptions)
      .set({ status: 'expired' })
      .where(
        inArray(
          subscriptions.id,
          overdueSubs.map((s) => s.id)
        )
      );
  }

  // 3. Inactive students & idle groups alert for admins & supervisors
  const settings = await getOperationalSettings(env);
  const inactiveStudentDays =
    typeof settings.inactiveStudentDays === 'number' ? settings.inactiveStudentDays : 7;
  const idleGroupDays =
    typeof settings.idleGroupDays === 'number' ? settings.idleGroupDays : 14;

  const { inactiveStudents, idleGroups } = await findInactiveStudentsAndIdleGroups(
    env,
    inactiveStudentDays,
    idleGroupDays
  );

  if (inactiveStudents.length > 0 || idleGroups.length > 0) {
    const staff = await db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.role, ['admin', 'supervisor']), eq(users.status, 'active')));

    if (staff.length > 0) {
      const summaryParts: string[] = [];
      if (inactiveStudents.length > 0) {
        summaryParts.push(`${inactiveStudents.length} طالب غير نشط منذ ${inactiveStudentDays} أيام`);
      }
      if (idleGroups.length > 0) {
        summaryParts.push(`${idleGroups.length} مجموعة بدون محاضرات منذ ${idleGroupDays} يوماً`);
      }
      const body = summaryParts.join('، و');

      await db.insert(notifications).values(
        staff.map((member) => ({
          id: crypto.randomUUID(),
          userId: member.id,
          title: 'تنبيه المتابعة اليومي',
          body,
          type: 'daily_inactivity_alert',
        }))
      );
    }
  }

  await logAudit(db, {
    actorId: null,
    actorName: 'النظام',
    summary: `اكتملت المهام اليومية: ${expiringSubs.length} تذكير انتهاء، ${overdueSubs.length} اشتراك منتهي، ${inactiveStudents.length} طالب خامل، ${idleGroups.length} مجموعة خاملة`,
    category: 'system',
  });
}
