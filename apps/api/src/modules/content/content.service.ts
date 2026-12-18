import { and, asc, eq, inArray, or } from 'drizzle-orm';
import {
  announcements,
  attachments,
  attendance,
  getDb,
  groups,
  lectures,
  notifications,
  privateNotes,
  subscriptions,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { hasPermission } from '../../core/auth-middleware';
import { AppError } from '../../core/errors';
import { resolveMediaUrl, resolveR2Config, signR2GetUrl, signR2PutUrl } from '../../core/r2-signer';
import type { AuthUser, WorkerBindings } from '../../core/types';

export async function assertGroupStaffAccess(
  env: WorkerBindings,
  user: AuthUser,
  groupId: string
) {
  const db = getDb(env.DB);
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) {
    throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');
  }

  if (user.role === 'teacher') {
    if (group.teacherId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'لا يمكنك إدارة محتوى مجموعة لا تخصك');
    }
    return group;
  }

  if (hasPermission(user, 'content', 'catalog')) {
    return group;
  }

  throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية لإدارة محتوى هذه المجموعة');
}

export async function hasActiveGroupSubscription(
  env: WorkerBindings,
  studentId: string,
  groupId: string
): Promise<boolean> {
  const db = getDb(env.DB);
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.studentId, studentId),
        eq(subscriptions.groupId, groupId),
        eq(subscriptions.status, 'active')
      )
    )
    .limit(1);

  if (!sub) return false;
  if (sub.expiresAt && sub.expiresAt.getTime() <= Date.now()) return false;
  return true;
}

export async function createContentUploadUrl(
  env: WorkerBindings,
  user: AuthUser,
  input: { kind: 'thumbnail' | 'video' | 'attachment'; groupId: string; fileName: string }
) {
  await assertGroupStaffAccess(env, user, input.groupId);

  const r2Config = resolveR2Config(env);
  if (!r2Config) {
    throw new AppError(500, 'R2_NOT_CONFIGURED', 'خدمة رفع الملفات غير مهيأة حالياً');
  }

  const rawExt = input.fileName.split('.').pop()?.toLowerCase() ?? 'bin';
  const safeExt = /^[a-z0-9]{2,6}$/.test(rawExt) ? rawExt : 'bin';
  const key = `content/${input.groupId}/${input.kind}/${crypto.randomUUID()}.${safeExt}`;
  const uploadUrl = await signR2PutUrl(r2Config, key, 1800);

  return { uploadUrl, key };
}

export async function getAttachmentDownloadUrl(
  env: WorkerBindings,
  attachmentId: string,
  user?: AuthUser
) {
  const db = getDb(env.DB);
  const [row] = await db
    .select({
      id: attachments.id,
      title: attachments.title,
      fileKey: attachments.fileKey,
      isFree: attachments.isFree,
      groupId: lectures.groupId,
      teacherId: groups.teacherId,
    })
    .from(attachments)
    .innerJoin(lectures, eq(attachments.lectureId, lectures.id))
    .innerJoin(groups, eq(lectures.groupId, groups.id))
    .where(eq(attachments.id, attachmentId))
    .limit(1);

  if (!row) {
    throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'المرفق غير موجود');
  }

  let allowed = row.isFree;
  if (!allowed && user) {
    if (
      hasPermission(user, 'content', 'catalog') ||
      (user.role === 'teacher' && row.teacherId === user.id)
    ) {
      allowed = true;
    } else if (user.role === 'student') {
      allowed = await hasActiveGroupSubscription(env, user.id, row.groupId);
    }
  }

  if (!allowed) {
    throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لتحميل هذا المرفق');
  }

  const r2Config = resolveR2Config(env);
  if (!r2Config) {
    throw new AppError(500, 'R2_NOT_CONFIGURED', 'خدمة تحميل الملفات غير مهيأة حالياً');
  }

  const downloadUrl = await signR2GetUrl(r2Config, row.fileKey, 300);
  return { downloadUrl, title: row.title };
}

export async function createGroupAnnouncement(
  env: WorkerBindings,
  actor: AuthUser,
  groupId: string,
  body: string
) {
  const group = await assertGroupStaffAccess(env, actor, groupId);
  const db = getDb(env.DB);
  const id = crypto.randomUUID();

  await db.insert(announcements).values({
    id,
    groupId,
    authorId: actor.id,
    body,
  });

  const activeSubs = await db
    .select({ studentId: subscriptions.studentId })
    .from(subscriptions)
    .where(and(eq(subscriptions.groupId, groupId), eq(subscriptions.status, 'active')));

  if (activeSubs.length > 0) {
    await db.insert(notifications).values(
      activeSubs.map((s) => ({
        id: crypto.randomUUID(),
        userId: s.studentId,
        title: `إعلان جديد في ${group.title}`,
        body: body.slice(0, 180),
        type: 'announcement',
      }))
    );
  }

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `نشر ${actor.name} إعلاناً جديداً لطلاب مجموعة "${group.title}"`,
    category: 'content',
  });

  const [created] = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1);
  return created;
}

export async function manageGroupStudentRoster(
  env: WorkerBindings,
  actor: AuthUser,
  groupId: string,
  input: { studentId: string; action: 'add' | 'remove'; durationDays?: number | null }
) {
  const db = getDb(env.DB);
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) {
    throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');
  }

  const isAllowed =
    (actor.role === 'teacher' && group.teacherId === actor.id) ||
    hasPermission(actor, 'students', 'content');

  if (!isAllowed) {
    throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية لإدارة طلاب هذه المجموعة');
  }

  const [student] = await db
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(or(eq(users.id, input.studentId), eq(users.email, input.studentId.toLowerCase())))
    .limit(1);

  if (!student || student.role !== 'student') {
    throw new AppError(404, 'STUDENT_NOT_FOUND', 'الطالب غير موجود');
  }

  const [existingSub] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.studentId, student.id), eq(subscriptions.groupId, groupId)))
    .limit(1);

  if (input.action === 'remove') {
    if (!existingSub) {
      throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'الطالب غير مسجل في هذه المجموعة');
    }

    await db
      .update(subscriptions)
      .set({ status: 'cancelled' })
      .where(eq(subscriptions.id, existingSub.id));

    await logAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      summary: `أزال ${actor.name} الطالب ${student.name} من مجموعة "${group.title}"`,
      category: 'enrollment',
    });

    return { action: 'removed', studentId: student.id, groupId };
  }

  const now = new Date();
  const expiresAt =
    input.durationDays != null
      ? new Date(now.getTime() + input.durationDays * 24 * 60 * 60 * 1000)
      : null;

  if (existingSub) {
    await db
      .update(subscriptions)
      .set({ status: 'active', startsAt: now, expiresAt })
      .where(eq(subscriptions.id, existingSub.id));
  } else {
    await db.insert(subscriptions).values({
      id: crypto.randomUUID(),
      studentId: student.id,
      groupId,
      status: 'active',
      startsAt: now,
      expiresAt,
    });
  }

  await logAudit(db, {
    actorId: actor.id,
    actorName: actor.name,
    summary: `أضاف ${actor.name} الطالب ${student.name} إلى مجموعة "${group.title}"`,
    category: 'enrollment',
  });

  return { action: 'added', studentId: student.id, groupId };
}

export async function getGroupLecturesForStaff(
  env: WorkerBindings,
  user: AuthUser,
  groupId: string
) {
  const group = await assertGroupStaffAccess(env, user, groupId);
  const db = getDb(env.DB);
  const r2Config = resolveR2Config(env);

  const lectureRows = await db
    .select()
    .from(lectures)
    .where(eq(lectures.groupId, groupId))
    .orderBy(asc(lectures.sortOrder));

  const lectureIds = lectureRows.map((l) => l.id);
  const [attachmentRows, attendanceRows] =
    lectureIds.length > 0
      ? await Promise.all([
          db.select().from(attachments).where(inArray(attachments.lectureId, lectureIds)),
          db
            .select({ lectureId: attendance.lectureId, studentId: attendance.studentId })
            .from(attendance)
            .where(eq(attendance.groupId, groupId)),
        ])
      : [[], []];

  const attachmentsByLecture = new Map<string, typeof attachmentRows>();
  for (const att of attachmentRows) {
    const list = attachmentsByLecture.get(att.lectureId) ?? [];
    list.push(att);
    attachmentsByLecture.set(att.lectureId, list);
  }

  const attendanceCountByLecture = new Map<string, number>();
  for (const row of attendanceRows) {
    attendanceCountByLecture.set(
      row.lectureId,
      (attendanceCountByLecture.get(row.lectureId) ?? 0) + 1
    );
  }

  const enrichedLectures = await Promise.all(
    lectureRows.map(async (lec) => ({
      ...lec,
      thumbnailUrl: await resolveMediaUrl(env, lec.thumbnailKey, 3600),
      attachments: attachmentsByLecture.get(lec.id) ?? [],
      attendanceCount: attendanceCountByLecture.get(lec.id) ?? 0,
    }))
  );

  return {
    group: {
      id: group.id,
      courseId: group.courseId,
      title: group.title,
      billingModel: group.billingModel,
      isApproved: group.isApproved,
      capacity: group.capacity,
    },
    lectures: enrichedLectures,
  };
}

export async function getGroupStudentsForStaff(
  env: WorkerBindings,
  user: AuthUser,
  groupId: string
) {
  await assertGroupStaffAccess(env, user, groupId);
  const db = getDb(env.DB);

  const [subRows, lectureRows, attendanceRows, noteRows] = await Promise.all([
    db
      .select({
        studentId: subscriptions.studentId,
        status: subscriptions.status,
        startsAt: subscriptions.startsAt,
        expiresAt: subscriptions.expiresAt,
        name: users.name,
        email: users.email,
        phone: users.phone,
      })
      .from(subscriptions)
      .innerJoin(users, eq(subscriptions.studentId, users.id))
      .where(eq(subscriptions.groupId, groupId)),
    db
      .select({ id: lectures.id, title: lectures.title })
      .from(lectures)
      .where(eq(lectures.groupId, groupId))
      .orderBy(asc(lectures.sortOrder)),
    db
      .select({ studentId: attendance.studentId, lectureId: attendance.lectureId })
      .from(attendance)
      .where(eq(attendance.groupId, groupId)),
    db
      .select({ studentId: privateNotes.studentId })
      .from(privateNotes)
      .where(eq(privateNotes.groupId, groupId)),
  ]);

  const totalLectures = lectureRows.length;
  const students = subRows.map((sub) => {
    const attendedLectureIds = attendanceRows
      .filter((a) => a.studentId === sub.studentId)
      .map((a) => a.lectureId);
    const attendedCount = new Set(attendedLectureIds).size;
    const progressPercent =
      totalLectures > 0 ? Math.min(100, Math.round((attendedCount / totalLectures) * 100)) : 0;
    const privateNotesCount = noteRows.filter((n) => n.studentId === sub.studentId).length;

    return {
      studentId: sub.studentId,
      name: sub.name,
      email: sub.email,
      phone: sub.phone,
      status: sub.status,
      startsAt: sub.startsAt,
      expiresAt: sub.expiresAt,
      attendedLectureIds,
      attendedCount,
      totalLectures,
      progressPercent,
      privateNotesCount,
    };
  });

  return {
    lectures: lectureRows,
    students,
  };
}
