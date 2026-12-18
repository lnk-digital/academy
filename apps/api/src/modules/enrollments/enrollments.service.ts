import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import {
  coupons,
  courses,
  getDb,
  grants,
  groups,
  notifications,
  payments,
  subscriptions,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { AppError } from '../../core/errors';
import { resolveMediaUrl, resolveR2Config, signR2GetUrl, signR2PutUrl } from '../../core/r2-signer';
import type { AuthUser, WorkerBindings } from '../../core/types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function createReceiptUploadUrl(
  env: WorkerBindings,
  studentId: string,
  fileName: string
) {
  const r2Config = resolveR2Config(env);
  if (!r2Config) {
    throw new AppError(500, 'R2_NOT_CONFIGURED', 'خدمة رفع الملفات غير مهيأة حالياً');
  }

  const rawExt = fileName.split('.').pop()?.toLowerCase() ?? 'jpg';
  const safeExt = /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : 'jpg';
  const key = `receipts/${studentId}/${crypto.randomUUID()}.${safeExt}`;
  const uploadUrl = await signR2PutUrl(r2Config, key, 900);

  return { uploadUrl, key };
}

export async function submitStudentPayment(
  env: WorkerBindings,
  student: AuthUser,
  input: {
    groupId: string;
    method: 'vodafone_cash' | 'instapay';
    senderNumber: string;
    receiptKey: string;
    couponCode?: string;
  }
) {
  const db = getDb(env.DB);

  const [group] = await db
    .select()
    .from(groups)
    .where(and(eq(groups.id, input.groupId), eq(groups.isApproved, true)))
    .limit(1);

  if (!group) {
    throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة أو غير متاحة حالياً');
  }

  const expectedPrefix = `receipts/${student.id}/`;
  const isDevDemoReceipt =
    env.ENVIRONMENT === 'development' && input.receiptKey.startsWith('/demo-images/');
  const hasTraversal =
    input.receiptKey.includes('..') ||
    input.receiptKey.includes('\\') ||
    input.receiptKey.includes('\0');

  if (hasTraversal || (!input.receiptKey.startsWith(expectedPrefix) && !isDevDemoReceipt)) {
    throw new AppError(400, 'INVALID_RECEIPT_KEY', 'مسار صورة الإيصال غير صالح');
  }

  const [pendingPayment] = await db
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(
        eq(payments.studentId, student.id),
        eq(payments.groupId, input.groupId),
        eq(payments.status, 'pending')
      )
    )
    .limit(1);

  if (pendingPayment) {
    throw new AppError(409, 'PAYMENT_ALREADY_PENDING', 'لديك طلب دفع قيد المراجعة بالفعل لهذه المجموعة');
  }

  let finalAmount = group.price;
  let couponId: string | null = null;

  if (input.couponCode) {
    const normalizedCode = input.couponCode.trim().toUpperCase();
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, normalizedCode), eq(coupons.isActive, true)))
      .limit(1);

    if (!coupon) {
      throw new AppError(400, 'INVALID_COUPON', 'كود الخصم غير صالح');
    }
    if (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now()) {
      throw new AppError(400, 'COUPON_EXPIRED', 'انتهت صلاحية كود الخصم');
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      throw new AppError(400, 'COUPON_LIMIT_REACHED', 'تم استنفاد الحد الأقصى لاستخدام كود الخصم');
    }

    couponId = coupon.id;
    const [reservedCoupon] = await db
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(
        and(
          eq(coupons.id, coupon.id),
          eq(coupons.isActive, true),
          or(isNull(coupons.maxUses), lt(coupons.usedCount, coupons.maxUses))
        )
      )
      .returning();

    if (!reservedCoupon) {
      throw new AppError(400, 'COUPON_LIMIT_REACHED', 'تم استنفاد الحد الأقصى لاستخدام كود الخصم');
    }

    if (coupon.discountType === 'percentage') {
      finalAmount = Math.max(0, Math.round(group.price * (1 - coupon.discountValue / 100)));
    } else {
      finalAmount = Math.max(0, group.price - coupon.discountValue);
    }
  }

  const paymentId = crypto.randomUUID();
  try {
    await db.insert(payments).values({
      id: paymentId,
      studentId: student.id,
      groupId: group.id,
      amount: finalAmount,
      method: input.method,
      senderNumber: input.senderNumber,
      receiptKey: input.receiptKey,
      status: 'pending',
      couponId,
    });
  } catch (err) {
    if (couponId) {
      await db
        .update(coupons)
        .set({ usedCount: sql`max(0, ${coupons.usedCount} - 1)` })
        .where(eq(coupons.id, couponId));
    }
    throw err;
  }

  await logAudit(db, {
    actorId: student.id,
    actorName: student.name,
    summary: `أرسل الطالب ${student.name} إيصال دفع للمجموعة "${group.title}"`,
    category: 'payment',
  });

  const [created] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  return created;
}

export async function getMyEnrollments(env: WorkerBindings, studentId: string) {
  const db = getDb(env.DB);

  const mySubs = await db
    .select({
      id: subscriptions.id,
      groupId: subscriptions.groupId,
      groupTitle: groups.title,
      courseId: courses.id,
      courseTitleAr: courses.titleAr,
      courseTitleEn: courses.titleEn,
      status: subscriptions.status,
      startsAt: subscriptions.startsAt,
      expiresAt: subscriptions.expiresAt,
      chatLinkViewedAt: subscriptions.chatLinkViewedAt,
      chatLink: groups.chatLink,
      chatLinkType: groups.chatLinkType,
    })
    .from(subscriptions)
    .innerJoin(groups, eq(subscriptions.groupId, groups.id))
    .innerJoin(courses, eq(groups.courseId, courses.id))
    .where(eq(subscriptions.studentId, studentId));

  const myPayments = await db
    .select({
      id: payments.id,
      groupId: payments.groupId,
      groupTitle: groups.title,
      amount: payments.amount,
      method: payments.method,
      senderNumber: payments.senderNumber,
      status: payments.status,
      rejectionReason: payments.rejectionReason,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(groups, eq(payments.groupId, groups.id))
    .where(eq(payments.studentId, studentId))
    .orderBy(desc(payments.createdAt));

  return {
    subscriptions: mySubs.map((sub) => ({
      id: sub.id,
      groupId: sub.groupId,
      groupTitle: sub.groupTitle,
      courseId: sub.courseId,
      courseTitleAr: sub.courseTitleAr,
      courseTitleEn: sub.courseTitleEn,
      status: sub.status,
      startsAt: sub.startsAt,
      expiresAt: sub.expiresAt,
      hasChatLink: Boolean(sub.chatLink),
      chatLinkType: sub.chatLinkType,
      chatLinkViewed: sub.chatLinkViewedAt !== null,
      chatLinkViewedAt: sub.chatLinkViewedAt,
    })),
    payments: myPayments,
  };
}

export async function revealOneTimeChatLink(
  env: WorkerBindings,
  subscriptionId: string,
  studentId: string
) {
  const db = getDb(env.DB);

  const [row] = await db
    .select({
      id: subscriptions.id,
      studentId: subscriptions.studentId,
      status: subscriptions.status,
      expiresAt: subscriptions.expiresAt,
      chatLinkViewedAt: subscriptions.chatLinkViewedAt,
      chatLink: groups.chatLink,
      chatLinkType: groups.chatLinkType,
    })
    .from(subscriptions)
    .innerJoin(groups, eq(subscriptions.groupId, groups.id))
    .where(and(eq(subscriptions.id, subscriptionId), eq(subscriptions.studentId, studentId)))
    .limit(1);

  if (!row) {
    throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'الاشتراك غير موجود');
  }

  if (
    row.status !== 'active' ||
    (row.expiresAt && row.expiresAt.getTime() <= Date.now())
  ) {
    throw new AppError(403, 'SUBSCRIPTION_INACTIVE', 'الاشتراك غير نشط حالياً');
  }

  if (!row.chatLink) {
    throw new AppError(404, 'CHAT_LINK_NOT_CONFIGURED', 'لا يوجد رابط مجموعة متاح حالياً');
  }

  if (row.chatLinkViewedAt !== null) {
    throw new AppError(
      410,
      'CHAT_LINK_EXPIRED',
      'تم عرض رابط المجموعة مسبقاً، هذا الرابط يُعرض لمرة واحدة فقط'
    );
  }

  const [revealed] = await db
    .update(subscriptions)
    .set({ chatLinkViewedAt: new Date() })
    .where(and(eq(subscriptions.id, row.id), isNull(subscriptions.chatLinkViewedAt)))
    .returning({ id: subscriptions.id });

  if (!revealed) {
    throw new AppError(
      410,
      'CHAT_LINK_EXPIRED',
      'تم عرض رابط المجموعة مسبقاً، هذا الرابط يُعرض لمرة واحدة فقط'
    );
  }

  return {
    chatLink: row.chatLink,
    chatLinkType: row.chatLinkType,
  };
}

export async function listPaymentsForReview(
  env: WorkerBindings,
  statusFilter?: 'pending' | 'approved' | 'rejected'
) {
  const db = getDb(env.DB);
  const r2Config = resolveR2Config(env);

  const rows = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      method: payments.method,
      senderNumber: payments.senderNumber,
      receiptKey: payments.receiptKey,
      status: payments.status,
      rejectionReason: payments.rejectionReason,
      createdAt: payments.createdAt,
      groupId: groups.id,
      groupTitle: groups.title,
      studentId: users.id,
      studentName: users.name,
      studentEmail: users.email,
      studentPhone: users.phone,
      studentWhatsapp: users.whatsapp,
    })
    .from(payments)
    .innerJoin(users, eq(payments.studentId, users.id))
    .innerJoin(groups, eq(payments.groupId, groups.id))
    .where(statusFilter ? eq(payments.status, statusFilter) : undefined)
    .orderBy(desc(payments.createdAt));

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      receiptUrl: await resolveMediaUrl(env, row.receiptKey, 3600),
    }))
  );
}

export async function activateOrExtendSubscription(
  env: WorkerBindings,
  studentId: string,
  groupId: string,
  durationDays: number | null
) {
  const db = getDb(env.DB);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.studentId, studentId), eq(subscriptions.groupId, groupId)))
    .limit(1);

  const computeNextExpiry = (currentExpiry: Date | null): Date | null => {
    if (durationDays === null) return null;
    const baseMs =
      currentExpiry && currentExpiry.getTime() > now.getTime()
        ? currentExpiry.getTime()
        : now.getTime();
    return new Date(baseMs + durationDays * MS_PER_DAY);
  };

  if (existing) {
    const nextExpiry = computeNextExpiry(existing.expiresAt);
    await db
      .update(subscriptions)
      .set({
        status: 'active',
        startsAt: existing.status === 'active' ? existing.startsAt : now,
        expiresAt: nextExpiry,
      })
      .where(eq(subscriptions.id, existing.id));
    return existing.id;
  }

  const subId = crypto.randomUUID();
  await db.insert(subscriptions).values({
    id: subId,
    studentId,
    groupId,
    status: 'active',
    startsAt: now,
    expiresAt: computeNextExpiry(null),
  });
  return subId;
}

export async function reviewStudentPayment(
  env: WorkerBindings,
  actor: AuthUser,
  paymentId: string,
  input: { action: 'approve' | 'reject'; rejectionReason?: string }
) {
  const db = getDb(env.DB);
  const nextStatus = input.action === 'approve' ? 'approved' : 'rejected';
  const reason = input.action === 'reject' ? input.rejectionReason!.trim() : null;

  const [payment] = await db
    .update(payments)
    .set({
      status: nextStatus,
      ...(reason ? { rejectionReason: reason } : {}),
      reviewedBy: actor.id,
    })
    .where(and(eq(payments.id, paymentId), eq(payments.status, 'pending')))
    .returning();

  if (!payment) {
    const [existing] = await db
      .select({ id: payments.id })
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);

    if (!existing) {
      throw new AppError(404, 'PAYMENT_NOT_FOUND', 'طلب الدفع غير موجود');
    }
    throw new AppError(400, 'PAYMENT_ALREADY_REVIEWED', 'تمت مراجعة هذا الدفع مسبقاً');
  }

  const [[student], [group]] = await Promise.all([
    db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, payment.studentId)).limit(1),
    db.select().from(groups).where(eq(groups.id, payment.groupId)).limit(1),
  ]);

  const studentName = student?.name ?? 'طالب';
  const groupTitle = group?.title ?? 'مجموعة';

  if (input.action === 'reject') {
    if (payment.couponId) {
      await db
        .update(coupons)
        .set({ usedCount: sql`max(0, ${coupons.usedCount} - 1)` })
        .where(eq(coupons.id, payment.couponId));
    }

    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: payment.studentId,
      title: 'تم رفض طلب الدفع',
      body: `تم رفض دفعتك للمجموعة "${groupTitle}". السبب: ${reason}`,
      type: 'payment_rejected',
    });

    await logAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      summary: `رفض ${actor.name} دفعة الطالب ${studentName} لمجموعة "${groupTitle}" (${reason})`,
      category: 'payment',
    });

    return { status: 'rejected', rejectionReason: reason };
  }

  const durationDays = group?.billingModel === 'monthly' ? 30 : null;
  const subscriptionId = await activateOrExtendSubscription(
    env,
    payment.studentId,
    payment.groupId,
    durationDays
  );

  await db.insert(notifications).values({
    id: crypto.randomUUID(),
    userId: payment.studentId,
    title: 'تم تفعيل اشتراكك بنجاح',
    body: `تم قبول دفعتك وتفعيل اشتراكك في مجموعة "${groupTitle}"`,
    type: 'payment_approved',
  });

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `وافق ${actor.name} على دفعة الطالب ${studentName} وفعّل اشتراكه في "${groupTitle}"`,
    category: 'payment',
  });

  return { status: 'approved', subscriptionId };
}

export async function bulkExtendGroupSubscriptions(
  env: WorkerBindings,
  actor: AuthUser,
  groupId: string,
  days: number
) {
  const db = getDb(env.DB);
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) {
    throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');
  }

  const activeSubs = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.groupId, groupId), eq(subscriptions.status, 'active')));

  const nowMs = Date.now();
  let extendedCount = 0;

  for (const sub of activeSubs) {
    const baseMs =
      sub.expiresAt && sub.expiresAt.getTime() > nowMs ? sub.expiresAt.getTime() : nowMs;
    const nextExpiry = new Date(baseMs + days * MS_PER_DAY);
    await db
      .update(subscriptions)
      .set({ expiresAt: nextExpiry })
      .where(eq(subscriptions.id, sub.id));
    extendedCount++;
  }

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `مدد ${actor.name} اشتراكات مجموعة "${group.title}" بمقدار ${days} يوم (${extendedCount} طالب)`,
    category: 'enrollment',
  });

  return { extendedCount };
}
