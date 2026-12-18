import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const API_URL = 'http://127.0.0.1:8787';
const WEB_URL = 'http://localhost:5173';
const PASSWORD = 'Password123!';

const latenciesMs = [];
let peakRssBytes = process.memoryUsage().rss;

const suiteResults = {
  A: { name: 'Suite A — LNK Player Protocol & Real MP4 Stream', passed: 0, failed: 0, checks: [] },
  B: { name: 'Suite B — Full UI End-to-End Journey (Playwright)', passed: 0, failed: 0, checks: [] },
  C: { name: 'Suite C — 10-Coworker Concurrent Stress & Race Tests', passed: 0, failed: 0, checks: [] },
};

function sampleMemory() {
  const rss = process.memoryUsage().rss;
  if (rss > peakRssBytes) peakRssBytes = rss;
}

function recordCheck(suiteKey, name, ok, detail = '') {
  sampleMemory();
  const suite = suiteResults[suiteKey];
  if (ok) {
    suite.passed += 1;
    suite.checks.push({ name, ok: true, detail });
    console.log(`  [PASS] [${suiteKey}] ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    suite.failed += 1;
    suite.checks.push({ name, ok: false, detail });
    console.error(`  [FAIL] [${suiteKey}] ${name}${detail ? ` — ${detail}` : ''}`);
    throw new Error(`[${suiteKey}] ${name} failed: ${detail}`);
  }
}

function assert(suiteKey, condition, name, detail = '') {
  if (!condition) {
    recordCheck(suiteKey, name, false, detail);
  } else {
    recordCheck(suiteKey, name, true, detail);
  }
}

async function apiFetch(path, { method = 'GET', token, body, headers: extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const url = path.startsWith('http') ? path : `${API_URL}${path}`;
  const t0 = performance.now();
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const dt = performance.now() - t0;
  latenciesMs.push(dt);
  sampleMemory();

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('video/') || contentType.includes('application/octet-stream')) {
    const buf = new Uint8Array(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer: buf, data: null };
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, headers: res.headers, data, raw: text };
}

async function loginApi(email, password = PASSWORD) {
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (res.status !== 200 || !res.data?.token) {
    throw new Error(`Login failed for ${email}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  }
  return res.data;
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // ignore cleanup errors
  }
}

function startService(args, label) {
  const child = spawn('npm.cmd', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
    windowsHide: true,
  });
  child.stdout?.on('data', () => {});
  child.stderr?.on('data', () => {});
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      // Only informational; cleanup kills intentionally
    }
  });
  console.log(`[BOOT] Started ${label} (pid=${child.pid ?? 'unknown'})`);
  return child;
}

async function waitForUrl(url, label, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) {
        console.log(`[READY] ${label} -> ${url} (${res.status})`);
        return;
      }
    } catch {
      // retry
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

async function runSuiteA() {
  console.log('\n=== Suite A: Exact LNK Player Protocol & Real Video Stream ===');

  const adminAuth = await loginApi('admin@academysource.dev');
  const studentAuth = await loginApi('student1@academysource.dev');
  const adminToken = adminAuth.token;
  const studentToken = studentAuth.token;
  const studentId = studentAuth.user.id;

  // Ensure student1 has no stale device binding before starting
  await apiFetch(`/api/admin/users/${studentId}/unbind-device`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'QA Suite A pre-clean' },
  });

  // Find an active subscription group + lecture for student1
  const myRes = await apiFetch('/api/enrollments/my', { token: studentToken });
  assert('A', myRes.status === 200, 'Fetch student1 enrollments', `status=${myRes.status}`);

  const activeSub = (myRes.data?.subscriptions || []).find((s) => s.status === 'active');
  assert('A', Boolean(activeSub?.groupId), 'Locate active subscription group for student1');
  const groupId = activeSub.groupId;

  const lecRes = await apiFetch(`/api/content/groups/${groupId}/lectures`, { token: adminToken });
  assert(
    'A',
    lecRes.status === 200 && Array.isArray(lecRes.data?.lectures) && lecRes.data.lectures.length > 0,
    'Fetch lectures for active group',
    `count=${lecRes.data?.lectures?.length ?? 0}`
  );
  const targetLecture = lecRes.data.lectures.find((l) => Boolean(l.videoKey)) || lecRes.data.lectures[0];
  const lectureId = targetLecture.id;

  // 1. POST /api/player/launch
  const launchRes = await apiFetch('/api/player/launch', {
    method: 'POST',
    token: studentToken,
    body: { lectureId },
  });
  assert(
    'A',
    launchRes.status === 200 &&
      typeof launchRes.data?.token === 'string' &&
      typeof launchRes.data?.deepLink === 'string' &&
      launchRes.data.deepLink.startsWith('secureplayer://play?token=') &&
      launchRes.data.deepLink.includes('&api='),
    'POST /api/player/launch returns valid deepLink',
    `deepLink=${launchRes.data?.deepLink?.slice(0, 52)}...`
  );

  const launchToken1 = launchRes.data.token;

  // 2. POST /api/player/handshake
  const handshakeRes = await apiFetch('/api/player/handshake', {
    method: 'POST',
    body: { token: launchToken1, device_id: 'qa-device-alpha' },
  });
  assert(
    'A',
    handshakeRes.status === 200 &&
      typeof handshakeRes.data?.signed_video_url === 'string' &&
      typeof handshakeRes.data?.expires_in === 'number' &&
      typeof handshakeRes.data?.lecture_title === 'string' &&
      typeof handshakeRes.data?.watermark_text === 'string' &&
      handshakeRes.data?.allow_offline === true,
    'POST /api/player/handshake returns signed_video_url & watermark metadata',
    `url=${handshakeRes.data?.signed_video_url}`
  );

  // 3. Range request on signed_video_url
  const streamRes = await apiFetch(handshakeRes.data.signed_video_url, {
    headers: { Range: 'bytes=0-1023' },
  });
  const contentType = streamRes.headers.get('content-type') || '';
  const acceptRanges = streamRes.headers.get('accept-ranges') || '';
  const contentRange = streamRes.headers.get('content-range') || '';
  const ftypAscii =
    streamRes.buffer && streamRes.buffer.length >= 8
      ? String.fromCharCode(
          streamRes.buffer[4],
          streamRes.buffer[5],
          streamRes.buffer[6],
          streamRes.buffer[7]
        )
      : '';

  assert(
    'A',
    streamRes.status === 206 &&
      contentType.includes('video/mp4') &&
      acceptRanges.includes('bytes') &&
      contentRange.startsWith('bytes 0-1023/') &&
      ftypAscii === 'ftyp',
    'GET signed_video_url with Range: bytes=0-1023 returns 206 MP4 (ftyp)',
    `status=${streamRes.status}, type=${contentType}, box=${ftypAscii}`
  );

  // 4. Token replay blocked (401)
  const replayRes = await apiFetch('/api/player/handshake', {
    method: 'POST',
    body: { token: launchToken1, device_id: 'qa-device-alpha' },
  });
  assert(
    'A',
    replayRes.status === 401,
    'Token replay blocked with 401',
    `status=${replayRes.status}, code=${replayRes.data?.code}`
  );

  // 5. Second device blocked (403 DEVICE_MISMATCH)
  const launchRes2 = await apiFetch('/api/player/launch', {
    method: 'POST',
    token: studentToken,
    body: { lectureId },
  });
  assert('A', launchRes2.status === 200, 'Second launch token issued');

  const mismatchRes = await apiFetch('/api/player/handshake', {
    method: 'POST',
    body: { token: launchRes2.data.token, device_id: 'qa-device-beta' },
  });
  assert(
    'A',
    mismatchRes.status === 403 && mismatchRes.data?.code === 'DEVICE_MISMATCH',
    'Second device blocked with 403 DEVICE_MISMATCH',
    `status=${mismatchRes.status}, code=${mismatchRes.data?.code}`
  );

  // 6. Admin unbind works
  const unbindRes = await apiFetch(`/api/admin/users/${studentId}/unbind-device`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'QA Suite A unbind verification' },
  });
  assert(
    'A',
    unbindRes.status === 200 && unbindRes.data?.success === true,
    'Admin unbind device succeeds (200)',
    `status=${unbindRes.status}`
  );

  const launchRes3 = await apiFetch('/api/player/launch', {
    method: 'POST',
    token: studentToken,
    body: { lectureId },
  });
  const reboundRes = await apiFetch('/api/player/handshake', {
    method: 'POST',
    body: { token: launchRes3.data.token, device_id: 'qa-device-beta' },
  });
  assert(
    'A',
    reboundRes.status === 200,
    'New device succeeds after admin unbind',
    `status=${reboundRes.status}`
  );

  // Cleanly unbind after Suite A
  await apiFetch(`/api/admin/users/${studentId}/unbind-device`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'QA Suite A post-clean' },
  });

  // 7. Verify attendance was auto-recorded
  const studentsRes = await apiFetch(`/api/content/groups/${groupId}/students`, {
    token: adminToken,
  });
  const studentEntry = (studentsRes.data?.students || []).find((s) => s.studentId === studentId);
  assert(
    'A',
    studentsRes.status === 200 &&
      Boolean(studentEntry) &&
      (studentEntry.attendedCount ?? 0) >= 1 &&
      Array.isArray(studentEntry.attendedLectureIds) &&
      studentEntry.attendedLectureIds.includes(lectureId),
    'Attendance auto-recorded for student1',
    `attendedCount=${studentEntry?.attendedCount ?? 0}`
  );
}

async function uiLogin(page, email, password = PASSWORD) {
  await page.goto(`${WEB_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(`${WEB_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !window.location.pathname.startsWith('/login'), {
    timeout: 15000,
  });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
}

async function runSuiteB() {
  console.log('\n=== Suite B: Full UI End-to-End Journey (Headless Playwright) ===');
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage', '--no-sandbox'],
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  const serverErrors = [];
  const console403Errors = [];
  let trackSupervisorConsole = false;

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('response', (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
    if (trackSupervisorConsole && res.status() === 403 && res.url().includes('/api/')) {
      console403Errors.push(`403 ${res.url()}`);
    }
  });

  page.on('console', (msg) => {
    if (trackSupervisorConsole && msg.type() === 'error' && msg.text().includes('403')) {
      console403Errors.push(msg.text());
    }
  });

  try {
    // 1. Public: Landing -> Courses -> Course Detail
    await page.goto(`${WEB_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    assert('B', (await page.locator('body').innerText()).trim().length > 50, 'Public Landing renders');

    await page.goto(`${WEB_URL}/courses`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    const courseLink = page.locator('a[href^="/courses/"]').first();
    await courseLink.waitFor({ state: 'visible', timeout: 10000 });
    await courseLink.click();
    await page.waitForURL(/\/courses\/.+/, { timeout: 10000 });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    assert('B', page.url().includes('/courses/'), 'Public Courses -> Course Detail navigation', page.url());

    // 2. Student journey
    await uiLogin(page, 'student1@academysource.dev');
    assert('B', page.url().includes('/student'), 'Student login -> Dashboard', page.url());

    // App Download Modal (Android APK only)
    const appModalBtn = page.getByRole('button', { name: /تحميل تطبيق|التطبيق|LNK Player/i }).first();
    await appModalBtn.waitFor({ state: 'visible', timeout: 10000 });
    await appModalBtn.click();
    const modalText = await page.locator('[role="dialog"], .fixed').last().innerText();
    const hasAndroid = /Android|APK/i.test(modalText);
    const hasIosOrDesktop = /iOS|App Store|Windows|macOS|\.exe|\.dmg/i.test(modalText);
    assert(
      'B',
      hasAndroid && !hasIosOrDesktop,
      'App Download Modal shows Android APK only',
      `hasAndroid=${hasAndroid}, hasIosOrDesktop=${hasIosOrDesktop}`
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // Group Learning -> Watch Lecture modal
    const groupLink = page.locator('a[href^="/student/groups/"]').first();
    await groupLink.waitFor({ state: 'visible', timeout: 10000 });
    await groupLink.click();
    await page.waitForURL(/\/student\/groups\/.+/, { timeout: 10000 });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    assert('B', page.url().includes('/student/groups/'), 'Student Group Learning loaded');

    const watchBtn = page.getByRole('button', { name: /مشاهدة|تشغيل/i }).first();
    await watchBtn.waitFor({ state: 'visible', timeout: 10000 });
    await watchBtn.click();
    await page.waitForTimeout(400);
    const watchModalText = await page.locator('body').innerText();
    assert(
      'B',
      /LNK Player|فتح المشغل|تحميل التطبيق/i.test(watchModalText),
      'Student Watch Lecture modal opens'
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // Subscriptions
    await page.goto(`${WEB_URL}/student/subscriptions`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    assert('B', page.url().includes('/student/subscriptions'), 'Student Subscriptions page loaded');

    // Support ticket creation
    await page.goto(`${WEB_URL}/student/support`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    const newTicketBtn = page.getByRole('button', { name: /تذكرة جديدة|فتح تذكرة|إرسال/i }).first();
    if (await newTicketBtn.isVisible().catch(() => false)) {
      await newTicketBtn.click().catch(() => {});
    }
    const subjectInput = page.locator('input[type="text"], input:not([type])').first();
    const bodyTextarea = page.locator('textarea').first();
    await subjectInput.waitFor({ state: 'visible', timeout: 10000 });
    await subjectInput.fill('اختبار دعم فني آلي');
    await bodyTextarea.fill('هذه رسالة اختبار من منظومة الجودة الآلية.');
    await page.locator('button[type="submit"]').first().click();
    await page.waitForTimeout(800);
    assert(
      'B',
      (await page.locator('body').innerText()).includes('اختبار دعم فني آلي'),
      'Student Support ticket created in UI'
    );

    // 3. Teacher journey
    await uiLogin(page, 'teacher1@academysource.dev');
    assert('B', page.url().includes('/teacher'), 'Teacher login -> Dashboard', page.url());

    const teacherGroupLink = page.locator('a[href^="/teacher/groups/"]').first();
    await teacherGroupLink.waitFor({ state: 'visible', timeout: 10000 });
    await teacherGroupLink.click();
    await page.waitForURL(/\/teacher\/groups\/.+/, { timeout: 10000 });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});

    for (const tabLabel of ['المحاضرات', 'الطلاب', 'الامتحانات', 'الإعلانات']) {
      const tabBtn = page.getByRole('button', { name: new RegExp(tabLabel) }).first();
      await tabBtn.waitFor({ state: 'visible', timeout: 10000 });
      await tabBtn.click();
      await page.waitForTimeout(250);
    }
    assert('B', true, 'Teacher Group Studio tabs (Lectures, Students, Exams, Announcements)');

    // 4. Supervisor journey (sup2: canApprovePayments + canHandleSupport, canViewFinance: false)
    trackSupervisorConsole = true;
    await uiLogin(page, 'sup2@academysource.dev');
    await page.goto(`${WEB_URL}/admin/payments`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    const paymentsText = await page.locator('body').innerText();
    // Verify full student details visible (phone/WhatsApp/sender/method/receipt or table/card labels)
    const hasPaymentDetails =
      /واتساب|WhatsApp|رقم المرسل|الطريقة|الإيصال|الهاتف|البريد/i.test(paymentsText) ||
      /010\d{8}/.test(paymentsText);
    assert('B', hasPaymentDetails, 'Supervisor Payments review shows full student/payment details');

    await page.goto(`${WEB_URL}/admin/support`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    assert('B', page.url().includes('/admin/support'), 'Supervisor Support tickets loaded');

    const navText = await page.locator('aside, nav').first().innerText().catch(() => '');
    const financeHidden = !/المالية|الإعدادات/.test(navText);
    assert(
      'B',
      financeHidden && console403Errors.length === 0,
      'Supervisor Finance/Settings hidden & zero 403 background console errors',
      `financeHidden=${financeHidden}, 403s=${console403Errors.length}`
    );
    trackSupervisorConsole = false;

    // 5. Admin journey
    await uiLogin(page, 'admin@academysource.dev');
    for (const path of ['/admin', '/admin/finance', '/admin/reports', '/admin/settings']) {
      await page.goto(`${WEB_URL}${path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      assert('B', page.url().includes(path), `Admin route ${path} rendered`);
    }

    assert(
      'B',
      pageErrors.length === 0 && serverErrors.length === 0,
      'Zero uncaught page errors and zero 5xx responses across UI E2E',
      `pageErrors=${pageErrors.length}, serverErrors=${serverErrors.length}`
    );
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
    sampleMemory();
  }
}

async function runSuiteC() {
  console.log('\n=== Suite C: 10-Coworker Concurrent Stress & Race-Condition Test ===');

  const emails = [
    'admin@academysource.dev',
    'sup1@academysource.dev',
    'sup2@academysource.dev',
    'teacher1@academysource.dev',
    'teacher2@academysource.dev',
    'student1@academysource.dev',
    'student2@academysource.dev',
    'student3@academysource.dev',
    'student4@academysource.dev',
    'student5@academysource.dev',
  ];

  // 10 concurrent logins
  const sessions = await Promise.all(emails.map((email) => loginApi(email)));
  assert('C', sessions.length === 10, '10 concurrent role sessions authenticated');

  const [admin, sup1, sup2, teacher1, teacher2, student1, student2, student3, student4, student5] =
    sessions;

  // Race Test 1: 2 Supervisors attempt to claim the exact same open support ticket simultaneously
  const createTicketRes = await apiFetch('/api/support/tickets', {
    method: 'POST',
    token: student1.token,
    body: {
      targetRole: 'supervisor',
      subject: 'Race Condition Ticket',
      body: 'Testing atomic ticket claim lock',
    },
  });
  assert(
    'C',
    createTicketRes.status === 201 && Boolean(createTicketRes.data?.ticket?.id),
    'Create open support ticket for race test'
  );
  const raceTicketId = createTicketRes.data.ticket.id;

  const claimResults = await Promise.all([
    apiFetch(`/api/support/tickets/${raceTicketId}/claim`, { method: 'POST', token: sup1.token }),
    apiFetch(`/api/support/tickets/${raceTicketId}/claim`, { method: 'POST', token: sup2.token }),
  ]);

  const claim200s = claimResults.filter((r) => r.status === 200);
  const claimRejected = claimResults.filter((r) => r.status === 409 || r.status === 400);
  const claim500s = claimResults.filter((r) => r.status >= 500);

  assert(
    'C',
    claim200s.length === 1 && claimRejected.length === 1 && claim500s.length === 0,
    'Race Test 1: Exactly ONE supervisor wins ticket claim, other cleanly rejected (409/400)',
    `statuses=${claimResults.map((r) => r.status).join(',')}`
  );

  // Race Test 2: 5 simultaneous POST /api/player/handshake with the exact same one-time token
  const s1Enroll = await apiFetch('/api/enrollments/my', { token: student1.token });
  const activeGroupId = (s1Enroll.data?.subscriptions || []).find((s) => s.status === 'active')?.groupId;
  const lecList = await apiFetch(`/api/content/groups/${activeGroupId}/lectures`, {
    token: admin.token,
  });
  const lecId = (lecList.data?.lectures || [])[0]?.id;

  const raceLaunch = await apiFetch('/api/player/launch', {
    method: 'POST',
    token: student1.token,
    body: { lectureId: lecId },
  });
  assert('C', raceLaunch.status === 200, 'Issue one-time token for 5x handshake race test');

  const handshakeBurst = await Promise.all(
    Array.from({ length: 5 }, () =>
      apiFetch('/api/player/handshake', {
        method: 'POST',
        body: { token: raceLaunch.data.token, device_id: 'qa-race-device' },
      })
    )
  );

  const hs200s = handshakeBurst.filter((r) => r.status === 200);
  const hs401s = handshakeBurst.filter((r) => r.status === 401);
  assert(
    'C',
    hs200s.length <= 1 && hs200s.length === 1 && hs401s.length === 4,
    'Race Test 2: Exactly 1 of 5 simultaneous handshakes succeeds (200) & 4 fail (401)',
    `statuses=${handshakeBurst.map((r) => r.status).join(',')}`
  );

  // Unbind student1 after race test
  await apiFetch(`/api/admin/users/${student1.user.id}/unbind-device`, {
    method: 'POST',
    token: admin.token,
    body: { reason: 'QA Suite C cleanup' },
  });

  // Concurrent read/write load across 10 workers
  const tGroups = await apiFetch('/api/catalog/teacher/groups', { token: teacher1.token });
  const tGroupId = tGroups.data?.groups?.[0]?.id || activeGroupId;

  const loadTasks = [
    // Admin: finance summary + reports + catalog
    apiFetch('/api/finance/summary', { token: admin.token }),
    apiFetch('/api/admin/reports', { token: admin.token }),
    // Supervisors: notifications + payments queue
    apiFetch('/api/support/notifications', { token: sup1.token }),
    apiFetch('/api/enrollments/payments', { token: sup2.token }),
    // Teachers: group lectures + students + notifications
    apiFetch(`/api/content/groups/${tGroupId}/lectures`, { token: teacher1.token }),
    apiFetch('/api/support/notifications', { token: teacher2.token }),
    // Students: catalog landing + enrollments + notifications + ticket write
    apiFetch('/api/catalog/landing', { token: student1.token }),
    apiFetch('/api/enrollments/my', { token: student2.token }),
    apiFetch('/api/support/notifications', { token: student3.token }),
    apiFetch('/api/catalog/landing', { token: student4.token }),
    apiFetch('/api/support/tickets', {
      method: 'POST',
      token: student5.token,
      body: {
        targetRole: 'supervisor',
        subject: 'Concurrent Load Ticket',
        body: 'Concurrent write verification',
      },
    }),
  ];

  const loadResults = await Promise.all(loadTasks);
  const serverErrs = loadResults.filter((r) => r.status >= 500);
  const unexpectedErrs = loadResults.filter((r) => r.status >= 400);
  assert(
    'C',
    serverErrs.length === 0 && unexpectedErrs.length === 0,
    '10-worker concurrent read/write load completes with zero 4xx/5xx errors',
    `statuses=${loadResults.map((r) => r.status).join(',')}`
  );
}

function computeStats() {
  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avg = sorted.length ? sum / sorted.length : 0;
  const p95Idx = sorted.length ? Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95)) : 0;
  const p95 = sorted.length ? sorted[p95Idx] : 0;
  const max = sorted.length ? sorted[sorted.length - 1] : 0;
  const peakRamMb = peakRssBytes / (1024 * 1024);
  return {
    totalRequests: sorted.length,
    avgMs: Number(avg.toFixed(1)),
    p95Ms: Number(p95.toFixed(1)),
    maxMs: Number(max.toFixed(1)),
    peakRamMb: Number(peakRamMb.toFixed(1)),
  };
}

async function main() {
  let apiChild = null;
  let webChild = null;
  let exitCode = 0;

  const cleanup = () => {
    killProcessTree(webChild);
    killProcessTree(apiChild);
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(143);
  });

  try {
    apiChild = startService(['--workspace=apps/api', 'run', 'dev', '--', '--port', '8787'], 'dev:api');
    webChild = startService(['--workspace=apps/web', 'run', 'dev', '--', '--port', '5173'], 'dev:web');

    await waitForUrl(`${API_URL}/api/health`, 'dev:api');
    await waitForUrl(`${WEB_URL}/`, 'dev:web');

    await runSuiteA();
    await runSuiteB();
    await runSuiteC();
  } catch (err) {
    exitCode = 1;
    console.error('\n[QA SUITE ABORTED]', err instanceof Error ? err.message : err);
  } finally {
    cleanup();
  }

  const stats = computeStats();
  console.log('\n================ QA SUMMARY ================');
  for (const key of ['A', 'B', 'C']) {
    const s = suiteResults[key];
    console.log(`${s.name}: ${s.passed} PASS, ${s.failed} FAIL`);
  }
  console.log(
    `Metrics: requests=${stats.totalRequests}, avg=${stats.avgMs}ms, p95=${stats.p95Ms}ms, max=${stats.maxMs}ms, peakNodeRSS=${stats.peakRamMb}MB`
  );
  console.log('============================================');

  process.exit(exitCode);
}

main();
