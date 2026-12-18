import { asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { categories, courses, getDb, groups, users } from '../../db';
import { logAudit } from '../../core/audit';
import { requireAuth, requirePermission, requireRole } from '../../core/auth-middleware';
import { AppError, parseJsonBody } from '../../core/errors';
import type { AppEnv } from '../../core/types';
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  courseCreateSchema,
  courseUpdateSchema,
  groupCreateSchema,
  groupUpdateSchema,
  teacherGroupRequestSchema,
} from './catalog.schemas';
import { getCourseDetails, getLandingData, getTeacherGroups, requestTeacherGroup } from './catalog.service';

export const catalogRoutes = new Hono<AppEnv>();

// Public routes
catalogRoutes.get('/landing', async (c) => {
  const data = await getLandingData(c.env);
  return c.json(data);
});

catalogRoutes.get('/courses/:id', async (c) => {
  const data = await getCourseDetails(c.env, c.req.param('id'));
  return c.json(data);
});

// Teacher group request & listing
catalogRoutes.get(
  '/teacher/groups',
  requireAuth,
  requireRole('teacher'),
  async (c) => {
    const data = await getTeacherGroups(c.env, c.get('user').id);
    return c.json(data);
  }
);

catalogRoutes.post(
  '/teacher/groups',
  requireAuth,
  requireRole('teacher'),
  async (c) => {
    const body = await parseJsonBody(c, teacherGroupRequestSchema);
    const group = await requestTeacherGroup(c.env, c.get('user'), body);
    return c.json({ group }, body.id ? 200 : 201);
  }
);

// Admin / Supervisor (catalog perm) CRUD: Categories
catalogRoutes.get('/categories', requireAuth, requirePermission('catalog'), async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  return c.json({ categories: rows });
});

catalogRoutes.post('/categories', requireAuth, requirePermission('catalog'), async (c) => {
  const body = await parseJsonBody(c, categoryCreateSchema);
  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();
  const actor = c.get('user');

  await db.insert(categories).values({
    id,
    parentId: body.parentId ?? null,
    nameAr: body.nameAr,
    nameEn: body.nameEn,
    imageKey: body.imageKey ?? null,
    sortOrder: body.sortOrder,
    attributes: body.attributes ?? null,
  });

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `أضاف ${actor.name} تصنيف "${body.nameAr}"`,
    category: 'content',
  });

  const [created] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return c.json({ category: created }, 201);
});

catalogRoutes.patch('/categories/:id', requireAuth, requirePermission('catalog'), async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, categoryUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'التصنيف غير موجود');

  await db.update(categories).set(body).where(eq(categories.id, id));
  const [updated] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return c.json({ category: updated });
});

catalogRoutes.delete('/categories/:id', requireAuth, requirePermission('catalog'), async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'التصنيف غير موجود');

  await db.delete(categories).where(eq(categories.id, id));
  return c.json({ success: true });
});

// Admin / Supervisor (catalog perm) CRUD: Courses
catalogRoutes.get('/courses', requireAuth, requirePermission('catalog'), async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(courses).orderBy(asc(courses.sortOrder));
  return c.json({ courses: rows });
});

catalogRoutes.post('/courses', requireAuth, requirePermission('catalog'), async (c) => {
  const body = await parseJsonBody(c, courseCreateSchema);
  const db = getDb(c.env.DB);
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, body.categoryId))
    .limit(1);
  if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'التصنيف غير موجود');

  const id = crypto.randomUUID();
  const actor = c.get('user');

  await db.insert(courses).values({
    id,
    categoryId: body.categoryId,
    titleAr: body.titleAr,
    titleEn: body.titleEn,
    descriptionAr: body.descriptionAr ?? null,
    descriptionEn: body.descriptionEn ?? null,
    imageKey: body.imageKey ?? null,
    placementTestRequired: body.placementTestRequired,
    sortOrder: body.sortOrder,
    attributes: body.attributes ?? null,
  });

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `أضاف ${actor.name} كورس "${body.titleAr}"`,
    category: 'content',
  });

  const [created] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  return c.json({ course: created }, 201);
});

catalogRoutes.patch('/courses/:id', requireAuth, requirePermission('catalog'), async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, courseUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'COURSE_NOT_FOUND', 'الكورس غير موجود');

  await db.update(courses).set(body).where(eq(courses.id, id));
  const [updated] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  return c.json({ course: updated });
});

catalogRoutes.delete('/courses/:id', requireAuth, requirePermission('catalog'), async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'COURSE_NOT_FOUND', 'الكورس غير موجود');

  await db.delete(courses).where(eq(courses.id, id));
  return c.json({ success: true });
});

// Admin / Supervisor (catalog perm) CRUD: Groups
catalogRoutes.get('/groups', requireAuth, requirePermission('catalog'), async (c) => {
  const db = getDb(c.env.DB);
  const rows = await db.select().from(groups);
  return c.json({ groups: rows });
});

catalogRoutes.post('/groups', requireAuth, requirePermission('catalog'), async (c) => {
  const body = await parseJsonBody(c, groupCreateSchema);
  const db = getDb(c.env.DB);
  const [[course], [teacher]] = await Promise.all([
    db.select({ id: courses.id }).from(courses).where(eq(courses.id, body.courseId)).limit(1),
    db.select({ id: users.id }).from(users).where(eq(users.id, body.teacherId)).limit(1),
  ]);
  if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'الكورس غير موجود');
  if (!teacher) throw new AppError(404, 'TEACHER_NOT_FOUND', 'المعلم غير موجود');

  const id = crypto.randomUUID();
  const actor = c.get('user');

  const mergedAttributes = {
    ...(body.attributes ?? {}),
    sortOrder: body.sortOrder,
  };

  await db.insert(groups).values({
    id,
    courseId: body.courseId,
    teacherId: body.teacherId,
    title: body.title,
    imageKey: body.imageKey ?? null,
    capacity: body.capacity ?? null,
    billingModel: body.billingModel,
    price: body.price,
    chatLink: body.chatLink ?? null,
    chatLinkType: body.chatLinkType ?? null,
    isApproved: body.isApproved,
    attributes: mergedAttributes,
  });

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `أنشأ ${actor.name} مجموعة "${body.title}"`,
    category: 'content',
  });

  const [created] = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
  return c.json({ group: created }, 201);
});

catalogRoutes.patch('/groups/:id', requireAuth, requirePermission('catalog'), async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, groupUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');

  const { sortOrder, attributes, ...rest } = body;
  const nextAttributes =
    sortOrder !== undefined || attributes !== undefined
      ? {
          ...(existing.attributes ?? {}),
          ...(attributes ?? {}),
          ...(sortOrder !== undefined ? { sortOrder } : {}),
        }
      : existing.attributes;

  await db
    .update(groups)
    .set({
      ...rest,
      attributes: nextAttributes,
    })
    .where(eq(groups.id, id));

  const [updated] = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
  return c.json({ group: updated });
});

catalogRoutes.delete('/groups/:id', requireAuth, requirePermission('catalog'), async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');

  await db.delete(groups).where(eq(groups.id, id));
  return c.json({ success: true });
});
