import { asc, eq, inArray } from 'drizzle-orm';
import {
  attachments,
  attendance,
  categories,
  courses,
  getDb,
  groups,
  lectures,
  siteSettings,
  subscriptions,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { AppError } from '../../core/errors';
import { resolveMediaUrl } from '../../core/r2-signer';
import type { AuthUser, WorkerBindings } from '../../core/types';

async function signImageIfPossible(
  env: WorkerBindings,
  key: string | null | undefined
): Promise<string | null> {
  return resolveMediaUrl(env, key, 3600);
}

function getGroupSortOrder(attrs: Record<string, unknown> | null): number {
  const val = attrs?.sortOrder;
  return typeof val === 'number' ? val : 0;
}

export async function getLandingData(env: WorkerBindings) {
  const db = getDb(env.DB);

  const [settingsRows, categoryRows, courseRows, approvedGroups] = await Promise.all([
    db.select().from(siteSettings),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(courses).orderBy(asc(courses.sortOrder)),
    db.select().from(groups).where(eq(groups.isApproved, true)),
  ]);

  const settings: Record<string, unknown> = {};
  for (const row of settingsRows) {
    settings[row.key] = row.value;
  }

  const heroImageKey =
    typeof settings.heroImageKey === 'string' && settings.heroImageKey.length > 0
      ? settings.heroImageKey
      : null;
  settings.heroImageUrl = await signImageIfPossible(env, heroImageKey);

  const sortedGroups = [...approvedGroups].sort(
    (a, b) => getGroupSortOrder(a.attributes) - getGroupSortOrder(b.attributes)
  );

  const [categoriesWithUrls, coursesWithUrls, groupsWithUrls] = await Promise.all([
    Promise.all(
      categoryRows.map(async (cat) => ({
        ...cat,
        imageUrl: await signImageIfPossible(env, cat.imageKey),
      }))
    ),
    Promise.all(
      courseRows.map(async (course) => ({
        ...course,
        imageUrl: await signImageIfPossible(env, course.imageKey),
      }))
    ),
    Promise.all(
      sortedGroups.map(async (grp) => ({
        id: grp.id,
        courseId: grp.courseId,
        teacherId: grp.teacherId,
        title: grp.title,
        imageKey: grp.imageKey,
        imageUrl: await signImageIfPossible(env, grp.imageKey),
        capacity: grp.capacity,
        billingModel: grp.billingModel,
        price: grp.price,
        sortOrder: getGroupSortOrder(grp.attributes),
        attributes: grp.attributes,
      }))
    ),
  ]);

  return {
    siteSettings: settings,
    categories: categoriesWithUrls,
    courses: coursesWithUrls,
    groups: groupsWithUrls,
  };
}

export async function getCourseDetails(env: WorkerBindings, courseId: string) {
  const db = getDb(env.DB);

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);

  if (!course) {
    throw new AppError(404, 'COURSE_NOT_FOUND', 'الكورس غير موجود');
  }

  const approvedGroups = await db
    .select({
      id: groups.id,
      courseId: groups.courseId,
      teacherId: groups.teacherId,
      teacherName: users.name,
      teacherProfile: users.teacherProfile,
      title: groups.title,
      imageKey: groups.imageKey,
      capacity: groups.capacity,
      billingModel: groups.billingModel,
      price: groups.price,
      attributes: groups.attributes,
      createdAt: groups.createdAt,
    })
    .from(groups)
    .leftJoin(users, eq(groups.teacherId, users.id))
    .where(eq(groups.courseId, courseId));

  const visibleGroups = approvedGroups
    .filter((g) => true) // filtered below after fetching isApproved
    .sort((a, b) => getGroupSortOrder(a.attributes) - getGroupSortOrder(b.attributes));

  // Query approved status explicitly
  const approvedGroupIdsRows = await db
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.courseId, courseId));

  const fullApprovedRows = await db
    .select({
      id: groups.id,
      isApproved: groups.isApproved,
    })
    .from(groups)
    .where(eq(groups.courseId, courseId));

  const approvedSet = new Set(fullApprovedRows.filter((r) => r.isApproved).map((r) => r.id));
  const filteredGroups = visibleGroups.filter((g) => approvedSet.has(g.id));
  const groupIds = filteredGroups.map((g) => g.id);

  // Void unused variable warning
  void approvedGroupIdsRows;

  const lectureRows =
    groupIds.length > 0
      ? await db
          .select({
            id: lectures.id,
            groupId: lectures.groupId,
            title: lectures.title,
            description: lectures.description,
            thumbnailKey: lectures.thumbnailKey,
            isFree: lectures.isFree,
            scheduledAt: lectures.scheduledAt,
            sortOrder: lectures.sortOrder,
          })
          .from(lectures)
          .where(inArray(lectures.groupId, groupIds))
          .orderBy(asc(lectures.sortOrder))
      : [];

  const lectureIds = lectureRows.map((l) => l.id);
  const attachmentRows =
    lectureIds.length > 0
      ? await db
          .select({
            id: attachments.id,
            lectureId: attachments.lectureId,
            title: attachments.title,
            isFree: attachments.isFree,
          })
          .from(attachments)
          .where(inArray(attachments.lectureId, lectureIds))
      : [];

  const attachmentsByLecture = new Map<
    string,
    Array<{ id: string; title: string; isFree: boolean }>
  >();
  for (const att of attachmentRows) {
    const list = attachmentsByLecture.get(att.lectureId) ?? [];
    list.push({ id: att.id, title: att.title, isFree: att.isFree });
    attachmentsByLecture.set(att.lectureId, list);
  }

  const lecturesByGroup = new Map<string, Array<Record<string, unknown>>>();
  for (const lec of lectureRows) {
    const list = lecturesByGroup.get(lec.groupId) ?? [];
    list.push({
      id: lec.id,
      title: lec.title,
      description: lec.description,
      thumbnailUrl: await signImageIfPossible(env, lec.thumbnailKey),
      isFree: lec.isFree,
      scheduledAt: lec.scheduledAt,
      sortOrder: lec.sortOrder,
      attachments: attachmentsByLecture.get(lec.id) ?? [],
    });
    lecturesByGroup.set(lec.groupId, list);
  }

  const enrichedGroups = await Promise.all(
    filteredGroups.map(async (g) => ({
      id: g.id,
      courseId: g.courseId,
      teacherId: g.teacherId,
      teacherName: g.teacherName,
      teacherProfile: g.teacherProfile,
      title: g.title,
      imageKey: g.imageKey,
      imageUrl: await signImageIfPossible(env, g.imageKey),
      capacity: g.capacity,
      billingModel: g.billingModel,
      price: g.price,
      sortOrder: getGroupSortOrder(g.attributes),
      lectures: lecturesByGroup.get(g.id) ?? [],
    }))
  );

  return {
    course: {
      ...course,
      imageUrl: await signImageIfPossible(env, course.imageKey),
    },
    groups: enrichedGroups,
  };
}

export async function requestTeacherGroup(
  env: WorkerBindings,
  teacher: AuthUser,
  input: {
    id?: string;
    courseId: string;
    title: string;
    imageKey?: string | null;
    capacity?: number | null;
    billingModel: 'monthly' | 'one_time' | 'free';
    price: number;
    chatLink?: string | null;
    chatLinkType?: 'whatsapp' | 'telegram' | null;
    sortOrder: number;
    attributes?: Record<string, unknown> | null;
  }
) {
  const db = getDb(env.DB);
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.id, input.courseId))
    .limit(1);

  if (!course) {
    throw new AppError(404, 'COURSE_NOT_FOUND', 'الكورس المحدد غير موجود');
  }

  const mergedAttributes = {
    ...(input.attributes ?? {}),
    sortOrder: input.sortOrder,
  };

  if (input.id) {
    const [existing] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, input.id))
      .limit(1);

    if (!existing) {
      throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');
    }
    if (existing.teacherId !== teacher.id) {
      throw new AppError(403, 'FORBIDDEN', 'لا يمكنك تعديل مجموعة لا تخصك');
    }

    await db
      .update(groups)
      .set({
        courseId: input.courseId,
        title: input.title,
        imageKey: input.imageKey ?? existing.imageKey,
        capacity: input.capacity ?? existing.capacity,
        billingModel: input.billingModel,
        price: input.price,
        chatLink: input.chatLink ?? existing.chatLink,
        chatLinkType: input.chatLinkType ?? existing.chatLinkType,
        isApproved: false,
        attributes: mergedAttributes,
      })
      .where(eq(groups.id, input.id));

    await logAudit(db, {
      actorId: teacher.id,
      actorName: teacher.name,
      summary: `طلب المعلم ${teacher.name} تعديل المجموعة "${input.title}" وبانتظار موافقة الإدارة`,
      category: 'content',
    });

    const [updated] = await db.select().from(groups).where(eq(groups.id, input.id)).limit(1);
    return updated;
  }

  const id = crypto.randomUUID();
  await db.insert(groups).values({
    id,
    courseId: input.courseId,
    teacherId: teacher.id,
    title: input.title,
    imageKey: input.imageKey ?? null,
    capacity: input.capacity ?? null,
    billingModel: input.billingModel,
    price: input.price,
    chatLink: input.chatLink ?? null,
    chatLinkType: input.chatLinkType ?? null,
    isApproved: false,
    attributes: mergedAttributes,
  });

  await logAudit(db, {
    actorId: teacher.id,
    actorName: teacher.name,
    summary: `طلب المعلم ${teacher.name} إنشاء مجموعة جديدة "${input.title}" وبانتظار موافقة الإدارة`,
    category: 'content',
  });

  const [created] = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
  return created;
}

export async function getTeacherGroups(env: WorkerBindings, teacherId: string) {
  const db = getDb(env.DB);
  const [teacherGroups, courseRows] = await Promise.all([
    db.select().from(groups).where(eq(groups.teacherId, teacherId)),
    db.select({ id: courses.id, titleAr: courses.titleAr, titleEn: courses.titleEn }).from(courses).orderBy(asc(courses.sortOrder)),
  ]);

  const courseMap = new Map(courseRows.map((c) => [c.id, c]));
  const groupIds = teacherGroups.map((g) => g.id);

  const [subRows, lectureRows, attendanceRows] =
    groupIds.length > 0
      ? await Promise.all([
          db
            .select({ groupId: subscriptions.groupId, studentId: subscriptions.studentId, status: subscriptions.status })
            .from(subscriptions)
            .where(inArray(subscriptions.groupId, groupIds)),
          db
            .select({ id: lectures.id, groupId: lectures.groupId })
            .from(lectures)
            .where(inArray(lectures.groupId, groupIds)),
          db
            .select({ groupId: attendance.groupId, studentId: attendance.studentId, lectureId: attendance.lectureId })
            .from(attendance)
            .where(inArray(attendance.groupId, groupIds)),
        ])
      : [[], [], []];

  const enrichedGroups = await Promise.all(
    teacherGroups
      .sort((a, b) => getGroupSortOrder(a.attributes) - getGroupSortOrder(b.attributes))
      .map(async (g) => {
        const activeStudents = new Set(
          subRows.filter((s) => s.groupId === g.id && s.status === 'active').map((s) => s.studentId)
        );
        const groupLectures = lectureRows.filter((l) => l.groupId === g.id);
        const groupAttendance = attendanceRows.filter((a) => a.groupId === g.id);
        const possibleAttendance = activeStudents.size * groupLectures.length;
        const attendanceRate =
          possibleAttendance > 0
            ? Math.min(100, Math.round((groupAttendance.length / possibleAttendance) * 100))
            : 0;
        const course = courseMap.get(g.courseId);

        return {
          ...g,
          courseTitleAr: course?.titleAr ?? '',
          courseTitleEn: course?.titleEn ?? '',
          imageUrl: await signImageIfPossible(env, g.imageKey),
          studentCount: activeStudents.size,
          lectureCount: groupLectures.length,
          attendanceRate,
        };
      })
  );

  const activeGroups = enrichedGroups.filter((g) => g.isApproved);
  const pendingGroups = enrichedGroups.filter((g) => !g.isApproved);
  const totalStudents = new Set(
    subRows.filter((s) => s.status === 'active').map((s) => s.studentId)
  ).size;
  const groupsWithLectures = enrichedGroups.filter((g) => g.lectureCount > 0 && g.studentCount > 0);
  const averageAttendanceRate =
    groupsWithLectures.length > 0
      ? Math.round(
          groupsWithLectures.reduce((sum, g) => sum + g.attendanceRate, 0) / groupsWithLectures.length
        )
      : 0;

  return {
    groups: enrichedGroups,
    courses: courseRows,
    summary: {
      activeGroupsCount: activeGroups.length,
      pendingGroupsCount: pendingGroups.length,
      totalStudents,
      averageAttendanceRate,
    },
  };
}
