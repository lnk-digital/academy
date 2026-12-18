import { and, desc, eq, gte, sql } from 'drizzle-orm';
import {
  attendance,
  auditLogs,
  getDb,
  groups,
  lectures,
  notifications,
  payments,
  siteSettings,
  subscriptions,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { AppError } from '../../core/errors';
import type { AuthUser, WorkerBindings } from '../../core/types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function getOperationalSettings(env: WorkerBindings): Promise<Record<string, unknown>> {
  const db = getDb(env.DB);
  const rows = await db.select().from(siteSettings);
  const out: Record<string, unknown> = {};
  for (const row of rows) {
    out[row.key] = row.value;
  }
  return out;
}

export async function updateOperationalSettings(
  env: WorkerBindings,
  actor: AuthUser,
  updates: Record<string, unknown>
) {
  const db = getDb(env.DB);
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) continue;
    await db
      .insert(siteSettings)
      .values({ key, value })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value },
      });
  }

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `حدّث ${actor.name} إعدادات المنصة التشغيلية`,
    category: 'system',
  });

  return getOperationalSettings(env);
}

export async function unbindUserDevice(
  env: WorkerBindings,
  actor: AuthUser,
  targetUserId: string,
  reason?: string
) {
  const db = getDb(env.DB);
  const [target] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'المستخدم غير موجود');
  }

  await db.update(users).set({ boundDeviceId: null }).where(eq(users.id, targetUserId));

  const reasonSuffix = reason ? ` (${reason})` : '';
  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `قام ${actor.name} بفك ارتباط جهاز ${target.name}${reasonSuffix}`,
    category: 'user',
  });

  return {
    success: true,
    userId: targetUserId,
    message: 'تم فك ارتباط الجهاز بنجاح',
  };
}

export async function findInactiveStudentsAndIdleGroups(
  env: WorkerBindings,
  inactiveStudentDays: number,
  idleGroupDays: number
) {
  const db = getDb(env.DB);
  const nowMs = Date.now();
  const studentCutoff = new Date(nowMs - inactiveStudentDays * MS_PER_DAY);
  const groupCutoff = new Date(nowMs - idleGroupDays * MS_PER_DAY);

  const [activeSubs, recentAttendance, approvedGroups, recentLectures] = await Promise.all([
    db
      .select({
        studentId: subscriptions.studentId,
        studentName: users.name,
        studentEmail: users.email,
      })
      .from(subscriptions)
      .innerJoin(users, eq(subscriptions.studentId, users.id))
      .where(eq(subscriptions.status, 'active')),
    db
      .select({ studentId: attendance.studentId })
      .from(attendance)
      .where(gte(attendance.watchedAt, studentCutoff)),
    db
      .select({ id: groups.id, title: groups.title })
      .from(groups)
      .where(eq(groups.isApproved, true)),
    db
      .select({ groupId: lectures.groupId })
      .from(lectures)
      .where(gte(lectures.createdAt, groupCutoff)),
  ]);

  const activeWatcherSet = new Set(recentAttendance.map((a) => a.studentId));
  const inactiveStudentsMap = new Map<string, { studentId: string; name: string; email: string }>();
  for (const sub of activeSubs) {
    if (!activeWatcherSet.has(sub.studentId)) {
      inactiveStudentsMap.set(sub.studentId, {
        studentId: sub.studentId,
        name: sub.studentName,
        email: sub.studentEmail,
      });
    }
  }

  const activeGroupSet = new Set(recentLectures.map((l) => l.groupId));
  const idleGroups = approvedGroups.filter((g) => !activeGroupSet.has(g.id));

  return {
    inactiveStudents: Array.from(inactiveStudentsMap.values()),
    idleGroups,
  };
}

export async function getOperationalReport(
  env: WorkerBindings,
  period: 'daily' | 'weekly'
) {
  const db = getDb(env.DB);
  const days = period === 'weekly' ? 7 : 1;
  const since = new Date(Date.now() - days * MS_PER_DAY);

  const settings = await getOperationalSettings(env);
  const inactiveStudentDays =
    typeof settings.inactiveStudentDays === 'number' ? settings.inactiveStudentDays : 7;
  const idleGroupDays =
    typeof settings.idleGroupDays === 'number' ? settings.idleGroupDays : 14;

  const [newStudents, approvedPayments, pendingPayments, enrollmentLogs, inactivity] =
    await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .where(and(eq(users.role, 'student'), gte(users.createdAt, since))),
      db
        .select({ amount: payments.amount })
        .from(payments)
        .where(and(eq(payments.status, 'approved'), gte(payments.createdAt, since))),
      db
        .select({ count: sql<number>`count(*)` })
        .from(payments)
        .where(eq(payments.status, 'pending')),
      db
        .select()
        .from(auditLogs)
        .where(and(eq(auditLogs.category, 'enrollment'), gte(auditLogs.createdAt, since)))
        .orderBy(desc(auditLogs.createdAt)),
      findInactiveStudentsAndIdleGroups(env, inactiveStudentDays, idleGroupDays),
    ]);

  const revenue = approvedPayments.reduce((sum, p) => sum + p.amount, 0);

  return {
    period,
    since,
    newStudentsCount: Number(newStudents[0]?.count ?? 0),
    revenue,
    pendingPaymentsCount: Number(pendingPayments[0]?.count ?? 0),
    teacherRosterChanges: enrollmentLogs,
    inactiveStudentDays,
    idleGroupDays,
    inactiveStudents: inactivity.inactiveStudents,
    idleGroups: inactivity.idleGroups,
  };
}

export async function sendApprovalNotification(
  env: WorkerBindings,
  userId: string,
  approved: boolean
) {
  const db = getDb(env.DB);
  await db.insert(notifications).values({
    id: crypto.randomUUID(),
    userId,
    title: approved ? 'تمت الموافقة على حسابك' : 'لم يتم قبول طلب التسجيل',
    body: approved
      ? 'تم تفعيل حساب المعلم الخاص بك، يمكنك تسجيل الدخول الآن'
      : 'نأسف، لم يتم قبول طلب انضمامك كمعلم في الوقت الحالي',
    type: approved ? 'teacher_approved' : 'teacher_rejected',
  });
}
