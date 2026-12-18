import { and, desc, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { auditLogs, events, getDb, payments, tickets, users } from '../../db';
import { logAudit } from '../../core/audit';
import { requireAuth, requirePermission, requireRole } from '../../core/auth-middleware';
import { hashPassword } from '../../core/crypto';
import { AppError, parseJsonBody } from '../../core/errors';
import type { AppEnv } from '../../core/types';
import {
  createUserSchema,
  eventCreateSchema,
  eventUpdateSchema,
  operationalSettingsSchema,
  supervisorPermissionsSchema,
  teacherApprovalSchema,
  unbindDeviceSchema,
  updateUserSchema,
} from './admin.schemas';
import {
  getOperationalReport,
  getOperationalSettings,
  sendApprovalNotification,
  unbindUserDevice,
  updateOperationalSettings,
} from './admin.service';

export const adminRoutes = new Hono<AppEnv>();

// Operational Overview (Admin or Supervisor)
adminRoutes.get('/overview', requireAuth, requireRole('admin', 'supervisor'), async (c) => {
  const db = getDb(c.env.DB);
  const [
    [activeStudentsRow],
    [pendingPaymentsRow],
    [pendingTeachersRow],
    [openTicketsRow],
    recentLogs,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(and(eq(users.role, 'student'), eq(users.status, 'active'))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(payments)
      .where(eq(payments.status, 'pending')),
    db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(and(eq(users.role, 'teacher'), eq(users.status, 'pending_approval'))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(tickets)
      .where(eq(tickets.status, 'open')),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(12),
  ]);

  return c.json({
    counts: {
      activeStudents: Number(activeStudentsRow?.count ?? 0),
      pendingPayments: Number(pendingPaymentsRow?.count ?? 0),
      pendingTeachers: Number(pendingTeachersRow?.count ?? 0),
      openTickets: Number(openTicketsRow?.count ?? 0),
    },
    recentLogs,
  });
});

// Device unbinding (Admin or Supervisor with students perm, per PLAYER_CONTRACT.md)
adminRoutes.post(
  '/users/:id/unbind-device',
  requireAuth,
  requirePermission('students'),
  async (c) => {
    const body = await parseJsonBody(c, unbindDeviceSchema).catch(() => ({ reason: undefined }));
    const result = await unbindUserDevice(c.env, c.get('user'), c.req.param('id'), body.reason);
    return c.json(result);
  }
);

// All other admin routes require Admin role
adminRoutes.use('*', requireAuth, requireRole('admin'));

// Users & Approvals
adminRoutes.get('/users', async (c) => {
  const db = getDb(c.env.DB);
  const role = c.req.query('role');
  const status = c.req.query('status');

  const conditions = [];
  if (role === 'student' || role === 'teacher' || role === 'supervisor' || role === 'admin') {
    conditions.push(eq(users.role, role));
  }
  if (status === 'active' || status === 'pending_approval' || status === 'suspended') {
    conditions.push(eq(users.status, status));
  }

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      whatsapp: users.whatsapp,
      role: users.role,
      status: users.status,
      teacherProfile: users.teacherProfile,
      boundDeviceId: users.boundDeviceId,
      supervisorPermissions: users.supervisorPermissions,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(users.createdAt));

  return c.json({ users: rows });
});

adminRoutes.post('/users', async (c) => {
  const body = await parseJsonBody(c, createUserSchema);
  const db = getDb(c.env.DB);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, body.email))
    .limit(1);
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'البريد الإلكتروني مسجل بالفعل');
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(body.password);

  await db.insert(users).values({
    id,
    email: body.email,
    passwordHash,
    name: body.name,
    phone: body.phone ?? null,
    whatsapp: body.whatsapp ?? null,
    role: body.role,
    status: body.status,
    supervisorPermissions: body.supervisorPermissions ?? null,
  });

  const actor = c.get('user');
  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `أنشأ ${actor.name} حساباً جديداً لـ ${body.name}`,
    category: 'user',
  });

  const [created] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      status: users.status,
      supervisorPermissions: users.supervisorPermissions,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  return c.json({ user: created }, 201);
});

adminRoutes.patch('/users/:id', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, updateUserSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'USER_NOT_FOUND', 'المستخدم غير موجود');

  await db.update(users).set(body).where(eq(users.id, id));
  const [updated] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      whatsapp: users.whatsapp,
      role: users.role,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return c.json({ user: updated });
});

adminRoutes.delete('/users/:id', async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  if (id === c.get('user').id) {
    throw new AppError(400, 'CANNOT_DELETE_SELF', 'لا يمكنك حذف حسابك الحالي');
  }
  await db.delete(users).where(eq(users.id, id));
  return c.json({ success: true });
});

adminRoutes.post('/users/:id/teacher-approval', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, teacherApprovalSchema);
  const db = getDb(c.env.DB);
  const actor = c.get('user');

  const [teacher] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!teacher || teacher.role !== 'teacher') {
    throw new AppError(404, 'TEACHER_NOT_FOUND', 'المعلم غير موجود');
  }

  const nextStatus = body.action === 'approve' ? 'active' : 'suspended';
  await db.update(users).set({ status: nextStatus }).where(eq(users.id, id));
  await sendApprovalNotification(c.env, id, body.action === 'approve');

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `${body.action === 'approve' ? 'وافق' : 'رفض'} ${actor.name} على انضمام المعلم ${teacher.name}`,
    category: 'user',
  });

  return c.json({ success: true, status: nextStatus });
});

adminRoutes.patch('/users/:id/permissions', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, supervisorPermissionsSchema);
  const db = getDb(c.env.DB);

  const [supervisor] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!supervisor || supervisor.role !== 'supervisor') {
    throw new AppError(404, 'SUPERVISOR_NOT_FOUND', 'المشرف غير موجود');
  }

  await db
    .update(users)
    .set({ supervisorPermissions: body })
    .where(eq(users.id, id));

  const actor = c.get('user');
  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `عدّل ${actor.name} صلاحيات المشرف ${supervisor.name}`,
    category: 'user',
  });

  return c.json({ success: true, supervisorPermissions: body });
});

// Operational Site Settings
adminRoutes.get('/settings', async (c) => {
  const settings = await getOperationalSettings(c.env);
  return c.json({ settings });
});

adminRoutes.patch('/settings', async (c) => {
  const body = await parseJsonBody(c, operationalSettingsSchema);
  const settings = await updateOperationalSettings(c.env, c.get('user'), body);
  return c.json({ settings });
});

// Events CRUD
adminRoutes.get('/events', async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(events).orderBy(desc(events.eventDate));
  return c.json({ events: rows });
});

adminRoutes.post('/events', async (c) => {
  const body = await parseJsonBody(c, eventCreateSchema);
  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();

  await db.insert(events).values({
    id,
    title: body.title,
    description: body.description ?? null,
    imageKey: body.imageKey ?? null,
    eventDate: new Date(body.eventDate),
  });

  const [created] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  return c.json({ event: created }, 201);
});

adminRoutes.patch('/events/:id', async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, eventUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'EVENT_NOT_FOUND', 'الفعالية غير موجودة');

  await db
    .update(events)
    .set({
      ...body,
      eventDate: body.eventDate ? new Date(body.eventDate) : existing.eventDate,
    })
    .where(eq(events.id, id));

  const [updated] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  return c.json({ event: updated });
});

adminRoutes.delete('/events/:id', async (c) => {
  const db = getDb(c.env.DB);
  await db.delete(events).where(eq(events.id, c.req.param('id')));
  return c.json({ success: true });
});

// Operational Reports & Audit Logs
adminRoutes.get('/reports', async (c) => {
  const period = c.req.query('period') === 'weekly' ? 'weekly' : 'daily';
  const report = await getOperationalReport(c.env, period);
  return c.json(report);
});

adminRoutes.get('/audit-logs', async (c) => {
  const page = Math.max(1, Number(c.req.query('page') ?? '1') || 1);
  const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? '30') || 30));
  const category = c.req.query('category');
  const offset = (page - 1) * limit;

  const db = getDb(c.env.DB);
  const validCategory =
    category === 'enrollment' ||
    category === 'payment' ||
    category === 'user' ||
    category === 'content' ||
    category === 'system'
      ? category
      : undefined;

  const rows = await db
    .select()
    .from(auditLogs)
    .where(validCategory ? eq(auditLogs.category, validCategory) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({ logs: rows, page, limit });
});
