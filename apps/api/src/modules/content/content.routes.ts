import { and, asc, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  announcements,
  attachments,
  getDb,
  lectures,
  privateNotes,
  studentNotes,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { optionalAuth, requireAuth, requireRole } from '../../core/auth-middleware';
import { AppError, parseJsonBody } from '../../core/errors';
import type { AppEnv } from '../../core/types';
import {
  announcementCreateSchema,
  attachmentCreateSchema,
  attachmentUpdateSchema,
  contentUploadUrlSchema,
  groupStudentActionSchema,
  lectureCreateSchema,
  lectureUpdateSchema,
  privateNoteCreateSchema,
  studentNoteUpsertSchema,
} from './content.schemas';
import {
  assertGroupStaffAccess,
  createContentUploadUrl,
  createGroupAnnouncement,
  getAttachmentDownloadUrl,
  getGroupLecturesForStaff,
  getGroupStudentsForStaff,
  hasActiveGroupSubscription,
  manageGroupStudentRoster,
} from './content.service';

export const contentRoutes = new Hono<AppEnv>();

// R2 upload URL for teacher/admin/supervisor
contentRoutes.post('/upload-url', requireAuth, async (c) => {
  const body = await parseJsonBody(c, contentUploadUrlSchema);
  const result = await createContentUploadUrl(c.env, c.get('user'), body);
  return c.json(result);
});

// Lectures CRUD (Teacher/Admin/Supervisor)
contentRoutes.get('/groups/:groupId/lectures', requireAuth, async (c) => {
  const result = await getGroupLecturesForStaff(c.env, c.get('user'), c.req.param('groupId'));
  return c.json(result);
});

contentRoutes.get('/groups/:groupId/students', requireAuth, async (c) => {
  const result = await getGroupStudentsForStaff(c.env, c.get('user'), c.req.param('groupId'));
  return c.json(result);
});

contentRoutes.post('/lectures', requireAuth, async (c) => {
  const body = await parseJsonBody(c, lectureCreateSchema);
  const user = c.get('user');
  const group = await assertGroupStaffAccess(c.env, user, body.groupId);
  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();

  await db.insert(lectures).values({
    id,
    groupId: body.groupId,
    title: body.title,
    description: body.description ?? null,
    thumbnailKey: body.thumbnailKey ?? null,
    videoKey: body.videoKey ?? null,
    isFree: body.isFree,
    scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
    sortOrder: body.sortOrder,
  });

  await logAudit(db, {
    actorId: user.id,
    actorName: user.name,
    summary: `أضاف ${user.name} محاضرة "${body.title}" في مجموعة "${group.title}"`,
    category: 'content',
  });

  const [created] = await db.select().from(lectures).where(eq(lectures.id, id)).limit(1);
  return c.json({ lecture: created }, 201);
});

contentRoutes.patch('/lectures/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, lectureUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(lectures).where(eq(lectures.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'LECTURE_NOT_FOUND', 'المحاضرة غير موجودة');

  await assertGroupStaffAccess(c.env, c.get('user'), existing.groupId);

  await db
    .update(lectures)
    .set({
      ...body,
      scheduledAt:
        body.scheduledAt === undefined
          ? existing.scheduledAt
          : body.scheduledAt === null
            ? null
            : new Date(body.scheduledAt),
    })
    .where(eq(lectures.id, id));

  const [updated] = await db.select().from(lectures).where(eq(lectures.id, id)).limit(1);
  return c.json({ lecture: updated });
});

contentRoutes.delete('/lectures/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(lectures).where(eq(lectures.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'LECTURE_NOT_FOUND', 'المحاضرة غير موجودة');

  await assertGroupStaffAccess(c.env, c.get('user'), existing.groupId);
  await db.delete(lectures).where(eq(lectures.id, id));
  return c.json({ success: true });
});

// Attachments CRUD & Gated Download
contentRoutes.post('/attachments', requireAuth, async (c) => {
  const body = await parseJsonBody(c, attachmentCreateSchema);
  const db = getDb(c.env.DB);
  const [lecture] = await db
    .select()
    .from(lectures)
    .where(eq(lectures.id, body.lectureId))
    .limit(1);
  if (!lecture) throw new AppError(404, 'LECTURE_NOT_FOUND', 'المحاضرة غير موجودة');

  await assertGroupStaffAccess(c.env, c.get('user'), lecture.groupId);

  const id = crypto.randomUUID();
  await db.insert(attachments).values({
    id,
    lectureId: body.lectureId,
    title: body.title,
    fileKey: body.fileKey,
    isFree: body.isFree,
  });

  const [created] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  return c.json({ attachment: created }, 201);
});

contentRoutes.patch('/attachments/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, attachmentUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'المرفق غير موجود');

  const [lecture] = await db
    .select()
    .from(lectures)
    .where(eq(lectures.id, existing.lectureId))
    .limit(1);
  if (!lecture) throw new AppError(404, 'LECTURE_NOT_FOUND', 'المحاضرة غير موجودة');

  await assertGroupStaffAccess(c.env, c.get('user'), lecture.groupId);
  await db.update(attachments).set(body).where(eq(attachments.id, id));

  const [updated] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  return c.json({ attachment: updated });
});

contentRoutes.delete('/attachments/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'المرفق غير موجود');

  const [lecture] = await db
    .select()
    .from(lectures)
    .where(eq(lectures.id, existing.lectureId))
    .limit(1);
  if (lecture) {
    await assertGroupStaffAccess(c.env, c.get('user'), lecture.groupId);
  }

  await db.delete(attachments).where(eq(attachments.id, id));
  return c.json({ success: true });
});

contentRoutes.get('/attachments/:id/download', optionalAuth, async (c) => {
  const result = await getAttachmentDownloadUrl(c.env, c.req.param('id'), c.get('user'));
  return c.json(result);
});

// Group Announcements
contentRoutes.get('/groups/:groupId/announcements', requireAuth, async (c) => {
  const groupId = c.req.param('groupId');
  const user = c.get('user');

  if (user.role === 'student') {
    const subscribed = await hasActiveGroupSubscription(c.env, user.id, groupId);
    if (!subscribed) {
      throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لعرض الإعلانات');
    }
  } else {
    await assertGroupStaffAccess(c.env, user, groupId);
  }

  const db = getDb(c.env.DB);
  const rows = await db
    .select({
      id: announcements.id,
      groupId: announcements.groupId,
      authorId: announcements.authorId,
      authorName: users.name,
      body: announcements.body,
      createdAt: announcements.createdAt,
    })
    .from(announcements)
    .innerJoin(users, eq(announcements.authorId, users.id))
    .where(eq(announcements.groupId, groupId))
    .orderBy(desc(announcements.createdAt));

  return c.json({ announcements: rows });
});

contentRoutes.post('/groups/:groupId/announcements', requireAuth, async (c) => {
  const body = await parseJsonBody(c, announcementCreateSchema);
  const created = await createGroupAnnouncement(
    c.env,
    c.get('user'),
    c.req.param('groupId'),
    body.body
  );
  return c.json({ announcement: created }, 201);
});

contentRoutes.delete('/announcements/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db
    .select()
    .from(announcements)
    .where(eq(announcements.id, id))
    .limit(1);
  if (!existing) throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'الإعلان غير موجود');

  await assertGroupStaffAccess(c.env, c.get('user'), existing.groupId);
  await db.delete(announcements).where(eq(announcements.id, id));
  return c.json({ success: true });
});

// Staff-only Private Notes on Students (strictly 403 for students)
contentRoutes.get(
  '/groups/:groupId/students/:studentId/private-notes',
  requireAuth,
  async (c) => {
    const user = c.get('user');
    if (user.role === 'student') {
      throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بالوصول إلى الملاحظات الخاصة');
    }

    const groupId = c.req.param('groupId');
    const studentId = c.req.param('studentId');
    await assertGroupStaffAccess(c.env, user, groupId);

    const db = getDb(c.env.DB);
    const rows = await db
      .select({
        id: privateNotes.id,
        note: privateNotes.note,
        authorId: privateNotes.authorId,
        authorName: users.name,
        createdAt: privateNotes.createdAt,
      })
      .from(privateNotes)
      .innerJoin(users, eq(privateNotes.authorId, users.id))
      .where(and(eq(privateNotes.groupId, groupId), eq(privateNotes.studentId, studentId)))
      .orderBy(desc(privateNotes.createdAt));

    return c.json({ privateNotes: rows });
  }
);

contentRoutes.post(
  '/groups/:groupId/students/:studentId/private-notes',
  requireAuth,
  async (c) => {
    const user = c.get('user');
    if (user.role === 'student') {
      throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بإضافة ملاحظات خاصة');
    }

    const groupId = c.req.param('groupId');
    const studentId = c.req.param('studentId');
    await assertGroupStaffAccess(c.env, user, groupId);

    const body = await parseJsonBody(c, privateNoteCreateSchema);
    const db = getDb(c.env.DB);
    const id = crypto.randomUUID();

    await db.insert(privateNotes).values({
      id,
      studentId,
      groupId,
      authorId: user.id,
      note: body.note,
    });

    const [created] = await db.select().from(privateNotes).where(eq(privateNotes.id, id)).limit(1);
    return c.json({ privateNote: created }, 201);
  }
);

contentRoutes.delete('/private-notes/:id', requireAuth, async (c) => {
  const user = c.get('user');
  if (user.role === 'student') {
    throw new AppError(403, 'FORBIDDEN', 'غير مصرح للطلاب بحذف الملاحظات الخاصة');
  }

  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db
    .select()
    .from(privateNotes)
    .where(eq(privateNotes.id, id))
    .limit(1);
  if (!existing) throw new AppError(404, 'NOTE_NOT_FOUND', 'الملاحظة غير موجودة');

  await assertGroupStaffAccess(c.env, user, existing.groupId);
  await db.delete(privateNotes).where(eq(privateNotes.id, id));
  return c.json({ success: true });
});

// Student private notes per lecture
contentRoutes.get('/lectures/:lectureId/my-note', requireAuth, requireRole('student'), async (c) => {
  const db = getDb(c.env.DB);
  const [row] = await db
    .select()
    .from(studentNotes)
    .where(
      and(
        eq(studentNotes.lectureId, c.req.param('lectureId')),
        eq(studentNotes.studentId, c.get('user').id)
      )
    )
    .limit(1);

  return c.json({ note: row ?? null });
});

contentRoutes.put('/lectures/:lectureId/my-note', requireAuth, requireRole('student'), async (c) => {
  const lectureId = c.req.param('lectureId');
  const studentId = c.get('user').id;
  const body = await parseJsonBody(c, studentNoteUpsertSchema);
  const db = getDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(studentNotes)
    .where(and(eq(studentNotes.lectureId, lectureId), eq(studentNotes.studentId, studentId)))
    .limit(1);

  if (existing) {
    await db
      .update(studentNotes)
      .set({ note: body.note, updatedAt: new Date() })
      .where(eq(studentNotes.id, existing.id));
    const [updated] = await db
      .select()
      .from(studentNotes)
      .where(eq(studentNotes.id, existing.id))
      .limit(1);
    return c.json({ note: updated });
  }

  const id = crypto.randomUUID();
  await db.insert(studentNotes).values({
    id,
    studentId,
    lectureId,
    note: body.note,
  });

  const [created] = await db.select().from(studentNotes).where(eq(studentNotes.id, id)).limit(1);
  return c.json({ note: created }, 201);
});

contentRoutes.delete('/lectures/:lectureId/my-note', requireAuth, requireRole('student'), async (c) => {
  const db = getDb(c.env.DB);
  await db
    .delete(studentNotes)
    .where(
      and(
        eq(studentNotes.lectureId, c.req.param('lectureId')),
        eq(studentNotes.studentId, c.get('user').id)
      )
    );
  return c.json({ success: true });
});

// Teacher/Staff Add or Remove Student from Group (always logs audit with category 'enrollment')
contentRoutes.post('/groups/:groupId/students', requireAuth, async (c) => {
  const body = await parseJsonBody(c, groupStudentActionSchema);
  const result = await manageGroupStudentRoster(
    c.env,
    c.get('user'),
    c.req.param('groupId'),
    body
  );
  return c.json(result);
});
