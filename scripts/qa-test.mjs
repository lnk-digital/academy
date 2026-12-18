import { spawn, execSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const BASE_URL = 'http://127.0.0.1:8787';
const PASSWORD = 'Password123!';
const ADMIN_EMAIL = 'admin@academysource.dev';
const SUPERVISOR_EMAIL = 'sup1@academysource.dev';
const QA_STUDENT_EMAIL = 'qa.student@test.dev';
const QA_UNSUB_EMAIL = 'qa.unsub@test.dev';
const QA_TEACHER_EMAIL = 'qa.teacher@test.dev';

const results = [];

function record(name, passed, detail = '') {
  results.push({ name, passed, detail });
  const tag = passed ? '[PASS]' : '[FAIL]';
  console.log(`${tag} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!passed) {
    throw new Error(`QA assertion failed: ${name} (${detail})`);
  }
}

function assert(condition, name, detail = '') {
  if (!condition) {
    record(name, false, detail);
  }
}

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, data: json, raw: text };
}

async function isServerUp() {
  try {
    const res = await fetch(`${BASE_URL}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

function startApiServer() {
  const child = spawn(
    'npm.cmd',
    [
      '--workspace=apps/api',
      'run',
      'dev',
      '--',
      '--port',
      '8787',
      '--var',
      'R2_ACCOUNT_ID:qa_r2_account',
      '--var',
      'R2_ACCESS_KEY_ID:qa_r2_key',
      '--var',
      'R2_SECRET_ACCESS_KEY:qa_r2_secret',
      '--var',
      'R2_BUCKET_NAME:academy-source-media',
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
      windowsHide: true,
    }
  );

  child.stdout?.on('data', () => {});
  child.stderr?.on('data', () => {});
  return child;
}

function stopApiServer(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // ignore cleanup errors
  }
}

async function waitForHealth(timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerUp()) return;
    await sleep(500);
  }
  throw new Error('Timed out waiting for dev:api /api/health');
}

async function login(email, password = PASSWORD) {
  return api('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

async function cleanupQaUsers(adminToken) {
  const listRes = await api('/api/admin/users', { token: adminToken });
  if (listRes.status !== 200 || !Array.isArray(listRes.data?.users)) return;
  const qaEmails = new Set([QA_STUDENT_EMAIL, QA_UNSUB_EMAIL, QA_TEACHER_EMAIL]);
  for (const u of listRes.data.users) {
    if (qaEmails.has(u.email)) {
      await api(`/api/admin/users/${u.id}`, { method: 'DELETE', token: adminToken });
    }
  }
}

async function runQaSuite() {
  const adminLogin = await login(ADMIN_EMAIL);
  assert(adminLogin.status === 200 && adminLogin.data?.token, 'Admin login', `status=${adminLogin.status}`);
  const adminToken = adminLogin.data.token;

  const supLogin = await login(SUPERVISOR_EMAIL);
  assert(supLogin.status === 200 && supLogin.data?.token, 'Supervisor login', `status=${supLogin.status}`);
  const supToken = supLogin.data.token;

  await cleanupQaUsers(adminToken);

  // -------------------------------------------------------------------------
  // 1. Auth & Roles
  // -------------------------------------------------------------------------
  const regStudent = await api('/api/auth/register/student', {
    method: 'POST',
    body: {
      email: QA_STUDENT_EMAIL,
      password: PASSWORD,
      name: 'QA Student',
      phone: '01099998888',
      whatsapp: '01099998888',
    },
  });
  assert(regStudent.status === 201, '1.1 Register QA student', `status=${regStudent.status}`);
  const studentId = regStudent.data.user.id;

  const stuLogin = await login(QA_STUDENT_EMAIL);
  assert(stuLogin.status === 200 && stuLogin.data?.token, '1.2 Login QA student', `status=${stuLogin.status}`);
  const studentToken = stuLogin.data.token;

  const meRes = await api('/api/auth/me', { token: studentToken });
  assert(
    meRes.status === 200 && meRes.data?.user?.email === QA_STUDENT_EMAIL && meRes.data?.user?.role === 'student',
    '1.3 GET /api/auth/me',
    `status=${meRes.status}`
  );
  record('1. Auth & Roles (Student register, login, /me)', true);

  const regTeacher = await api('/api/auth/register/teacher', {
    method: 'POST',
    body: {
      email: QA_TEACHER_EMAIL,
      password: PASSWORD,
      name: 'QA Teacher',
      phone: '01077776666',
      whatsapp: '01077776666',
      teacherProfile: {
        job: 'مدرس رياضيات',
        specialty: 'الجبر والهندسة',
        subjects: ['الرياضيات'],
        bio: 'معلم رياضيات للمرحلة الثانوية بخبرة خمس سنوات.',
      },
    },
  });
  assert(regTeacher.status === 201, '1.4 Register QA teacher', `status=${regTeacher.status}`);
  const qaTeacherId = regTeacher.data.user.id;

  const blockedTeacherLogin = await login(QA_TEACHER_EMAIL);
  assert(
    blockedTeacherLogin.status === 403,
    '1.5 Teacher login blocked while pending_approval',
    `status=${blockedTeacherLogin.status}`
  );

  const approveTeacher = await api(`/api/admin/users/${qaTeacherId}/teacher-approval`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'approve' },
  });
  assert(approveTeacher.status === 200, '1.6 Admin approves QA teacher', `status=${approveTeacher.status}`);

  const teacherLogin = await login(QA_TEACHER_EMAIL);
  assert(teacherLogin.status === 200 && teacherLogin.data?.token, '1.7 Approved QA teacher login', `status=${teacherLogin.status}`);
  const qaTeacherToken = teacherLogin.data.token;
  record('1. Auth & Roles (Teacher pending block, admin approval, login)', true);

  // -------------------------------------------------------------------------
  // 2. Catalog & Payment Flow
  // -------------------------------------------------------------------------
  const groupsRes = await api('/api/catalog/groups', { token: adminToken });
  assert(groupsRes.status === 200 && Array.isArray(groupsRes.data?.groups), '2.0 Fetch groups');

  let targetGroup = null;
  let freeLecture = null;
  let paidLecture = null;

  for (const grp of groupsRes.data.groups) {
    if (grp.billingModel === 'free' || Number(grp.price) <= 0 || !grp.chatLink) continue;
    const lecRes = await api(`/api/content/groups/${grp.id}/lectures`, { token: adminToken });
    const lectures = lecRes.data?.lectures ?? [];
    const f = lectures.find((l) => l.isFree);
    const p = lectures.find((l) => !l.isFree);
    if (f && p) {
      targetGroup = grp;
      freeLecture = f;
      paidLecture = p;
      break;
    }
  }

  assert(Boolean(targetGroup && freeLecture && paidLecture), '2.0 Find paid group with free & paid lectures + chatLink');

  const submitPay1 = await api('/api/enrollments/payments', {
    method: 'POST',
    token: studentToken,
    body: {
      groupId: targetGroup.id,
      method: 'vodafone_cash',
      senderNumber: '01012345678',
      receiptKey: '/demo-images/receipt-sample.png',
    },
  });
  assert(submitPay1.status === 201, '2.1 Student submits payment', `status=${submitPay1.status}`);
  const pay1Id = submitPay1.data.payment.id;

  const supPayments = await api('/api/enrollments/payments?status=pending', { token: supToken });
  assert(supPayments.status === 200, '2.2 Supervisor fetches pending payments', `status=${supPayments.status}`);
  const foundPay = (supPayments.data?.payments ?? []).find((p) => p.id === pay1Id);
  assert(
    Boolean(
      foundPay &&
        foundPay.studentId === studentId &&
        foundPay.studentName &&
        foundPay.studentEmail === QA_STUDENT_EMAIL &&
        foundPay.studentPhone &&
        foundPay.studentWhatsapp &&
        foundPay.senderNumber === '01012345678' &&
        foundPay.method === 'vodafone_cash' &&
        foundPay.receiptUrl
    ),
    '2.3 All student & payment fields present in review list',
    JSON.stringify(foundPay ?? {})
  );

  const rejectPay1 = await api(`/api/enrollments/payments/${pay1Id}/review`, {
    method: 'POST',
    token: supToken,
    body: { action: 'reject', rejectionReason: 'صورة الإيصال غير واضحة' },
  });
  assert(rejectPay1.status === 200, '2.4 Supervisor rejects payment with reason', `status=${rejectPay1.status}`);

  const submitPay2 = await api('/api/enrollments/payments', {
    method: 'POST',
    token: studentToken,
    body: {
      groupId: targetGroup.id,
      method: 'instapay',
      senderNumber: '01087654321',
      receiptKey: '/demo-images/receipt-sample.png',
    },
  });
  assert(submitPay2.status === 201, '2.5 Student re-submits payment', `status=${submitPay2.status}`);
  const pay2Id = submitPay2.data.payment.id;

  const approvePay2 = await api(`/api/enrollments/payments/${pay2Id}/review`, {
    method: 'POST',
    token: adminToken,
    body: { action: 'approve' },
  });
  assert(approvePay2.status === 200, '2.6 Admin approves re-submitted payment', `status=${approvePay2.status}`);
  record('2. Catalog & Payment Flow (Submit, full student details, reject, resubmit, approve)', true);

  // -------------------------------------------------------------------------
  // 3. Player & Device Lock
  // -------------------------------------------------------------------------
  const regUnsub = await api('/api/auth/register/student', {
    method: 'POST',
    body: {
      email: QA_UNSUB_EMAIL,
      password: PASSWORD,
      name: 'QA Unsubscribed Student',
      phone: '01011112222',
    },
  });
  assert(regUnsub.status === 201, '3.0 Register unsubscribed student');
  const unsubLogin = await login(QA_UNSUB_EMAIL);
  const unsubToken = unsubLogin.data.token;

  const unsubPaid = await api('/api/player/launch', {
    method: 'POST',
    token: unsubToken,
    body: { lectureId: paidLecture.id },
  });
  assert(unsubPaid.status === 403, '3.1 Unsubscribed student blocked from paid lecture (403)', `status=${unsubPaid.status}`);

  const unsubFree = await api('/api/player/launch', {
    method: 'POST',
    token: unsubToken,
    body: { lectureId: freeLecture.id },
  });
  assert(unsubFree.status === 200, '3.2 Unsubscribed student allowed on free lecture (200)', `status=${unsubFree.status}`);

  const launch1 = await api('/api/player/launch', {
    method: 'POST',
    token: studentToken,
    body: { lectureId: paidLecture.id },
  });
  assert(
    launch1.status === 200 &&
      launch1.data?.token &&
      typeof launch1.data?.deepLink === 'string' &&
      launch1.data.deepLink.includes('&api='),
    '3.3 Approved student launches paid lecture with &api= in deepLink',
    `status=${launch1.status} deepLink=${launch1.data?.deepLink}`
  );

  const exchange1 = await api('/api/player/handshake', {
    method: 'POST',
    body: { token: launch1.data.token, device_id: 'device-A' },
  });
  assert(
    exchange1.status === 200 &&
      exchange1.data?.signed_video_url &&
      exchange1.data?.expires_in === 14400 &&
      typeof exchange1.data?.lecture_title === 'string' &&
      exchange1.data.lecture_title.length > 0 &&
      typeof exchange1.data?.watermark_text === 'string' &&
      exchange1.data.watermark_text.includes('QA Student') &&
      exchange1.data?.allow_offline === true,
    '3.4 Handshake with device-A returns LNK player contract fields',
    `status=${exchange1.status} keys=${Object.keys(exchange1.data ?? {}).join(',')}`
  );

  const reuseToken = await api('/api/player/handshake', {
    method: 'POST',
    body: { token: launch1.data.token, device_id: 'device-A' },
  });
  assert(
    reuseToken.status === 401 && reuseToken.data?.code === 'INVALID_OR_EXPIRED_TOKEN',
    '3.5 Reusing same launch token fails (401 INVALID_OR_EXPIRED_TOKEN)',
    `status=${reuseToken.status} code=${reuseToken.data?.code}`
  );

  const launch2 = await api('/api/player/launch', {
    method: 'POST',
    token: studentToken,
    body: { lectureId: paidLecture.id },
  });
  assert(launch2.status === 200 && launch2.data?.token, '3.6 Launch 2 for device-B test');

  const mismatch = await api('/api/player/handshake', {
    method: 'POST',
    body: { token: launch2.data.token, device_id: 'device-B' },
  });
  assert(
    mismatch.status === 403 &&
      mismatch.data?.code === 'DEVICE_MISMATCH' &&
      mismatch.data?.error?.code === 'DEVICE_MISMATCH',
    '3.7 Handshake with device-B fails (403 DEVICE_MISMATCH)',
    `status=${mismatch.status} code=${mismatch.data?.code}`
  );

  const unbind = await api(`/api/admin/users/${studentId}/unbind-device`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'QA test device switch' },
  });
  assert(unbind.status === 200, '3.8 Admin unbinds device', `status=${unbind.status}`);

  const launch3 = await api('/api/player/launch', {
    method: 'POST',
    token: studentToken,
    body: { lectureId: paidLecture.id },
  });
  const exchangeB = await api('/api/player/handshake', {
    method: 'POST',
    body: { token: launch3.data.token, device_id: 'device-B' },
  });
  assert(
    exchangeB.status === 200 && exchangeB.data?.signed_video_url,
    '3.9 Handshake with device-B succeeds after unbind',
    `status=${exchangeB.status}`
  );
  record('3. Player & Device Lock (Access control, exchange, replay block, device lock & unbind)', true);

  // -------------------------------------------------------------------------
  // 4. One-Time Chat Link
  // -------------------------------------------------------------------------
  const myEnrollments = await api('/api/enrollments/my', { token: studentToken });
  const activeSub = (myEnrollments.data?.subscriptions ?? []).find(
    (s) => s.groupId === targetGroup.id && s.status === 'active'
  );
  assert(Boolean(activeSub), '4.0 Find active subscription for chat link');

  const chat1 = await api(`/api/enrollments/subscriptions/${activeSub.id}/chat-link`, {
    method: 'POST',
    token: studentToken,
  });
  assert(chat1.status === 200 && chat1.data?.chatLink, '4.1 First chat-link call returns 200', `status=${chat1.status}`);

  const chat2 = await api(`/api/enrollments/subscriptions/${activeSub.id}/chat-link`, {
    method: 'POST',
    token: studentToken,
  });
  assert(chat2.status === 410, '4.2 Second chat-link call returns 410', `status=${chat2.status}`);
  record('4. One-Time Chat Link (200 first call, 410 second call)', true);

  // -------------------------------------------------------------------------
  // 5. Teacher & Isolation
  // -------------------------------------------------------------------------
  const coursesRes = await api('/api/catalog/courses', { token: adminToken });
  const firstCourseId = coursesRes.data?.courses?.[0]?.id;
  assert(Boolean(firstCourseId), '5.0 Find course for QA teacher group');

  const qaGroupRes = await api('/api/catalog/groups', {
    method: 'POST',
    token: adminToken,
    body: {
      courseId: firstCourseId,
      teacherId: qaTeacherId,
      title: 'مجموعة اختبار الجودة',
      billingModel: 'monthly',
      price: 200,
      isApproved: true,
    },
  });
  assert(qaGroupRes.status === 201, '5.0 Create group for QA teacher', `status=${qaGroupRes.status}`);
  const qaGroupId = qaGroupRes.data.group.id;

  const addStu = await api(`/api/content/groups/${qaGroupId}/students`, {
    method: 'POST',
    token: qaTeacherToken,
    body: { studentId, action: 'add', durationDays: 30 },
  });
  assert(addStu.status === 200, '5.1 Teacher adds student to group', `status=${addStu.status}`);

  const createNote = await api(`/api/content/groups/${qaGroupId}/students/${studentId}/private-notes`, {
    method: 'POST',
    token: qaTeacherToken,
    body: { note: 'ملاحظة سرية للمعلم فقط' },
  });
  assert(createNote.status === 201, '5.2 Teacher writes private note', `status=${createNote.status}`);

  const studentReadNote = await api(`/api/content/groups/${qaGroupId}/students/${studentId}/private-notes`, {
    token: studentToken,
  });
  assert(studentReadNote.status === 403, '5.3 Student blocked from reading private note (403)', `status=${studentReadNote.status}`);

  const removeStu = await api(`/api/content/groups/${qaGroupId}/students`, {
    method: 'POST',
    token: qaTeacherToken,
    body: { studentId, action: 'remove' },
  });
  assert(removeStu.status === 200, '5.4 Teacher removes student from group', `status=${removeStu.status}`);

  const auditRes = await api('/api/admin/audit-logs?category=enrollment&limit=10', { token: adminToken });
  const hasRosterAudit = (auditRes.data?.logs ?? []).some(
    (l) => typeof l.summary === 'string' && l.summary.includes('QA Teacher')
  );
  assert(auditRes.status === 200 && hasRosterAudit, '5.5 Audit log records human-readable teacher roster action');

  await api(`/api/catalog/groups/${qaGroupId}`, { method: 'DELETE', token: adminToken });
  record('5. Teacher & Isolation (Private note 403 for student, roster audit logs)', true);

  // -------------------------------------------------------------------------
  // 6. Support & Internal Comms
  // -------------------------------------------------------------------------
  const createTicket = await api('/api/support/tickets', {
    method: 'POST',
    token: studentToken,
    body: {
      subject: 'استفسار اختبار الجودة',
      body: 'تذكرة دعم فني لاختبار الصلاحيات.',
      targetRole: 'supervisor',
    },
  });
  assert(createTicket.status === 201 && createTicket.data?.ticket?.id, '6.1 Student creates ticket', `status=${createTicket.status}`);
  const ticketId = createTicket.data.ticket.id;

  const claimTicket = await api(`/api/support/tickets/${ticketId}/claim`, {
    method: 'POST',
    token: supToken,
  });
  assert(claimTicket.status === 200, '6.2 Supervisor claims ticket', `status=${claimTicket.status}`);

  const replyTicket = await api(`/api/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    token: supToken,
    body: { body: 'تم استلام طلبك وجاري المتابعة.' },
  });
  assert(replyTicket.status === 201 || replyTicket.status === 200, '6.3 Supervisor replies to ticket', `status=${replyTicket.status}`);

  const stuInternal = await api('/api/support/internal', { token: studentToken });
  assert(stuInternal.status === 403, '6.4 Student blocked from /api/support/internal (403)', `status=${stuInternal.status}`);

  const teaInternal = await api('/api/support/internal', { token: qaTeacherToken });
  assert(teaInternal.status === 200, '6.5 Teacher allowed on /api/support/internal (200)', `status=${teaInternal.status}`);

  const supInternal = await api('/api/support/internal', { token: supToken });
  assert(supInternal.status === 200, '6.6 Supervisor allowed on /api/support/internal (200)', `status=${supInternal.status}`);
  record('6. Support & Internal Comms (Ticket claim/reply, internal comms isolation)', true);

  // -------------------------------------------------------------------------
  // 7. Finance & Supervisor Security
  // -------------------------------------------------------------------------
  const supFin = await api('/api/finance/summary', { token: supToken });
  assert(supFin.status === 403, '7.1 Supervisor blocked from /api/finance/summary (403)', `status=${supFin.status}`);

  const supSettings = await api('/api/admin/settings', { token: supToken });
  assert(supSettings.status === 403, '7.2 Supervisor blocked from /api/admin/settings (403)', `status=${supSettings.status}`);

  const admFin = await api('/api/finance/summary', { token: adminToken });
  assert(admFin.status === 200, '7.3 Admin accesses /api/finance/summary (200)', `status=${admFin.status}`);

  const admExport = await api('/api/finance/export/payments', { token: adminToken });
  assert(admExport.status === 200, '7.4 Admin accesses /api/finance/export/payments (200)', `status=${admExport.status}`);
  record('7. Finance & Supervisor Security (Supervisor 403s, Admin 200s)', true);

  // Clean up QA users after test
  await cleanupQaUsers(adminToken);
}

async function main() {
  const alreadyRunning = await isServerUp();
  let child = null;

  try {
    if (!alreadyRunning) {
      console.log('Starting dev:api on http://127.0.0.1:8787 ...');
      child = startApiServer();
      await waitForHealth();
    } else {
      console.log('Using running API server at http://127.0.0.1:8787');
    }

    await runQaSuite();
    console.log('\n=== QA SUMMARY ===');
    console.log(`Passed: ${results.filter((r) => r.passed).length}/${results.length}`);
    process.exitCode = 0;
  } catch (err) {
    console.error('\nQA SUITE FAILED:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    stopApiServer(child);
  }
}

main();
