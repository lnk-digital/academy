import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { coupons, getDb, grants, groups, notifications, subscriptions, users } from '../../db';
import { logAudit } from '../../core/audit';
import { requireAuth, requirePermission, requireRole } from '../../core/auth-middleware';
import { AppError, parseJsonBody } from '../../core/errors';
import type { AppEnv } from '../../core/types';
import {
  bulkExtendGroupSchema,
  couponCreateSchema,
  couponUpdateSchema,
  grantCreateSchema,
  moveSubscriptionSchema,
  receiptUploadUrlSchema,
  reviewPaymentSchema,
  submitPaymentSchema,
  subscriptionStatusSchema,
} from './enrollments.schemas';
import {
  activateOrExtendSubscription,
  bulkExtendGroupSubscriptions,
  createReceiptUploadUrl,
  getMyEnrollments,
  listPaymentsForReview,
  revealOneTimeChatLink,
  reviewStudentPayment,
  submitStudentPayment,
} from './enrollments.service';

export const enrollmentsRoutes = new Hono<AppEnv>();

// Student endpoints
enrollmentsRoutes.post(
  '/receipt-upload-url',
  requireAuth,
  requireRole('student'),
  async (c) => {
    const body = await parseJsonBody(c, receiptUploadUrlSchema);
    const result = await createReceiptUploadUrl(c.env, c.get('user').id, body.fileName);
    return c.json(result);
  }
);

enrollmentsRoutes.post('/payments', requireAuth, requireRole('student'), async (c) => {
  const body = await parseJsonBody(c, submitPaymentSchema);
  const payment = await submitStudentPayment(c.env, c.get('user'), body);
  return c.json({ payment }, 201);
});

enrollmentsRoutes.get('/my', requireAuth, requireRole('student'), async (c) => {
  const data = await getMyEnrollments(c.env, c.get('user').id);
  return c.json(data);
});

enrollmentsRoutes.post(
  '/subscriptions/:id/chat-link',
  requireAuth,
  requireRole('student'),
  async (c) => {
    const result = await revealOneTimeChatLink(c.env, c.req.param('id'), c.get('user').id);
    return c.json(result);
  }
);

// Admin / Supervisor (payments / students perm)
enrollmentsRoutes.get(
  '/payments',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const rawStatus = c.req.query('status');
    const statusFilter =
      rawStatus === 'pending' || rawStatus === 'approved' || rawStatus === 'rejected'
        ? rawStatus
        : undefined;
    const rows = await listPaymentsForReview(c.env, statusFilter);
    return c.json({ payments: rows });
  }
);

enrollmentsRoutes.post(
  '/payments/:id/review',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const body = await parseJsonBody(c, reviewPaymentSchema);
    const result = await reviewStudentPayment(c.env, c.get('user'), c.req.param('id'), body);
    return c.json(result);
  }
);

enrollmentsRoutes.get(
  '/subscriptions',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const db = getDb(c.env.DB);
    const rows = await db
      .select({
        id: subscriptions.id,
        studentId: subscriptions.studentId,
        studentName: users.name,
        studentEmail: users.email,
        groupId: subscriptions.groupId,
        groupTitle: groups.title,
        status: subscriptions.status,
        startsAt: subscriptions.startsAt,
        expiresAt: subscriptions.expiresAt,
      })
      .from(subscriptions)
      .innerJoin(users, eq(subscriptions.studentId, users.id))
      .innerJoin(groups, eq(subscriptions.groupId, groups.id));
    return c.json({ subscriptions: rows });
  }
);

enrollmentsRoutes.patch(
  '/subscriptions/:id/status',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const id = c.req.param('id');
    const body = await parseJsonBody(c, subscriptionStatusSchema);
    const db = getDb(c.env.DB);
    const actor = c.get('user');

    const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).limit(1);
    if (!sub) throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'الاشتراك غير موجود');

    await db.update(subscriptions).set({ status: body.status }).where(eq(subscriptions.id, id));

    await logAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      summary: `${body.status === 'cancelled' ? 'ألغى' : 'أعاد تفعيل'} ${actor.name} اشتراك طالب`,
      category: 'enrollment',
    });

    return c.json({ success: true, status: body.status });
  }
);

enrollmentsRoutes.post(
  '/subscriptions/:id/move',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const id = c.req.param('id');
    const body = await parseJsonBody(c, moveSubscriptionSchema);
    const db = getDb(c.env.DB);
    const actor = c.get('user');

    const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).limit(1);
    if (!sub) throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'الاشتراك غير موجود');

    const [targetGroup] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, body.targetGroupId))
      .limit(1);
    if (!targetGroup) throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة المستهدفة غير موجودة');

    await db
      .update(subscriptions)
      .set({ groupId: body.targetGroupId })
      .where(eq(subscriptions.id, id));

    await logAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      summary: `نقل ${actor.name} اشتراك طالب إلى مجموعة "${targetGroup.title}"`,
      category: 'enrollment',
    });

    return c.json({ success: true, groupId: body.targetGroupId });
  }
);

enrollmentsRoutes.post(
  '/groups/:groupId/extend',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const body = await parseJsonBody(c, bulkExtendGroupSchema);
    const result = await bulkExtendGroupSubscriptions(
      c.env,
      c.get('user'),
      c.req.param('groupId'),
      body.days
    );
    return c.json(result);
  }
);

// Coupons CRUD
enrollmentsRoutes.get(
  '/coupons',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const db = getDb(c.env.DB);
    const rows = await db.select().from(coupons);
    return c.json({ coupons: rows });
  }
);

enrollmentsRoutes.post(
  '/coupons',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const body = await parseJsonBody(c, couponCreateSchema);
    const db = getDb(c.env.DB);
    const [existing] = await db
      .select({ id: coupons.id })
      .from(coupons)
      .where(eq(coupons.code, body.code))
      .limit(1);
    if (existing) {
      throw new AppError(409, 'COUPON_EXISTS', 'كود الخصم مستخدم بالفعل');
    }

    const id = crypto.randomUUID();

    await db.insert(coupons).values({
      id,
      code: body.code,
      discountType: body.discountType,
      discountValue: body.discountValue,
      maxUses: body.maxUses ?? null,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      isActive: body.isActive,
    });

    const [created] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
    return c.json({ coupon: created }, 201);
  }
);

enrollmentsRoutes.patch(
  '/coupons/:id',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const id = c.req.param('id');
    const body = await parseJsonBody(c, couponUpdateSchema);
    const db = getDb(c.env.DB);
    const [existing] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
    if (!existing) throw new AppError(404, 'COUPON_NOT_FOUND', 'كود الخصم غير موجود');

    await db
      .update(coupons)
      .set({
        ...body,
        expiresAt:
          body.expiresAt === undefined
            ? existing.expiresAt
            : body.expiresAt === null
              ? null
              : new Date(body.expiresAt),
      })
      .where(eq(coupons.id, id));

    const [updated] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
    return c.json({ coupon: updated });
  }
);

enrollmentsRoutes.delete(
  '/coupons/:id',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const id = c.req.param('id');
    const db = getDb(c.env.DB);
    await db.delete(coupons).where(eq(coupons.id, id));
    return c.json({ success: true });
  }
);

// Free Grants CRUD
enrollmentsRoutes.get(
  '/grants',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const db = getDb(c.env.DB);
    const rows = await db.select().from(grants);
    return c.json({ grants: rows });
  }
);

enrollmentsRoutes.post(
  '/grants',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const body = await parseJsonBody(c, grantCreateSchema);
    const db = getDb(c.env.DB);
    const actor = c.get('user');

    const [[student], [group]] = await Promise.all([
      db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, body.studentId)).limit(1),
      db.select({ id: groups.id, title: groups.title }).from(groups).where(eq(groups.id, body.groupId)).limit(1),
    ]);

    if (!student) throw new AppError(404, 'STUDENT_NOT_FOUND', 'الطالب غير موجود');
    if (!group) throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');

    const id = crypto.randomUUID();
    await db.insert(grants).values({
      id,
      studentId: body.studentId,
      groupId: body.groupId,
      grantedBy: actor.id,
      note: body.note ?? null,
    });

    const subscriptionId = await activateOrExtendSubscription(
      c.env,
      body.studentId,
      body.groupId,
      body.durationDays ?? null
    );

    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: body.studentId,
      title: 'تم منحك اشتراكاً مجانياً',
      body: `تم تفعيل اشتراكك المجاني في مجموعة "${group.title}"`,
      type: 'grant_received',
    });

    await logAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      summary: `منح ${actor.name} اشتراكاً مجانياً للطالب ${student.name} في "${group.title}"`,
      category: 'enrollment',
    });

    const [created] = await db.select().from(grants).where(eq(grants.id, id)).limit(1);
    return c.json({ grant: created, subscriptionId }, 201);
  }
);

enrollmentsRoutes.delete(
  '/grants/:id',
  requireAuth,
  requirePermission('payments', 'students'),
  async (c) => {
    const id = c.req.param('id');
    const db = getDb(c.env.DB);
    await db.delete(grants).where(eq(grants.id, id));
    return c.json({ success: true });
  }
);
