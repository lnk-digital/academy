import { and, eq, gt, isNull } from 'drizzle-orm';
import {
  attendance,
  courses,
  getDb,
  groups,
  launchTokens,
  lectures,
  subscriptions,
  users,
} from '../../db';
import { generateRandomToken } from '../../core/crypto';
import { AppError } from '../../core/errors';
import { resolveR2Config, signR2GetUrl } from '../../core/r2-signer';
import type { AuthUser, WorkerBindings } from '../../core/types';

async function checkStudentLectureAccess(
  env: WorkerBindings,
  userId: string,
  groupId: string,
  isFree: boolean
): Promise<boolean> {
  if (isFree) return true;
  const db = getDb(env.DB);
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.studentId, userId),
        eq(subscriptions.groupId, groupId),
        eq(subscriptions.status, 'active')
      )
    )
    .limit(1);

  if (!sub) return false;
  if (sub.expiresAt && sub.expiresAt.getTime() <= Date.now()) return false;
  return true;
}

export async function createLaunchToken(
  env: WorkerBindings,
  user: AuthUser,
  lectureId: string,
  apiBaseUrl: string
) {
  const db = getDb(env.DB);
  const [lecture] = await db
    .select()
    .from(lectures)
    .where(eq(lectures.id, lectureId))
    .limit(1);

  if (!lecture) {
    throw new AppError(404, 'LECTURE_NOT_FOUND', 'المحاضرة غير موجودة');
  }

  if (user.role === 'student') {
    const allowed = await checkStudentLectureAccess(env, user.id, lecture.groupId, lecture.isFree);
    if (!allowed) {
      throw new AppError(403, 'SUBSCRIPTION_REQUIRED', 'يجب الاشتراك في المجموعة لمشاهدة هذه المحاضرة');
    }
  } else if (user.role === 'teacher' && !lecture.isFree) {
    const [group] = await db
      .select({ teacherId: groups.teacherId })
      .from(groups)
      .where(eq(groups.id, lecture.groupId))
      .limit(1);
    if (!group || group.teacherId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية للوصول إلى هذه المحاضرة');
    }
  }

  const token = `lnk_lt_${generateRandomToken(24)}`;
  const expiresAt = new Date(Date.now() + 60_000);

  await db.insert(launchTokens).values({
    token,
    userId: user.id,
    lectureId: lecture.id,
    expiresAt,
  });

  const normalizedApiBaseUrl = apiBaseUrl.trim().replace(/\/+$/, '');

  return {
    token,
    launchToken: token,
    expiresInSeconds: 60,
    deepLink: `secureplayer://play?token=${encodeURIComponent(token)}&api=${encodeURIComponent(normalizedApiBaseUrl)}`,
  };
}

export async function exchangeLaunchToken(
  env: WorkerBindings,
  input: { token: string; deviceId: string },
  apiBaseUrl?: string
) {
  const db = getDb(env.DB);
  const now = new Date();

  const [tokenRow] = await db
    .update(launchTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(launchTokens.token, input.token),
        isNull(launchTokens.usedAt),
        gt(launchTokens.expiresAt, now)
      )
    )
    .returning();

  if (!tokenRow) {
    throw new AppError(
      401,
      'INVALID_OR_EXPIRED_TOKEN',
      'رابط التشغيل منتهي الصلاحية أو تم استخدامه مسبقاً'
    );
  }

  const [[user], [lecture]] = await Promise.all([
    db.select().from(users).where(eq(users.id, tokenRow.userId)).limit(1),
    db.select().from(lectures).where(eq(lectures.id, tokenRow.lectureId)).limit(1),
  ]);

  if (!user || user.status !== 'active') {
    throw new AppError(401, 'UNAUTHORIZED', 'الحساب غير متاح');
  }
  if (!lecture) {
    throw new AppError(404, 'LECTURE_NOT_FOUND', 'المحاضرة غير موجودة');
  }

  if (user.role === 'student') {
    const allowed = await checkStudentLectureAccess(env, user.id, lecture.groupId, lecture.isFree);
    if (!allowed) {
      throw new AppError(403, 'SUBSCRIPTION_REQUIRED', 'الاشتراك غير نشط لمشاهدة هذه المحاضرة');
    }
  }

  // Single-device binding strictly on LNK Player exchange (atomic to prevent TOCTOU races)
  if (!user.boundDeviceId) {
    const [bound] = await db
      .update(users)
      .set({ boundDeviceId: input.deviceId })
      .where(and(eq(users.id, user.id), isNull(users.boundDeviceId)))
      .returning({ boundDeviceId: users.boundDeviceId });

    if (!bound) {
      const [freshUser] = await db
        .select({ boundDeviceId: users.boundDeviceId })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);
      if (!freshUser || freshUser.boundDeviceId !== input.deviceId) {
        throw new AppError(
          403,
          'DEVICE_MISMATCH',
          'هذا الحساب مرتبط بجهاز آخر بالفعل. يرجى التواصل مع الإدارة لفك ارتباط الجهاز السابق'
        );
      }
    }
  } else if (user.boundDeviceId !== input.deviceId) {
    throw new AppError(
      403,
      'DEVICE_MISMATCH',
      'هذا الحساب مرتبط بجهاز آخر بالفعل. يرجى التواصل مع الإدارة لفك ارتباط الجهاز السابق'
    );
  }

  // Auto-mark lecture attendance for students
  if (user.role === 'student') {
    await db
      .insert(attendance)
      .values({
        id: crypto.randomUUID(),
        studentId: user.id,
        lectureId: lecture.id,
        groupId: lecture.groupId,
        watchedAt: now,
      })
      .onConflictDoNothing();
  }

  if (!lecture.videoKey) {
    throw new AppError(404, 'VIDEO_NOT_FOUND', 'ملف الفيديو غير متوفر لهذه المحاضرة');
  }

  const streamExpiresInSeconds = 14400;
  const r2Config = resolveR2Config(env);
  let signedUrl: string;
  if (r2Config) {
    signedUrl = await signR2GetUrl(r2Config, lecture.videoKey, streamExpiresInSeconds);
  } else {
    const baseUrl = (apiBaseUrl || env.PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
    signedUrl = `${baseUrl}/api/player/dev-stream/${encodeURIComponent(tokenRow.token)}`;
  }

  const [groupRow] = await db
    .select({
      groupTitle: groups.title,
      courseTitleAr: courses.titleAr,
      courseTitleEn: courses.titleEn,
    })
    .from(groups)
    .innerJoin(courses, eq(groups.courseId, courses.id))
    .where(eq(groups.id, lecture.groupId))
    .limit(1);

  const watermarkText = `${user.name} | ${user.phone || user.email}`;

  return {
    // LNK Player (Flutter) HandshakeResponse.fromJson contract
    signed_video_url: signedUrl,
    expires_in: streamExpiresInSeconds,
    lecture_title: lecture.title,
    watermark_text: watermarkText,
    allow_offline: true,

    // Legacy / web-compatible fields
    signedUrl,
    streamUrl: signedUrl,
    streamExpiresInSeconds,
    watermark: {
      name: user.name,
      phone: user.phone ?? '',
      userId: user.id,
    },
    lectureMeta: {
      id: lecture.id,
      title: lecture.title,
      courseTitle: groupRow?.courseTitleAr ?? '',
      groupTitle: groupRow?.groupTitle ?? '',
    },
  };
}
