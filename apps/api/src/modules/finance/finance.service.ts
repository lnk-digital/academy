import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { featuresConfig } from '@config/features.config';
import {
  backups,
  categories,
  courses,
  expenses,
  getDb,
  groups,
  lectures,
  payments,
  subscriptions,
  teacherPayoutRules,
  teacherPayouts,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { AppError } from '../../core/errors';
import { resolveR2Config, signR2GetUrl } from '../../core/r2-signer';
import type { AuthUser, WorkerBindings } from '../../core/types';

function parseDateBound(raw: string | undefined): Date | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return new Date(num);
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export async function getFinanceSummary(
  env: WorkerBindings,
  fromRaw?: string,
  toRaw?: string
) {
  const db = getDb(env.DB);
  const from = parseDateBound(fromRaw);
  const to = parseDateBound(toRaw);

  const paymentConds = [eq(payments.status, 'approved')];
  if (from) paymentConds.push(gte(payments.createdAt, from));
  if (to) paymentConds.push(lte(payments.createdAt, to));

  const expenseConds = [];
  if (from) expenseConds.push(gte(expenses.expenseDate, from));
  if (to) expenseConds.push(lte(expenses.expenseDate, to));

  const [approvedPayments, expenseRows, payoutRows, groupRows] = await Promise.all([
    db.select().from(payments).where(and(...paymentConds)),
    db
      .select()
      .from(expenses)
      .where(expenseConds.length > 0 ? and(...expenseConds) : undefined),
    db.select().from(teacherPayouts).where(eq(teacherPayouts.status, 'paid')),
    db.select({ id: groups.id, title: groups.title }).from(groups),
  ]);

  const groupMap = new Map(groupRows.map((g) => [g.id, g.title]));

  let totalRevenue = 0;
  const revenueByMethod: Record<string, number> = { vodafone_cash: 0, instapay: 0 };
  const revenueByGroupMap = new Map<string, number>();

  for (const p of approvedPayments) {
    totalRevenue += p.amount;
    revenueByMethod[p.method] = (revenueByMethod[p.method] ?? 0) + p.amount;
    revenueByGroupMap.set(p.groupId, (revenueByGroupMap.get(p.groupId) ?? 0) + p.amount);
  }

  const totalExpenses = expenseRows.reduce((acc, e) => acc + e.amount, 0);
  const totalTeacherPayouts = payoutRows.reduce(
    (acc, p) => acc + p.calculatedAmount + p.manualAdjustment,
    0
  );
  const netProfit = totalRevenue - totalTeacherPayouts - totalExpenses;

  const revenueByGroup = Array.from(revenueByGroupMap.entries()).map(([groupId, amount]) => ({
    groupId,
    groupTitle: groupMap.get(groupId) ?? 'مجموعة',
    amount,
  }));

  return {
    totalRevenue,
    totalTeacherPayouts,
    totalExpenses,
    netProfit,
    revenueByMethod,
    revenueByGroup,
  };
}

export async function calculateTeacherPayouts(
  env: WorkerBindings,
  input: { periodLabel: string; teacherId?: string; from?: number; to?: number }
) {
  const db = getDb(env.DB);
  const rules = await db
    .select()
    .from(teacherPayoutRules)
    .where(input.teacherId ? eq(teacherPayoutRules.teacherId, input.teacherId) : undefined);

  const fromDate = input.from ? new Date(input.from) : undefined;
  const toDate = input.to ? new Date(input.to) : undefined;

  const totalsByTeacher = new Map<string, number>();

  for (const rule of rules) {
    let amount = 0;

    if (rule.model === 'percentage') {
      const conds = [eq(payments.groupId, rule.groupId), eq(payments.status, 'approved')];
      if (fromDate) conds.push(gte(payments.createdAt, fromDate));
      if (toDate) conds.push(lte(payments.createdAt, toDate));
      const rows = await db.select({ amount: payments.amount }).from(payments).where(and(...conds));
      const groupRev = rows.reduce((sum, r) => sum + r.amount, 0);
      amount = Math.round((groupRev * rule.value) / 100);
    } else if (rule.model === 'per_student') {
      const activeSubs = await db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(and(eq(subscriptions.groupId, rule.groupId), eq(subscriptions.status, 'active')));
      amount = activeSubs.length * rule.value;
    } else if (rule.model === 'per_lecture') {
      const conds = [eq(lectures.groupId, rule.groupId)];
      if (fromDate) conds.push(gte(lectures.createdAt, fromDate));
      if (toDate) conds.push(lte(lectures.createdAt, toDate));
      const lecs = await db.select({ id: lectures.id }).from(lectures).where(and(...conds));
      amount = lecs.length * rule.value;
    }

    totalsByTeacher.set(rule.teacherId, (totalsByTeacher.get(rule.teacherId) ?? 0) + amount);
  }

  const createdPayouts = [];
  for (const [teacherId, calculatedAmount] of totalsByTeacher.entries()) {
    const id = crypto.randomUUID();
    await db.insert(teacherPayouts).values({
      id,
      teacherId,
      periodLabel: input.periodLabel,
      calculatedAmount,
      manualAdjustment: 0,
      status: 'pending',
    });
    const [row] = await db.select().from(teacherPayouts).where(eq(teacherPayouts.id, id)).limit(1);
    createdPayouts.push(row);
  }

  return createdPayouts;
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Neutralize CSV formula injection (Excel / LibreOffice / Google Sheets)
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toUtf8BomCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export async function exportFinanceCsv(
  env: WorkerBindings,
  type: 'students' | 'payments' | 'expenses'
): Promise<{ filename: string; csv: string }> {
  const db = getDb(env.DB);

  if (type === 'students') {
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        whatsapp: users.whatsapp,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.role, 'student'))
      .orderBy(desc(users.createdAt));

    const csv = toUtf8BomCsv(
      ['المعرف', 'الاسم', 'البريد الإلكتروني', 'الهاتف', 'الواتساب', 'الحالة', 'تاريخ التسجيل'],
      rows.map((r) => [
        r.id,
        r.name,
        r.email,
        r.phone ?? '',
        r.whatsapp ?? '',
        r.status,
        r.createdAt.toISOString(),
      ])
    );
    return { filename: 'students.csv', csv };
  }

  if (type === 'payments') {
    const rows = await db
      .select({
        id: payments.id,
        studentName: users.name,
        groupTitle: groups.title,
        amount: payments.amount,
        method: payments.method,
        senderNumber: payments.senderNumber,
        status: payments.status,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .innerJoin(users, eq(payments.studentId, users.id))
      .innerJoin(groups, eq(payments.groupId, groups.id))
      .orderBy(desc(payments.createdAt));

    const csv = toUtf8BomCsv(
      ['المعرف', 'الطالب', 'المجموعة', 'المبلغ', 'الطريقة', 'رقم المحول', 'الحالة', 'التاريخ'],
      rows.map((r) => [
        r.id,
        r.studentName,
        r.groupTitle,
        r.amount,
        r.method,
        r.senderNumber,
        r.status,
        r.createdAt.toISOString(),
      ])
    );
    return { filename: 'payments.csv', csv };
  }

  const rows = await db.select().from(expenses).orderBy(desc(expenses.expenseDate));
  const csv = toUtf8BomCsv(
    ['المعرف', 'العنوان', 'الفئة', 'المبلغ', 'التاريخ', 'ملاحظات'],
    rows.map((r) => [
      r.id,
      r.title,
      r.category,
      r.amount,
      r.expenseDate.toISOString(),
      r.note ?? '',
    ])
  );
  return { filename: 'expenses.csv', csv };
}

export async function createR2Backup(
  env: WorkerBindings,
  actor: AuthUser,
  label?: string
) {
  if (!featuresConfig.r2Backups) {
    throw new AppError(403, 'FEATURE_DISABLED', 'ميزة النسخ الاحتياطي غير مفعلة حالياً');
  }

  const db = getDb(env.DB);
  const [
    userRows,
    categoryRows,
    courseRows,
    groupRows,
    subRows,
    paymentRows,
    expenseRows,
    payoutRows,
  ] = await Promise.all([
    db.select().from(users),
    db.select().from(categories),
    db.select().from(courses),
    db.select().from(groups),
    db.select().from(subscriptions),
    db.select().from(payments),
    db.select().from(expenses),
    db.select().from(teacherPayouts),
  ]);

  const snapshot = {
    exportedAt: new Date().toISOString(),
    data: {
      users: userRows.map(({ passwordHash: _ph, ...rest }) => rest),
      categories: categoryRows,
      courses: courseRows,
      groups: groupRows,
      subscriptions: subRows,
      payments: paymentRows,
      expenses: expenseRows,
      teacherPayouts: payoutRows,
    },
  };

  const now = new Date();
  const fileKey = `backups/academy-backup-${now.toISOString().replace(/[:.]/g, '-')}.json`;

  await env.MEDIA_BUCKET.put(fileKey, JSON.stringify(snapshot, null, 2), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });

  const id = crypto.randomUUID();
  const backupLabel = label ?? `نسخة احتياطية ${now.toISOString().slice(0, 10)}`;

  await db.insert(backups).values({
    id,
    fileKey,
    label: backupLabel,
    createdBy: actor.id,
  });

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `أنشأ ${actor.name} نسخة احتياطية كاملة للبيانات (${backupLabel})`,
    category: 'system',
  });

  const [created] = await db.select().from(backups).where(eq(backups.id, id)).limit(1);
  return created;
}

export async function listR2Backups(env: WorkerBindings) {
  const db = getDb(env.DB);
  const r2Config = resolveR2Config(env);
  const rows = await db.select().from(backups).orderBy(desc(backups.createdAt));

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      downloadUrl: r2Config ? await signR2GetUrl(r2Config, row.fileKey, 3600) : null,
    }))
  );
}
