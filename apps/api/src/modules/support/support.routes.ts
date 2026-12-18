import { and, asc, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb, notifications, ticketMessages, tickets, users } from '../../db';
import { requireAuth, requirePermission, requireRole } from '../../core/auth-middleware';
import { AppError, parseJsonBody } from '../../core/errors';
import type { AppEnv } from '../../core/types';
import {
  createInternalCommSchema,
  createStudentTicketSchema,
  fcmTokenSchema,
  ticketMessageSchema,
} from './support.schemas';
import {
  assertTicketAccess,
  createTicketWithInitialMessage,
  listTicketsForUser,
  replyToTicket,
  saveFcmToken,
} from './support.service';

export const supportRoutes = new Hono<AppEnv>();

// Support tickets
supportRoutes.get('/tickets', requireAuth, async (c) => {
  const rawChannel = c.req.query('channel');
  const rawStatus = c.req.query('status');
  const channel =
    rawChannel === 'student_support' || rawChannel === 'internal_comm' ? rawChannel : undefined;
  const status =
    rawStatus === 'open' || rawStatus === 'claimed' || rawStatus === 'closed'
      ? rawStatus
      : undefined;

  const rows = await listTicketsForUser(c.env, c.get('user'), { channel, status });
  return c.json({ tickets: rows });
});

supportRoutes.post('/tickets', requireAuth, requireRole('student'), async (c) => {
  const body = await parseJsonBody(c, createStudentTicketSchema);
  const ticket = await createTicketWithInitialMessage(c.env, c.get('user'), {
    channel: 'student_support',
    targetRole: body.targetRole,
    subject: body.subject,
    body: body.body,
    lectureId: body.lectureId ?? null,
  });
  return c.json({ ticket }, 201);
});

// Internal communications (Teacher/Supervisor/Admin only)
supportRoutes.get('/internal', requireAuth, async (c) => {
  const user = c.get('user');
  if (user.role === 'student') {
    throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بالوصول إلى المراسلات الداخلية');
  }
  const rows = await listTicketsForUser(c.env, user, { channel: 'internal_comm' });
  return c.json({ tickets: rows });
});

supportRoutes.post('/internal', requireAuth, async (c) => {
  const body = await parseJsonBody(c, createInternalCommSchema);
  const ticket = await createTicketWithInitialMessage(c.env, c.get('user'), {
    channel: 'internal_comm',
    targetRole: body.targetRole,
    subject: body.subject,
    body: body.body,
  });
  return c.json({ ticket }, 201);
});

supportRoutes.get('/tickets/:id', requireAuth, async (c) => {
  const ticket = await assertTicketAccess(c.env, c.get('user'), c.req.param('id'));
  const db = getDb(c.env.DB);
  const messages = await db
    .select({
      id: ticketMessages.id,
      senderId: ticketMessages.senderId,
      senderName: users.name,
      senderRole: users.role,
      body: ticketMessages.body,
      createdAt: ticketMessages.createdAt,
    })
    .from(ticketMessages)
    .innerJoin(users, eq(ticketMessages.senderId, users.id))
    .where(eq(ticketMessages.ticketId, ticket.id))
    .orderBy(asc(ticketMessages.createdAt));

  return c.json({ ticket, messages });
});

supportRoutes.post('/tickets/:id/claim', requireAuth, requirePermission('support'), async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const userId = c.get('user').id;

  const [claimed] = await db
    .update(tickets)
    .set({
      status: 'claimed',
      claimedBy: userId,
      updatedAt: new Date(),
    })
    .where(and(eq(tickets.id, id), eq(tickets.status, 'open')))
    .returning();

  if (!claimed) {
    const [existing] = await db
      .select({ id: tickets.id, status: tickets.status })
      .from(tickets)
      .where(eq(tickets.id, id))
      .limit(1);

    if (!existing) {
      throw new AppError(404, 'TICKET_NOT_FOUND', 'التذكرة غير موجودة');
    }
    if (existing.status === 'closed') {
      throw new AppError(400, 'TICKET_CLOSED', 'التذكرة مغلقة بالفعل');
    }
    throw new AppError(409, 'TICKET_ALREADY_CLAIMED', 'تم استلام التذكرة بالفعل من مشرف آخر');
  }

  return c.json({ success: true, status: 'claimed', claimedBy: claimed.claimedBy });
});

supportRoutes.post('/tickets/:id/messages', requireAuth, async (c) => {
  const body = await parseJsonBody(c, ticketMessageSchema);
  const message = await replyToTicket(c.env, c.get('user'), c.req.param('id'), body.body);
  return c.json({ message }, 201);
});

supportRoutes.post('/tickets/:id/close', requireAuth, async (c) => {
  const ticket = await assertTicketAccess(c.env, c.get('user'), c.req.param('id'));
  const db = getDb(c.env.DB);

  await db
    .update(tickets)
    .set({ status: 'closed', updatedAt: new Date() })
    .where(eq(tickets.id, ticket.id));

  return c.json({ success: true, status: 'closed' });
});

// Notifications & FCM
supportRoutes.get('/notifications', requireAuth, async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, c.get('user').id))
    .orderBy(desc(notifications.createdAt));

  return c.json({ notifications: rows });
});

supportRoutes.patch('/notifications/:id/read', requireAuth, async (c) => {
  const db = getDb(c.env.DB);
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(eq(notifications.id, c.req.param('id')), eq(notifications.userId, c.get('user').id))
    );
  return c.json({ success: true });
});

supportRoutes.post('/fcm-token', requireAuth, async (c) => {
  const body = await parseJsonBody(c, fcmTokenSchema);
  const record = await saveFcmToken(c.env, c.get('user').id, body.token);
  return c.json({ fcmToken: record });
});
