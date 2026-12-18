import { desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { expenses, getDb, teacherPayoutRules, teacherPayouts } from '../../db';
import { requireAuth, requireRole } from '../../core/auth-middleware';
import { AppError, parseJsonBody } from '../../core/errors';
import type { AppEnv } from '../../core/types';
import {
  backupCreateSchema,
  calculatePayoutsSchema,
  expenseCreateSchema,
  expenseUpdateSchema,
  payoutRuleCreateSchema,
  payoutRuleUpdateSchema,
  updatePayoutSchema,
} from './finance.schemas';
import {
  calculateTeacherPayouts,
  createR2Backup,
  exportFinanceCsv,
  getFinanceSummary,
  listR2Backups,
} from './finance.service';

export const financeRoutes = new Hono<AppEnv>();

// Strictly Admin-Only across the entire finance module
financeRoutes.use('*', requireAuth, requireRole('admin'));

financeRoutes.get('/summary', async (c) => {
  const summary = await getFinanceSummary(c.env, c.req.query('from'), c.req.query('to'));
  return c.json(summary);
});

// Teacher Payout Rules
financeRoutes.get('/payout-rules', async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(teacherPayoutRules);
  return c.json({ rules: rows });
});

financeRoutes.post('/payout-rules', async (c) => {
  const body = await parseJsonBody(c, payoutRuleCreateSchema);
  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();
  await db.insert(teacherPayoutRules).values({ id, ...body });
  const [created] = await db
    .select()
    .from(teacherPayoutRules)
    .where(eq(teacherPayoutRules.id, id))
    .limit(1);
  return c.json({ rule: created }, 201);
});

financeRoutes.patch('/payout-rules/:id', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, payoutRuleUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db
    .select()
    .from(teacherPayoutRules)
    .where(eq(teacherPayoutRules.id, id))
    .limit(1);
  if (!existing) throw new AppError(404, 'RULE_NOT_FOUND', 'قاعدة الصرف غير موجودة');

  await db.update(teacherPayoutRules).set(body).where(eq(teacherPayoutRules.id, id));
  const [updated] = await db
    .select()
    .from(teacherPayoutRules)
    .where(eq(teacherPayoutRules.id, id))
    .limit(1);
  return c.json({ rule: updated });
});

financeRoutes.delete('/payout-rules/:id', async (c) => {
  const db = getDb(c.env.DB);
  await db.delete(teacherPayoutRules).where(eq(teacherPayoutRules.id, c.req.param('id')));
  return c.json({ success: true });
});

// Teacher Payouts
financeRoutes.get('/payouts', async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(teacherPayouts);
  return c.json({ payouts: rows });
});

financeRoutes.post('/payouts/calculate', async (c) => {
  const body = await parseJsonBody(c, calculatePayoutsSchema);
  const payouts = await calculateTeacherPayouts(c.env, body);
  return c.json({ payouts }, 201);
});

financeRoutes.patch('/payouts/:id', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, updatePayoutSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db
    .select()
    .from(teacherPayouts)
    .where(eq(teacherPayouts.id, id))
    .limit(1);
  if (!existing) throw new AppError(404, 'PAYOUT_NOT_FOUND', 'سجل الصرف غير موجود');

  await db
    .update(teacherPayouts)
    .set({
      manualAdjustment: body.manualAdjustment ?? existing.manualAdjustment,
      adjustmentNote:
        body.adjustmentNote === undefined ? existing.adjustmentNote : body.adjustmentNote,
      status: body.status ?? existing.status,
      paidAt:
        body.status === 'paid'
          ? (existing.paidAt ?? new Date())
          : body.status === 'pending'
            ? null
            : existing.paidAt,
    })
    .where(eq(teacherPayouts.id, id));

  const [updated] = await db
    .select()
    .from(teacherPayouts)
    .where(eq(teacherPayouts.id, id))
    .limit(1);
  return c.json({ payout: updated });
});

// Expenses CRUD
financeRoutes.get('/expenses', async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(expenses).orderBy(desc(expenses.expenseDate));
  return c.json({ expenses: rows });
});

financeRoutes.post('/expenses', async (c) => {
  const body = await parseJsonBody(c, expenseCreateSchema);
  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();
  await db.insert(expenses).values({
    id,
    title: body.title,
    category: body.category,
    amount: body.amount,
    expenseDate: new Date(body.expenseDate),
    note: body.note ?? null,
    createdBy: c.get('user').id,
  });

  const [created] = await db.select().from(expenses).where(eq(expenses.id, id)).limit(1);
  return c.json({ expense: created }, 201);
});

financeRoutes.patch('/expenses/:id', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, expenseUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(expenses).where(eq(expenses.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'EXPENSE_NOT_FOUND', 'المصروف غير موجود');

  await db
    .update(expenses)
    .set({
      ...body,
      expenseDate: body.expenseDate ? new Date(body.expenseDate) : existing.expenseDate,
    })
    .where(eq(expenses.id, id));

  const [updated] = await db.select().from(expenses).where(eq(expenses.id, id)).limit(1);
  return c.json({ expense: updated });
});

financeRoutes.delete('/expenses/:id', async (c) => {
  const db = getDb(c.env.DB);
  await db.delete(expenses).where(eq(expenses.id, c.req.param('id')));
  return c.json({ success: true });
});

// UTF-8 BOM CSV Exports
financeRoutes.get('/export/:type', async (c) => {
  const type = c.req.param('type');
  if (type !== 'students' && type !== 'payments' && type !== 'expenses') {
    throw new AppError(400, 'INVALID_EXPORT_TYPE', 'نوع التصدير غير مدعوم');
  }
  const { filename, csv } = await exportFinanceCsv(c.env, type);
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
});

// R2 Backups
financeRoutes.get('/backups', async (c) => {
  const rows = await listR2Backups(c.env);
  return c.json({ backups: rows });
});

financeRoutes.post('/backups', async (c) => {
  const body = await parseJsonBody(c, backupCreateSchema).catch(() => ({ label: undefined }));
  const backup = await createR2Backup(c.env, c.get('user'), body.label);
  return c.json({ backup }, 201);
});
