import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { featuresConfig } from '@config/features.config';
import {
  assignments,
  assignmentSubmissions,
  attendance,
  certificates,
  courses,
  examAttempts,
  examQuestions,
  exams,
  getDb,
  groups,
  lectures,
  placementRules,
  subscriptions,
  users,
} from '../../db';
import { logAudit } from '../../core/audit';
import { hasPermission } from '../../core/auth-middleware';
import { AppError } from '../../core/errors';
import { resolveR2Config, signR2PutUrl } from '../../core/r2-signer';
import type { AuthUser, WorkerBindings } from '../../core/types';

export function assertAssignmentsEnabled() {
  if (!featuresConfig.assignments) {
    throw new AppError(403, 'FEATURE_DISABLED', 'ميزة الواجبات غير مفعلة حالياً');
  }
}

export async function assertAssessmentStaff(
  env: WorkerBindings,
  user: AuthUser,
  groupId?: string | null
) {
  if (hasPermission(user, 'content', 'catalog')) return;

  if (user.role === 'teacher') {
    if (!groupId) {
      throw new AppError(403, 'FORBIDDEN', 'لا يمكنك إدارة تقييمات عامة لا تتبع لمجموعتك');
    }
    const db = getDb(env.DB);
    const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
    if (!group) throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');
    if (group.teacherId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'لا يمكنك إدارة تقييمات مجموعة لا تخصك');
    }
    return;
  }

  throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية لإدارة التقييمات');
}

export async function hasActiveSubscription(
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

export async function getExamForStudent(env: WorkerBindings, user: AuthUser, examId: string) {
  const db = getDb(env.DB);
  const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
  if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  if (exam.type !== 'placement' && user.role === 'student') {
    if (!exam.groupId || !(await hasActiveSubscription(env, user.id, exam.groupId))) {
      throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لدخول هذا الاختبار');
    }
  }

  const questions = await db
    .select({
      id: examQuestions.id,
      examId: examQuestions.examId,
      question: examQuestions.question,
      options: examQuestions.options,
      sortOrder: examQuestions.sortOrder,
    })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.sortOrder));

  return { exam, questions };
}

export async function submitExamAttempt(
  env: WorkerBindings,
  user: AuthUser,
  examId: string,
  answers: Record<string, number>
) {
  const db = getDb(env.DB);
  const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
  if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  if (exam.type !== 'placement' && user.role === 'student') {
    if (!exam.groupId || !(await hasActiveSubscription(env, user.id, exam.groupId))) {
      throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لتقديم هذا الاختبار');
    }
  }

  const questions = await db
    .select()
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.sortOrder));

  if (questions.length === 0) {
    throw new AppError(400, 'EMPTY_EXAM', 'لا توجد أسئلة في هذا الاختبار');
  }

  let correctCount = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctOptionIndex) {
      correctCount++;
    }
  }

  const percentage = Math.round((correctCount / questions.length) * 100);
  const passed = percentage >= exam.passingScore;
  const attemptId = crypto.randomUUID();

  await db.insert(examAttempts).values({
    id: attemptId,
    studentId: user.id,
    examId: exam.id,
    score: percentage,
    total: questions.length,
    passed,
    answers,
  });

  let recommendations: Array<{
    targetGroupId: string;
    groupTitle: string;
    recommendationText: string;
  }> = [];

  if (exam.type === 'placement') {
    recommendations = await db
      .select({
        targetGroupId: placementRules.targetGroupId,
        groupTitle: groups.title,
        recommendationText: placementRules.recommendationText,
      })
      .from(placementRules)
      .innerJoin(groups, eq(placementRules.targetGroupId, groups.id))
      .where(
        and(
          eq(placementRules.examId, exam.id),
          lte(placementRules.minScore, percentage),
          gte(placementRules.maxScore, percentage)
        )
      );
  }

  return {
    attemptId,
    score: percentage,
    correctCount,
    totalQuestions: questions.length,
    passed,
    ...(exam.type === 'placement' ? { recommendations } : {}),
  };
}

export async function getGroupProgress(env: WorkerBindings, studentId: string, groupId: string) {
  const db = getDb(env.DB);
  const [groupLectures, watchedRows] = await Promise.all([
    db
      .select({
        id: lectures.id,
        title: lectures.title,
        sortOrder: lectures.sortOrder,
        scheduledAt: lectures.scheduledAt,
      })
      .from(lectures)
      .where(eq(lectures.groupId, groupId))
      .orderBy(asc(lectures.sortOrder)),
    db
      .select({
        lectureId: attendance.lectureId,
        watchedAt: attendance.watchedAt,
      })
      .from(attendance)
      .where(and(eq(attendance.studentId, studentId), eq(attendance.groupId, groupId))),
  ]);

  const watchedMap = new Map(watchedRows.map((r) => [r.lectureId, r.watchedAt]));
  const watchedLectures = groupLectures
    .filter((l) => watchedMap.has(l.id))
    .map((l) => ({ ...l, watchedAt: watchedMap.get(l.id)! }));
  const remainingLectures = groupLectures.filter((l) => !watchedMap.has(l.id));

  const totalCount = groupLectures.length;
  const watchedCount = watchedLectures.length;
  const completionPercentage =
    totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;

  return {
    groupId,
    totalLectures: totalCount,
    watchedCount,
    completionPercentage,
    watchedLectures,
    remainingLectures,
  };
}

export async function issueGroupCertificate(
  env: WorkerBindings,
  student: AuthUser,
  groupId: string
) {
  if (!featuresConfig.certificates) {
    throw new AppError(403, 'FEATURE_DISABLED', 'ميزة الشهادات غير مفعلة حالياً');
  }

  const db = getDb(env.DB);
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) throw new AppError(404, 'GROUP_NOT_FOUND', 'المجموعة غير موجودة');

  const [existing] = await db
    .select()
    .from(certificates)
    .where(and(eq(certificates.studentId, student.id), eq(certificates.groupId, groupId)))
    .limit(1);

  if (existing) {
    return existing;
  }

  const progress = await getGroupProgress(env, student.id, groupId);
  if (progress.totalLectures === 0 || progress.completionPercentage < 100) {
    throw new AppError(
      400,
      'INCOMPLETE_LECTURES',
      'يجب إتمام مشاهدة جميع محاضرات المجموعة (100%) قبل استخراج الشهادة'
    );
  }

  const finalExams = await db
    .select({ id: exams.id })
    .from(exams)
    .where(and(eq(exams.groupId, groupId), eq(exams.type, 'final')));

  for (const finalExam of finalExams) {
    const [passedAttempt] = await db
      .select({ id: examAttempts.id })
      .from(examAttempts)
      .where(
        and(
          eq(examAttempts.studentId, student.id),
          eq(examAttempts.examId, finalExam.id),
          eq(examAttempts.passed, true)
        )
      )
      .limit(1);

    if (!passedAttempt) {
      throw new AppError(
        400,
        'FINAL_EXAM_REQUIRED',
        'يجب اجتياز الاختبار النهائي للمجموعة قبل استخراج الشهادة'
      );
    }
  }

  const id = crypto.randomUUID();
  const verificationCode = `CERT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  await db.insert(certificates).values({
    id,
    studentId: student.id,
    groupId,
    verificationCode,
  });

  await logAudit(db, {
    actorId: student.id,
    actorName: student.name,
    summary: `حصل الطالب ${student.name} على شهادة إتمام مجموعة "${group.title}"`,
    category: 'enrollment',
  });

  const [created] = await db
    .select()
    .from(certificates)
    .where(eq(certificates.id, id))
    .limit(1);

  return created;
}

export async function verifyCertificateByCode(env: WorkerBindings, code: string) {
  const db = getDb(env.DB);
  const [row] = await db
    .select({
      id: certificates.id,
      verificationCode: certificates.verificationCode,
      issuedAt: certificates.issuedAt,
      studentName: users.name,
      groupTitle: groups.title,
      courseTitleAr: courses.titleAr,
      courseTitleEn: courses.titleEn,
    })
    .from(certificates)
    .innerJoin(users, eq(certificates.studentId, users.id))
    .innerJoin(groups, eq(certificates.groupId, groups.id))
    .innerJoin(courses, eq(groups.courseId, courses.id))
    .where(eq(certificates.verificationCode, code.trim().toUpperCase()))
    .limit(1);

  if (!row) {
    throw new AppError(404, 'CERTIFICATE_NOT_FOUND', 'لم يتم العثور على شهادة بهذا الرمز');
  }

  return row;
}

export async function createAssignmentUploadUrl(
  env: WorkerBindings,
  studentId: string,
  assignmentId: string,
  kind: 'file' | 'audio',
  fileName: string
) {
  assertAssignmentsEnabled();
  const db = getDb(env.DB);
  const [assignment] = await db
    .select({ id: assignments.id, groupId: assignments.groupId })
    .from(assignments)
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!assignment) {
    throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'الواجب غير موجود');
  }
  if (!(await hasActiveSubscription(env, studentId, assignment.groupId))) {
    throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لرفع ملفات الواجب');
  }

  const r2Config = resolveR2Config(env);
  if (!r2Config) {
    throw new AppError(500, 'R2_NOT_CONFIGURED', 'خدمة رفع الملفات غير مهيأة حالياً');
  }

  const rawExt = fileName.split('.').pop()?.toLowerCase() ?? 'bin';
  const safeExt = /^[a-z0-9]{2,6}$/.test(rawExt) ? rawExt : 'bin';
  const key = `assignments/${assignmentId}/${studentId}/${kind}-${crypto.randomUUID()}.${safeExt}`;
  const uploadUrl = await signR2PutUrl(r2Config, key, 900);

  return { uploadUrl, key };
}

export async function submitAssignmentWork(
  env: WorkerBindings,
  student: AuthUser,
  assignmentId: string,
  input: { fileKey?: string | null; audioKey?: string | null }
) {
  assertAssignmentsEnabled();
  const db = getDb(env.DB);
  const [assignment] = await db
    .select()
    .from(assignments)
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!assignment) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'الواجب غير موجود');

  if (!(await hasActiveSubscription(env, student.id, assignment.groupId))) {
    throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لتسليم الواجب');
  }

  const expectedPrefix = `assignments/${assignmentId}/${student.id}/`;
  for (const key of [input.fileKey, input.audioKey]) {
    if (!key) continue;
    if (
      key.includes('..') ||
      key.includes('\\') ||
      key.includes('\0') ||
      !key.startsWith(expectedPrefix)
    ) {
      throw new AppError(400, 'INVALID_SUBMISSION_KEY', 'مسار ملف التسليم غير صالح');
    }
  }

  const id = crypto.randomUUID();
  await db.insert(assignmentSubmissions).values({
    id,
    assignmentId,
    studentId: student.id,
    fileKey: input.fileKey ?? null,
    audioKey: input.audioKey ?? null,
  });

  const [created] = await db
    .select()
    .from(assignmentSubmissions)
    .where(eq(assignmentSubmissions.id, id))
    .limit(1);
  return created;
}
