import { and, asc, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  assignments,
  assignmentSubmissions,
  examQuestions,
  exams,
  getDb,
  placementRules,
  users,
} from '../../db';
import { requireAuth, requireRole } from '../../core/auth-middleware';
import { AppError, parseJsonBody } from '../../core/errors';
import { resolveR2Config, signR2GetUrl } from '../../core/r2-signer';
import type { AppEnv } from '../../core/types';
import {
  assignmentCreateSchema,
  assignmentGradeSchema,
  assignmentSubmitSchema,
  assignmentUploadUrlSchema,
  examCreateSchema,
  examSubmitSchema,
  examUpdateSchema,
  placementRuleCreateSchema,
  questionCreateSchema,
  questionUpdateSchema,
} from './assessments.schemas';
import {
  assertAssessmentStaff,
  assertAssignmentsEnabled,
  createAssignmentUploadUrl,
  getExamForStudent,
  getGroupProgress,
  hasActiveSubscription,
  issueGroupCertificate,
  submitAssignmentWork,
  submitExamAttempt,
  verifyCertificateByCode,
} from './assessments.service';

export const assessmentsRoutes = new Hono<AppEnv>();

// Exams CRUD
assessmentsRoutes.get('/exams', requireAuth, async (c) => {
  const db = getDb(c.env.DB);
  const courseId = c.req.query('courseId');
  const groupId = c.req.query('groupId');
  const type = c.req.query('type');

  const conditions = [];
  if (courseId) conditions.push(eq(exams.courseId, courseId));
  if (groupId) conditions.push(eq(exams.groupId, groupId));
  if (type === 'placement' || type === 'regular' || type === 'final') {
    conditions.push(eq(exams.type, type));
  }

  const rows = await db
    .select()
    .from(exams)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  return c.json({ exams: rows });
});

assessmentsRoutes.post('/exams', requireAuth, async (c) => {
  const body = await parseJsonBody(c, examCreateSchema);
  await assertAssessmentStaff(c.env, c.get('user'), body.groupId);

  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();
  await db.insert(exams).values({
    id,
    courseId: body.courseId,
    groupId: body.groupId ?? null,
    title: body.title,
    type: body.type,
    passingScore: body.passingScore,
    scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
  });

  const [created] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  return c.json({ exam: created }, 201);
});

assessmentsRoutes.get('/exams/:id/manage', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [exam] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  await assertAssessmentStaff(c.env, c.get('user'), exam.groupId);

  const [questions, rules] = await Promise.all([
    db
      .select()
      .from(examQuestions)
      .where(eq(examQuestions.examId, id))
      .orderBy(asc(examQuestions.sortOrder)),
    db.select().from(placementRules).where(eq(placementRules.examId, id)),
  ]);

  return c.json({ exam, questions, placementRules: rules });
});

assessmentsRoutes.patch('/exams/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const body = await parseJsonBody(c, examUpdateSchema);
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  await assertAssessmentStaff(c.env, c.get('user'), existing.groupId);

  await db
    .update(exams)
    .set({
      ...body,
      scheduledAt:
        body.scheduledAt === undefined
          ? existing.scheduledAt
          : body.scheduledAt === null
            ? null
            : new Date(body.scheduledAt),
    })
    .where(eq(exams.id, id));

  const [updated] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  return c.json({ exam: updated });
});

assessmentsRoutes.delete('/exams/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  await assertAssessmentStaff(c.env, c.get('user'), existing.groupId);
  await db.delete(exams).where(eq(exams.id, id));
  return c.json({ success: true });
});

// Exam Questions CRUD (MCQ)
assessmentsRoutes.post('/exams/:examId/questions', requireAuth, async (c) => {
  const examId = c.req.param('examId');
  const db = getDb(c.env.DB);
  const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
  if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  await assertAssessmentStaff(c.env, c.get('user'), exam.groupId);
  const body = await parseJsonBody(c, questionCreateSchema);

  if (body.correctOptionIndex >= body.options.length) {
    throw new AppError(400, 'INVALID_OPTION_INDEX', 'رقم الإجابة الصحيحة خارج نطاق الخيارات');
  }

  const id = crypto.randomUUID();
  await db.insert(examQuestions).values({
    id,
    examId,
    question: body.question,
    options: body.options,
    correctOptionIndex: body.correctOptionIndex,
    sortOrder: body.sortOrder,
  });

  const [created] = await db.select().from(examQuestions).where(eq(examQuestions.id, id)).limit(1);
  return c.json({ question: created }, 201);
});

assessmentsRoutes.patch('/questions/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(examQuestions).where(eq(examQuestions.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'QUESTION_NOT_FOUND', 'السؤال غير موجود');

  const [exam] = await db.select().from(exams).where(eq(exams.id, existing.examId)).limit(1);
  await assertAssessmentStaff(c.env, c.get('user'), exam?.groupId);

  const body = await parseJsonBody(c, questionUpdateSchema);
  const nextOptions = body.options ?? existing.options;
  const nextCorrectIndex = body.correctOptionIndex ?? existing.correctOptionIndex;
  if (nextCorrectIndex >= nextOptions.length) {
    throw new AppError(400, 'INVALID_OPTION_INDEX', 'رقم الإجابة الصحيحة خارج نطاق الخيارات');
  }

  await db.update(examQuestions).set(body).where(eq(examQuestions.id, id));
  const [updated] = await db.select().from(examQuestions).where(eq(examQuestions.id, id)).limit(1);
  return c.json({ question: updated });
});

assessmentsRoutes.delete('/questions/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(examQuestions).where(eq(examQuestions.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'QUESTION_NOT_FOUND', 'السؤال غير موجود');

  const [exam] = await db.select().from(exams).where(eq(exams.id, existing.examId)).limit(1);
  await assertAssessmentStaff(c.env, c.get('user'), exam?.groupId);

  await db.delete(examQuestions).where(eq(examQuestions.id, id));
  return c.json({ success: true });
});

// Placement Rules
assessmentsRoutes.post('/exams/:examId/placement-rules', requireAuth, async (c) => {
  const examId = c.req.param('examId');
  const db = getDb(c.env.DB);
  const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
  if (!exam) throw new AppError(404, 'EXAM_NOT_FOUND', 'الاختبار غير موجود');

  await assertAssessmentStaff(c.env, c.get('user'), exam.groupId);
  const body = await parseJsonBody(c, placementRuleCreateSchema);

  const id = crypto.randomUUID();
  await db.insert(placementRules).values({
    id,
    examId,
    minScore: body.minScore,
    maxScore: body.maxScore,
    targetGroupId: body.targetGroupId,
    recommendationText: body.recommendationText,
  });

  const [created] = await db
    .select()
    .from(placementRules)
    .where(eq(placementRules.id, id))
    .limit(1);
  return c.json({ rule: created }, 201);
});

assessmentsRoutes.delete('/placement-rules/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [existing] = await db.select().from(placementRules).where(eq(placementRules.id, id)).limit(1);
  if (!existing) throw new AppError(404, 'RULE_NOT_FOUND', 'القاعدة غير موجودة');

  const [exam] = await db.select().from(exams).where(eq(exams.id, existing.examId)).limit(1);
  await assertAssessmentStaff(c.env, c.get('user'), exam?.groupId);

  await db.delete(placementRules).where(eq(placementRules.id, id));
  return c.json({ success: true });
});

// Take & Submit Exam
assessmentsRoutes.get('/exams/:id/take', requireAuth, async (c) => {
  const data = await getExamForStudent(c.env, c.get('user'), c.req.param('id'));
  return c.json(data);
});

assessmentsRoutes.post('/exams/:id/submit', requireAuth, async (c) => {
  const body = await parseJsonBody(c, examSubmitSchema);
  const result = await submitExamAttempt(c.env, c.get('user'), c.req.param('id'), body.answers);
  return c.json(result);
});

// Assignments (Feature-flagged)
assessmentsRoutes.get('/groups/:groupId/assignments', requireAuth, async (c) => {
  assertAssignmentsEnabled();
  const groupId = c.req.param('groupId');
  const user = c.get('user');

  if (user.role === 'student') {
    if (!(await hasActiveSubscription(c.env, user.id, groupId))) {
      throw new AppError(403, 'FORBIDDEN', 'يجب الاشتراك في المجموعة لعرض الواجبات');
    }
  } else {
    await assertAssessmentStaff(c.env, user, groupId);
  }

  const db = getDb(c.env.DB);
  const rows = await db
    .select()
    .from(assignments)
    .where(eq(assignments.groupId, groupId))
    .orderBy(asc(assignments.createdAt));
  return c.json({ assignments: rows });
});

assessmentsRoutes.post('/assignments', requireAuth, async (c) => {
  assertAssignmentsEnabled();
  const body = await parseJsonBody(c, assignmentCreateSchema);
  await assertAssessmentStaff(c.env, c.get('user'), body.groupId);

  const db = getDb(c.env.DB);
  const id = crypto.randomUUID();
  await db.insert(assignments).values({
    id,
    groupId: body.groupId,
    title: body.title,
    description: body.description ?? null,
    fileKey: body.fileKey ?? null,
    dueAt: body.dueAt ? new Date(body.dueAt) : null,
  });

  const [created] = await db.select().from(assignments).where(eq(assignments.id, id)).limit(1);
  return c.json({ assignment: created }, 201);
});

assessmentsRoutes.get('/assignments/:id/submissions', requireAuth, async (c) => {
  assertAssignmentsEnabled();
  const id = c.req.param('id');
  const db = getDb(c.env.DB);
  const [assignment] = await db
    .select()
    .from(assignments)
    .where(eq(assignments.id, id))
    .limit(1);
  if (!assignment) throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'الواجب غير موجود');

  await assertAssessmentStaff(c.env, c.get('user'), assignment.groupId);

  const rows = await db
    .select({
      id: assignmentSubmissions.id,
      assignmentId: assignmentSubmissions.assignmentId,
      studentId: assignmentSubmissions.studentId,
      studentName: users.name,
      studentEmail: users.email,
      fileKey: assignmentSubmissions.fileKey,
      audioKey: assignmentSubmissions.audioKey,
      feedbackText: assignmentSubmissions.feedbackText,
      feedbackAudioKey: assignmentSubmissions.feedbackAudioKey,
      grade: assignmentSubmissions.grade,
      submittedAt: assignmentSubmissions.submittedAt,
      gradedAt: assignmentSubmissions.gradedAt,
    })
    .from(assignmentSubmissions)
    .innerJoin(users, eq(assignmentSubmissions.studentId, users.id))
    .where(eq(assignmentSubmissions.assignmentId, id))
    .orderBy(desc(assignmentSubmissions.submittedAt));

  const r2Config = resolveR2Config(c.env);
  const submissions = await Promise.all(
    rows.map(async (row) => ({
      ...row,
      fileUrl: row.fileKey && r2Config ? await signR2GetUrl(r2Config, row.fileKey, 3600) : null,
      audioUrl: row.audioKey && r2Config ? await signR2GetUrl(r2Config, row.audioKey, 3600) : null,
      feedbackAudioUrl:
        row.feedbackAudioKey && r2Config
          ? await signR2GetUrl(r2Config, row.feedbackAudioKey, 3600)
          : null,
    }))
  );

  return c.json({ assignment, submissions });
});

assessmentsRoutes.post(
  '/assignments/:id/upload-url',
  requireAuth,
  requireRole('student'),
  async (c) => {
    const body = await parseJsonBody(c, assignmentUploadUrlSchema);
    const result = await createAssignmentUploadUrl(
      c.env,
      c.get('user').id,
      c.req.param('id'),
      body.kind,
      body.fileName
    );
    return c.json(result);
  }
);

assessmentsRoutes.post(
  '/assignments/:id/submit',
  requireAuth,
  requireRole('student'),
  async (c) => {
    const body = await parseJsonBody(c, assignmentSubmitSchema);
    const submission = await submitAssignmentWork(
      c.env,
      c.get('user'),
      c.req.param('id'),
      body
    );
    return c.json({ submission }, 201);
  }
);

assessmentsRoutes.post('/submissions/:id/grade', requireAuth, async (c) => {
  assertAssignmentsEnabled();
  const id = c.req.param('id');
  const body = await parseJsonBody(c, assignmentGradeSchema);
  const db = getDb(c.env.DB);

  const [sub] = await db
    .select()
    .from(assignmentSubmissions)
    .where(eq(assignmentSubmissions.id, id))
    .limit(1);
  if (!sub) throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'التسليم غير موجود');

  const [assignment] = await db
    .select()
    .from(assignments)
    .where(eq(assignments.id, sub.assignmentId))
    .limit(1);
  await assertAssessmentStaff(c.env, c.get('user'), assignment?.groupId);

  await db
    .update(assignmentSubmissions)
    .set({
      grade: body.grade,
      feedbackText: body.feedbackText ?? null,
      feedbackAudioKey: body.feedbackAudioKey ?? null,
      gradedAt: new Date(),
    })
    .where(eq(assignmentSubmissions.id, id));

  const [updated] = await db
    .select()
    .from(assignmentSubmissions)
    .where(eq(assignmentSubmissions.id, id))
    .limit(1);
  return c.json({ submission: updated });
});

// Attendance & Progress
assessmentsRoutes.get('/groups/:groupId/progress', requireAuth, async (c) => {
  const user = c.get('user');
  const groupId = c.req.param('groupId');
  const requestedStudentId = c.req.query('studentId');

  const targetStudentId =
    user.role === 'student' ? user.id : (requestedStudentId ?? user.id);

  if (user.role !== 'student' && requestedStudentId) {
    await assertAssessmentStaff(c.env, user, groupId);
  }

  const progress = await getGroupProgress(c.env, targetStudentId, groupId);
  return c.json(progress);
});

// Certificates
assessmentsRoutes.post(
  '/groups/:groupId/certificate',
  requireAuth,
  requireRole('student'),
  async (c) => {
    const certificate = await issueGroupCertificate(
      c.env,
      c.get('user'),
      c.req.param('groupId')
    );
    return c.json({ certificate });
  }
);

assessmentsRoutes.get('/certificates/verify/:code', async (c) => {
  const certificate = await verifyCertificateByCode(c.env, c.req.param('code'));
  return c.json({ certificate });
});
