import { and, desc, eq, or } from 'drizzle-orm';
import { featuresConfig } from '@config/features.config';
import { fcmTokens, getDb, notifications, ticketMessages, tickets, users } from '../../db';
import { hasPermission } from '../../core/auth-middleware';
import { AppError } from '../../core/errors';
import type { AuthUser, WorkerBindings } from '../../core/types';

function isSupportStaff(user: AuthUser): boolean {
  return hasPermission(user, 'support');
}

export async function assertTicketAccess(
  env: WorkerBindings,
  user: AuthUser,
  ticketId: string
) {
  const db = getDb(env.DB);
  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
  if (!ticket) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'التذكرة غير موجودة');
  }

  if (ticket.channel === 'internal_comm') {
    if (user.role === 'student') {
      throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بالوصول إلى المراسلات الداخلية');
    }
    if (
      user.role === 'admin' ||
      ticket.userId === user.id ||
      (user.role === 'supervisor' && ticket.targetRole === 'supervisor')
    ) {
      return ticket;
    }
    throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية لعرض هذه المراسلة');
  }

  // student_support channel
  if (ticket.userId === user.id || isSupportStaff(user)) {
    return ticket;
  }

  throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية لعرض هذه التذكرة');
}

export async function listTicketsForUser(
  env: WorkerBindings,
  user: AuthUser,
  filters: { channel?: 'student_support' | 'internal_comm'; status?: 'open' | 'claimed' | 'closed' }
) {
  const db = getDb(env.DB);

  if (filters.channel === 'internal_comm' && user.role === 'student') {
    throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بالوصول إلى المراسلات الداخلية');
  }

  const conditions = [];
  if (filters.status) conditions.push(eq(tickets.status, filters.status));

  if (user.role === 'student') {
    conditions.push(eq(tickets.channel, 'student_support'));
    conditions.push(eq(tickets.userId, user.id));
  } else if (user.role === 'teacher') {
    conditions.push(eq(tickets.channel, 'internal_comm'));
    conditions.push(eq(tickets.userId, user.id));
  } else if (user.role === 'supervisor') {
    if (!isSupportStaff(user)) {
      conditions.push(eq(tickets.channel, 'internal_comm'));
      conditions.push(or(eq(tickets.userId, user.id), eq(tickets.targetRole, 'supervisor')));
    } else if (filters.channel === 'internal_comm') {
      conditions.push(eq(tickets.channel, 'internal_comm'));
      conditions.push(or(eq(tickets.userId, user.id), eq(tickets.targetRole, 'supervisor')));
    } else if (filters.channel === 'student_support') {
      conditions.push(eq(tickets.channel, 'student_support'));
    } else {
      conditions.push(
        or(
          eq(tickets.channel, 'student_support'),
          and(
            eq(tickets.channel, 'internal_comm'),
            or(eq(tickets.userId, user.id), eq(tickets.targetRole, 'supervisor'))
          )
        )
      );
    }
  } else if (filters.channel) {
    conditions.push(eq(tickets.channel, filters.channel));
  }

  return db
    .select({
      id: tickets.id,
      userId: tickets.userId,
      userName: users.name,
      userRole: users.role,
      channel: tickets.channel,
      targetRole: tickets.targetRole,
      subject: tickets.subject,
      status: tickets.status,
      claimedBy: tickets.claimedBy,
      lectureId: tickets.lectureId,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
    })
    .from(tickets)
    .innerJoin(users, eq(tickets.userId, users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(tickets.updatedAt));
}

export async function createTicketWithInitialMessage(
  env: WorkerBindings,
  user: AuthUser,
  input: {
    channel: 'student_support' | 'internal_comm';
    targetRole: 'admin' | 'supervisor';
    subject: string;
    body: string;
    lectureId?: string | null;
  }
) {
  if (input.channel === 'internal_comm') {
    if (!featuresConfig.internalComms) {
      throw new AppError(403, 'FEATURE_DISABLED', 'ميزة المراسلات الداخلية غير مفعلة حالياً');
    }
    if (user.role === 'student') {
      throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بإرسال مراسلات داخلية');
    }
    if (user.role === 'supervisor' && input.targetRole !== 'admin') {
      throw new AppError(400, 'INVALID_TARGET', 'يمكن للمشرف مراسلة الإدارة فقط');
    }
  }

  const db = getDb(env.DB);
  const ticketId = crypto.randomUUID();
  const now = new Date();

  await db.insert(tickets).values({
    id: ticketId,
    userId: user.id,
    channel: input.channel,
    targetRole: input.targetRole,
    subject: input.subject,
    status: 'open',
    lectureId: input.lectureId ?? null,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(ticketMessages).values({
    id: crypto.randomUUID(),
    ticketId,
    senderId: user.id,
    body: input.body,
    createdAt: now,
  });

  const [created] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
  return created;
}

export async function replyToTicket(
  env: WorkerBindings,
  user: AuthUser,
  ticketId: string,
  body: string
) {
  const ticket = await assertTicketAccess(env, user, ticketId);
  if (ticket.status === 'closed') {
    throw new AppError(400, 'TICKET_CLOSED', 'لا يمكن الرد على تذكرة مغلقة');
  }

  const db = getDb(env.DB);
  const now = new Date();
  const msgId = crypto.randomUUID();

  await db.insert(ticketMessages).values({
    id: msgId,
    ticketId,
    senderId: user.id,
    body,
    createdAt: now,
  });

  await db.update(tickets).set({ updatedAt: now }).where(eq(tickets.id, ticketId));

  if (ticket.userId !== user.id) {
    await db.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: ticket.userId,
      title: 'رد جديد على تذكرتك',
      body: `تمت إضافة رد جديد على "${ticket.subject}"`,
      type: 'ticket_reply',
    });
  }

  const [created] = await db
    .select()
    .from(ticketMessages)
    .where(eq(ticketMessages.id, msgId))
    .limit(1);
  return created;
}

export async function saveFcmToken(env: WorkerBindings, userId: string, token: string) {
  const db = getDb(env.DB);
  const [existing] = await db
    .select()
    .from(fcmTokens)
    .where(and(eq(fcmTokens.userId, userId), eq(fcmTokens.token, token)))
    .limit(1);

  if (existing) {
    await db
      .update(fcmTokens)
      .set({ updatedAt: new Date() })
      .where(eq(fcmTokens.id, existing.id));
    return existing;
  }

  const id = crypto.randomUUID();
  await db.insert(fcmTokens).values({
    id,
    userId,
    token,
  });

  const [created] = await db.select().from(fcmTokens).where(eq(fcmTokens.id, id)).limit(1);
  return created;
}
