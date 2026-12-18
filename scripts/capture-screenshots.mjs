import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const outRoot = resolve(rootDir, 'screenshot');

const API_URL = 'http://127.0.0.1:8787';
const WEB_URL = 'http://localhost:5173';
const VIEWPORT = { width: 1440, height: 900 };

const consoleErrors = [];
const pageErrors = [];
const apiErrors = [];
const skipped = [];
const captured = {}; // folder -> string[]

let allowExpectedApiError = false;

function recordShot(folder, filename) {
  if (!captured[folder]) captured[folder] = [];
  captured[folder].push(filename);
  console.log(`  [CAP] ${folder}/${filename}`);
}

function logSkip(context, reason) {
  const msg = `${context}: ${reason}`;
  skipped.push(msg);
  console.warn(`  [SKIP] ${msg}`);
}

async function safeStep(name, fn) {
  try {
    await fn();
  } catch (err) {
    logSkip(name, err instanceof Error ? err.message.split('\n')[0] : String(err));
  }
}

function killProcessTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
    } else {
      process.kill(-child.pid, 'SIGTERM');
    }
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
}

async function waitForUrl(url, label, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) {
        console.log(`[READY] ${label} (${url} -> ${res.status})`);
        return;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

async function waitForPageReady(page) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page
    .evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((res) => {
            const done = () => res();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            setTimeout(done, 4000);
          });
        })
      );
    })
    .catch(() => {});
  await page.waitForTimeout(250);
}

async function capture(page, folder, filename) {
  await waitForPageReady(page);
  const dir = resolve(outRoot, folder);
  mkdirSync(dir, { recursive: true });
  const filePath = resolve(dir, filename);
  await page.screenshot({ path: filePath, fullPage: true });
  recordShot(folder, filename);
}

async function gotoAndCapture(page, urlPath, folder, filename) {
  await page.goto(`${WEB_URL}${urlPath}`, { waitUntil: 'domcontentloaded' });
  await waitForPageReady(page);
  await capture(page, folder, filename);
}

async function closeActiveModal(page) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const dialog = page.locator('[role="dialog"]').first();
  if (await dialog.isVisible().catch(() => false)) {
    const closeBtn = dialog
      .locator('button[aria-label="إغلاق"], button[aria-label="Close"], button:has-text("إلغاء"), button:has-text("Cancel")')
      .first();
    if (await closeBtn.isVisible().catch(() => false)) {
      await closeBtn.click();
      await page.waitForTimeout(200);
    }
  }
}

async function captureModal(page, folder, filename, triggerLocator, beforeCaptureFn) {
  const count = await triggerLocator.count();
  if (count === 0) {
    logSkip(`${folder}/${filename}`, 'Trigger not found');
    return false;
  }
  const target = triggerLocator.first();
  if (!(await target.isVisible().catch(() => false))) {
    logSkip(`${folder}/${filename}`, 'Trigger not visible');
    return false;
  }
  await target.click();
  await page.waitForTimeout(300);
  if (beforeCaptureFn) {
    await beforeCaptureFn(page);
  }
  await capture(page, folder, filename);
  await closeActiveModal(page);
  return true;
}

async function createRoleContext(browser, roleLabel) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      if (allowExpectedApiError) return;
      consoleErrors.push(`[${roleLabel}] console.error: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(`[${roleLabel}] pageerror: ${err.message}`);
  });
  page.on('response', (res) => {
    const status = res.status();
    if (status >= 400 && res.url().includes('/api/')) {
      if (allowExpectedApiError) return;
      apiErrors.push(`[${roleLabel}] HTTP ${status} ${res.url()}`);
    }
  });

  return { context, page };
}

async function loginAs(page, email, password = 'Password123!') {
  await page.goto(`${WEB_URL}/login`, { waitUntil: 'domcontentloaded' });
  await waitForPageReady(page);
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15000 });
  await waitForPageReady(page);
}

// ============================================================================
// 01 - PUBLIC FLOW
// ============================================================================
async function runPublicFlow(browser) {
  console.log('\n=== 01-public ===');
  const folder = '01-public';
  const { context, page } = await createRoleContext(browser, folder);

  try {
    // Landing Page variants
    await safeStep('landing-light-ar', async () => {
      await gotoAndCapture(page, '/', folder, '01-landing-light-ar.png');
    });

    await safeStep('landing-dark-ar', async () => {
      await page.locator('button[aria-label="الوضع الليلي"], button[aria-label="Dark mode"]').first().click();
      await capture(page, folder, '02-landing-dark-ar.png');
    });

    await safeStep('landing-dark-en', async () => {
      await page.locator('button[aria-label="اللغة"], button[aria-label="Language"]').first().click();
      await capture(page, folder, '03-landing-dark-en.png');
    });

    await safeStep('landing-light-en', async () => {
      await page.locator('button[aria-label*="Light" i], button[aria-label*="نهاري"]').first().click();
      await capture(page, folder, '04-landing-light-en.png');
    });

    await safeStep('landing-font-lg', async () => {
      // Switch back to AR
      await page.locator('button[aria-label="اللغة"], button[aria-label="Language"]').first().click();
      const fontBtn = page.locator('button[aria-label="حجم الخط"], button[aria-label="Font size"]').first();
      for (let i = 0; i < 4; i++) {
        const text = (await fontBtn.innerText()).toUpperCase();
        if (text.includes('LG')) break;
        await fontBtn.click();
        await page.waitForTimeout(100);
      }
      await capture(page, folder, '05-landing-font-lg.png');
      // Reset font scale to MD
      for (let i = 0; i < 3; i++) {
        const text = (await fontBtn.innerText()).toUpperCase();
        if (text.includes('MD')) break;
        await fontBtn.click();
      }
    });

    // Courses catalog: All + each category + search
    await safeStep('courses-catalog', async () => {
      await gotoAndCapture(page, '/courses', folder, '06-courses-all.png');
      const catButtons = page.locator('main button.rounded-full');
      const count = await catButtons.count();
      for (let i = 1; i < count; i++) {
        await catButtons.nth(i).click();
        await capture(page, folder, `07-courses-cat-${i}.png`);
      }
      if (count > 0) {
        await catButtons.nth(0).click();
      }
      const searchInput = page.locator('main input').first();
      await searchInput.fill('React');
      await capture(page, folder, '08-courses-search.png');
    });

    // Course detail page
    await safeStep('course-detail', async () => {
      await gotoAndCapture(page, '/courses/crs_web_ts', folder, '09-course-detail.png');
    });

    // Verify Certificate: empty, valid, invalid
    await safeStep('verify-certificate', async () => {
      await gotoAndCapture(page, '/verify', folder, '10-verify-empty.png');
      await gotoAndCapture(page, '/verify/ACAD-2026-WEB-001', folder, '11-verify-valid.png');
      allowExpectedApiError = true;
      await gotoAndCapture(page, '/verify/INVALID-CODE-999', folder, '12-verify-invalid.png');
      allowExpectedApiError = false;
    });

    // Auth pages
    await safeStep('auth-pages', async () => {
      await gotoAndCapture(page, '/login', folder, '13-auth-login.png');
      await gotoAndCapture(page, '/register', folder, '14-auth-register-student.png');
      await gotoAndCapture(page, '/register/teacher', folder, '15-auth-register-teacher.png');
      await gotoAndCapture(page, '/forgot-password', folder, '16-auth-forgot-password.png');
      await gotoAndCapture(page, '/reset-password?token=demo-token', folder, '17-auth-reset-password.png');
    });
  } finally {
    await context.close();
  }
}

// ============================================================================
// 02 - STUDENT FLOW
// ============================================================================
async function runStudentFlow(browser) {
  console.log('\n=== 02-student ===');
  const folder = '02-student';
  const { context, page } = await createRoleContext(browser, folder);

  try {
    await loginAs(page, 'student1@academysource.dev');

    // Dashboard Light & Dark
    await safeStep('student-dashboard', async () => {
      await capture(page, folder, '01-dashboard-light.png');
      await page.locator('button[aria-label="الوضع الليلي"], button[aria-label="Dark mode"]').first().click();
      await capture(page, folder, '02-dashboard-dark.png');
      await page.locator('button[aria-label="الوضع النهاري"], button[aria-label="Light mode"]').first().click();
    });

    // Download App Modal
    await safeStep('student-app-download-modal', async () => {
      const btn = page.locator('header button:has-text("تحميل التطبيق"), header button:has-text("Download App")').first();
      await captureModal(page, folder, '03-app-download-modal.png', btn);
    });

    // Notification Bell Dropdown
    await safeStep('student-notifications', async () => {
      const bell = page.locator('header button[aria-label="الإشعارات"], header button[aria-label="Notifications"]').first();
      await bell.click();
      await page.waitForTimeout(250);
      await capture(page, folder, '04-notifications-dropdown.png');
      await page.locator('main').click({ position: { x: 10, y: 10 } });
      await page.waitForTimeout(150);
    });

    // Group Learning Page (active paid group with lectures, notes, announcements, chat link, exams)
    await safeStep('student-group-learning', async () => {
      await gotoAndCapture(page, '/student/groups/grp_web_cohort1', folder, '05-group-learning.png');

      // Watch lecture modal/fallback
      const watchBtn = page.locator('button:has-text("مشاهدة"), button:has-text("Watch")').first();
      await captureModal(page, folder, '06-watch-lecture-modal.png', watchBtn);

      // Personal lecture notes modal
      const notesBtn = page.locator('button:has-text("ملاحظات"), button:has-text("ملاحظاتي"), button:has-text("Notes")').first();
      await captureModal(page, folder, '07-lecture-notes-modal.png', notesBtn);

      // Certificate button on subscribed group (grp_web_cohort1)
      const certBtn = page.locator('button:has-text("استخراج الشهادة"), button:has-text("Get Certificate")').first();
      if (await certBtn.isVisible().catch(() => false)) {
        await certBtn.click();
        await waitForPageReady(page);
        if (await page.locator('[role="dialog"]').isVisible().catch(() => false)) {
          await capture(page, folder, '08-certificate-modal.png');
          await closeActiveModal(page);
        } else {
          await capture(page, folder, '08-certificate-state.png');
        }
      }
    });

    // Payment Checkout Page (Vodafone Cash & InstaPay)
    await safeStep('student-checkout', async () => {
      await gotoAndCapture(page, '/student/checkout/grp_arabic_lvl1', folder, '09-checkout-vodafone.png');
      const instaBtn = page.locator('button:has-text("إنستا باي"), button:has-text("InstaPay")').first();
      if (await instaBtn.isVisible().catch(() => false)) {
        await instaBtn.click();
        await capture(page, folder, '10-checkout-instapay.png');
      }
    });

    // My Subscriptions Page
    await safeStep('student-subscriptions', async () => {
      await gotoAndCapture(page, '/student/subscriptions', folder, '11-my-subscriptions.png');
    });

    // Exam Take Page (Placement + Regular + Result)
    await safeStep('student-exam-placement', async () => {
      await gotoAndCapture(page, '/student/exams/exm_web_placement', folder, '12-exam-placement.png');
      // Answer all radio questions and submit to capture result screen
      const radioGroups = await page.locator('form input[type="radio"]').evaluateAll((els) => {
        const names = new Set();
        els.forEach((el) => {
          if (el.getAttribute('name')) names.add(el.getAttribute('name'));
        });
        return Array.from(names);
      });
      for (const name of radioGroups) {
        await page.locator(`input[type="radio"][name="${name}"]`).first().check();
      }
      const submitBtn = page.locator('form button[type="submit"]').first();
      if (await submitBtn.isVisible().catch(() => false)) {
        await submitBtn.click();
        await waitForPageReady(page);
        await capture(page, folder, '13-exam-result.png');
      }
    });

    await safeStep('student-exam-regular', async () => {
      await gotoAndCapture(page, '/student/exams/exm_web_mid', folder, '14-exam-regular.png');
    });

    // Student Support Page
    await safeStep('student-support', async () => {
      await gotoAndCapture(page, '/student/support', folder, '15-support-list.png');

      // Open first ticket thread
      const ticketBtns = page.locator('main button:has(h3), main button:has(p)').filter({ hasNotText: 'تذكرة جديدة' });
      if ((await ticketBtns.count()) > 0) {
        await ticketBtns.first().click();
        await waitForPageReady(page);
        await capture(page, folder, '16-support-ticket-thread.png');
      }

      // Open New Ticket form/modal
      const newTicketBtn = page.locator('button:has-text("تذكرة جديدة"), button:has-text("New Ticket")').first();
      if (await newTicketBtn.isVisible().catch(() => false)) {
        await newTicketBtn.click();
        await page.waitForTimeout(250);
        await capture(page, folder, '17-support-new-ticket.png');
      }
    });
  } finally {
    await context.close();
  }
}

// ============================================================================
// 03 - TEACHER FLOW
// ============================================================================
async function runTeacherFlow(browser) {
  console.log('\n=== 03-teacher ===');
  const folder = '03-teacher';
  const { context, page } = await createRoleContext(browser, folder);

  try {
    await loginAs(page, 'teacher1@academysource.dev');

    // Teacher Dashboard + Request New Group Modal + Notifications
    await safeStep('teacher-dashboard', async () => {
      await capture(page, folder, '01-dashboard.png');
      const reqBtn = page.locator('button:has-text("طلب مجموعة جديدة"), button:has-text("Request New Group")').first();
      await captureModal(page, folder, '02-request-group-modal.png', reqBtn);

      const bell = page.locator('header button[aria-label="الإشعارات"], header button[aria-label="Notifications"]').first();
      await bell.click();
      await page.waitForTimeout(250);
      await capture(page, folder, '03-notifications-dropdown.png');
      await page.locator('main').click({ position: { x: 10, y: 10 } });
      await page.waitForTimeout(150);
    });

    // Teacher Group Studio (grp_arabic_lvl1 belongs to usr_teacher_1)
    await safeStep('teacher-studio', async () => {
      await gotoAndCapture(page, '/teacher/groups/grp_arabic_lvl1', folder, '04-studio-lectures.png');

      // Upload Lecture Modal
      const uploadBtn = page.locator('button:has-text("رفع محاضرة"), button:has-text("محاضرة جديدة"), button:has-text("Upload Lecture")').first();
      await captureModal(page, folder, '05-upload-lecture-modal.png', uploadBtn);

      // Attachment Modal
      const attachBtn = page.locator('button:has-text("إضافة ملف PDF"), button:has-text("Add PDF")').first();
      await captureModal(page, folder, '06-lecture-attachments-modal.png', attachBtn);

      // Students & Attendance Tab
      const studentsTab = page.locator('button:has-text("الطلاب"), button:has-text("Students")').first();
      if (await studentsTab.isVisible().catch(() => false)) {
        await studentsTab.click();
        await capture(page, folder, '07-studio-students.png');

        const addStuBtn = page.locator('button:has-text("إضافة طالب"), button:has-text("Add Student")').first();
        await captureModal(page, folder, '08-add-student-modal.png', addStuBtn);

        const notesBtn = page.locator('button:has-text("ملاحظات خاصة"), button:has-text("Private Notes")').first();
        await captureModal(page, folder, '09-private-notes-modal.png', notesBtn);
      }

      // Exams Tab
      const examsTab = page.locator('button:has-text("الامتحانات"), button:has-text("الاختبارات"), button:has-text("Exams")').first();
      if (await examsTab.isVisible().catch(() => false)) {
        await examsTab.click();
        await capture(page, folder, '10-studio-exams.png');

        // Select an exam to show MCQ builder & placement rules
        const examCardBtn = page.locator('main button:has(h3)').first();
        if (await examCardBtn.isVisible().catch(() => false)) {
          await examCardBtn.click();
          await waitForPageReady(page);
          await capture(page, folder, '11-exam-mcq-builder.png');
        }

        const createExamBtn = page.locator('button:has-text("إنشاء امتحان"), button:has-text("إنشاء اختبار"), button:has-text("Create Exam")').first();
        await captureModal(page, folder, '12-create-exam-modal.png', createExamBtn);
      }

      // Announcements Tab
      const annTab = page.locator('button:has-text("الإعلانات"), button:has-text("Announcements")').first();
      if (await annTab.isVisible().catch(() => false)) {
        await annTab.click();
        await capture(page, folder, '13-studio-announcements.png');
      }

      // Assignments Tab
      const assignTab = page.locator('button:has-text("الواجبات"), button:has-text("Assignments")').first();
      if (await assignTab.isVisible().catch(() => false)) {
        await assignTab.click();
        await capture(page, folder, '14-studio-assignments.png');

        const createAssignBtn = page.locator('button:has-text("واجب جديد"), button:has-text("إضافة واجب"), button:has-text("Create Assignment")').first();
        await captureModal(page, folder, '15-create-assignment-modal.png', createAssignBtn);

        const subsBtn = page.locator('button:has-text("التسليمات"), button:has-text("Submissions")').first();
        await captureModal(page, folder, '16-assignment-submissions-modal.png', subsBtn);
      }
    });

    // Teacher Internal Comms Page
    await safeStep('teacher-comms', async () => {
      await gotoAndCapture(page, '/teacher/comms', folder, '17-comms-list.png');
      const threadBtn = page.locator('main button:has(h3), main button:has(p)').filter({ hasNotText: 'رسالة جديدة' }).first();
      if (await threadBtn.isVisible().catch(() => false)) {
        await threadBtn.click();
        await waitForPageReady(page);
        await capture(page, folder, '18-comms-thread.png');
      }
      const newMsgBtn = page.locator('button:has-text("رسالة جديدة"), button:has-text("محادثة جديدة"), button:has-text("New Message")').first();
      if (await newMsgBtn.isVisible().catch(() => false)) {
        await newMsgBtn.click();
        await page.waitForTimeout(250);
        await capture(page, folder, '19-comms-new-message.png');
      }
    });
  } finally {
    await context.close();
  }
}

// ============================================================================
// 04 - SUPERVISOR FLOW
// ============================================================================
async function runSupervisorFlow(browser) {
  console.log('\n=== 04-supervisor ===');
  const folder = '04-supervisor';
  const { context, page } = await createRoleContext(browser, folder);

  try {
    await loginAs(page, 'sup1@academysource.dev');

    // Overview (confirm Finance & Settings are hidden in sidebar)
    await safeStep('supervisor-overview', async () => {
      await capture(page, folder, '01-overview.png');
    });

    // Payments Review
    await safeStep('supervisor-payments', async () => {
      await gotoAndCapture(page, '/admin/payments', folder, '02-payments-all.png');

      // Filter buttons: all (0), pending (1), approved (2), rejected (3)
      const filterContainer = page.locator('main .flex.flex-wrap.gap-2').first();
      const filterBtns = filterContainer.locator('button');
      if ((await filterBtns.count()) >= 4) {
        await filterBtns.nth(1).click();
        await capture(page, folder, '03-payments-pending.png');

        await filterBtns.nth(2).click();
        await capture(page, folder, '04-payments-approved.png');

        await filterBtns.nth(3).click();
        await capture(page, folder, '05-payments-rejected.png');

        // Back to pending for receipt preview & reject modal
        await filterBtns.nth(1).click();
        await waitForPageReady(page);
      }

      const previewBtn = page.locator('button:has-text("معاينة"), button:has-text("الإيصال"), button:has-text("عرض")').first();
      await captureModal(page, folder, '06-receipt-preview-modal.png', previewBtn);

      const rejectBtn = page.locator('button:has-text("رفض")').first();
      await captureModal(page, folder, '07-reject-reason-modal.png', rejectBtn);
    });

    // Support Tickets & Internal Comms
    await safeStep('supervisor-support', async () => {
      await gotoAndCapture(page, '/admin/support', folder, '08-support-all.png');

      for (const [idx, label, name] of [
        ['09', 'مفتوحة', 'open'],
        ['10', 'قيد المتابعة', 'claimed'],
        ['11', 'مغلقة', 'closed'],
      ]) {
        const filterBtn = page.locator(`button:has-text("${label}")`).first();
        if (await filterBtn.isVisible().catch(() => false)) {
          await filterBtn.click();
          await capture(page, folder, `${idx}-support-${name}.png`);
        }
      }

      const allBtn = page.locator('button:has-text("الكل")').first();
      if (await allBtn.isVisible().catch(() => false)) {
        await allBtn.click();
        await waitForPageReady(page);
      }

      const ticketBtn = page.locator('main button:has(h3), main button:has(p)').first();
      if (await ticketBtn.isVisible().catch(() => false)) {
        await ticketBtn.click();
        await waitForPageReady(page);
        await capture(page, folder, '12-support-ticket-detail.png');
      }

      const commsTab = page.locator('button:has-text("التواصل الداخلي"), button:has-text("Internal")').first();
      if (await commsTab.isVisible().catch(() => false)) {
        await commsTab.click();
        await capture(page, folder, '13-internal-comms.png');
      }
    });

    // Other permitted pages for sup1
    await safeStep('supervisor-other-pages', async () => {
      await gotoAndCapture(page, '/admin/users', folder, '14-users.png');
      await gotoAndCapture(page, '/admin/teachers', folder, '15-teachers.png');
      await gotoAndCapture(page, '/admin/courses', folder, '16-catalog.png');
      await gotoAndCapture(page, '/admin/reports', folder, '17-reports.png');
    });
  } finally {
    await context.close();
  }
}

// ============================================================================
// 05 - ADMIN FLOW
// ============================================================================
async function runAdminFlow(browser) {
  console.log('\n=== 05-admin ===');
  const folder = '05-admin';
  const { context, page } = await createRoleContext(browser, folder);

  try {
    await loginAs(page, 'admin@academysource.dev');

    // Overview Light & Dark + Notification Bell
    await safeStep('admin-overview', async () => {
      await capture(page, folder, '01-overview-light.png');
      await page.locator('button[aria-label="الوضع الليلي"], button[aria-label="Dark mode"]').first().click();
      await capture(page, folder, '02-overview-dark.png');
      await page.locator('button[aria-label="الوضع النهاري"], button[aria-label="Light mode"]').first().click();

      const bell = page.locator('header button[aria-label="الإشعارات"], header button[aria-label="Notifications"]').first();
      await bell.click();
      await page.waitForTimeout(250);
      await capture(page, folder, '03-notifications-dropdown.png');
      await page.locator('main').click({ position: { x: 10, y: 10 } });
      await page.waitForTimeout(150);
    });

    // Users Page (Students, Teachers, Supervisors)
    await safeStep('admin-users', async () => {
      await gotoAndCapture(page, '/admin/users', folder, '04-users-students.png');
      const editStuBtn = page.locator('table tbody tr button').filter({ has: page.locator('svg') }).last();
      const rowEditBtn = page.locator('table tbody tr').first().locator('button:has-text("تعديل"), button').last();
      await captureModal(page, folder, '05-student-edit-modal.png', rowEditBtn);

      // Teachers tab
      const teachersTab = page.locator('button:has-text("المعلمون"), button:has-text("Teachers")').first();
      await teachersTab.click();
      await capture(page, folder, '06-users-teachers.png');

      const detailBtn = page.locator('button:has-text("عرض الطلب"), button:has-text("View Profile")').first();
      await captureModal(page, folder, '07-teacher-detail-modal.png', detailBtn);

      const addTeacherBtn = page.locator('button:has-text("إضافة معلم"), button:has-text("إضافة"), button:has-text("Add")').first();
      await captureModal(page, folder, '08-teacher-add-modal.png', addTeacherBtn);

      // Supervisors tab
      const supsTab = page.locator('button:has-text("المشرفون"), button:has-text("Supervisors")').first();
      await supsTab.click();
      await capture(page, folder, '09-users-supervisors.png');

      const editSupBtn = page.locator('table tbody tr').first().locator('button').last();
      await captureModal(page, folder, '10-supervisor-permissions-modal.png', editSupBtn);
    });

    // Catalog & Events Page
    await safeStep('admin-catalog', async () => {
      await gotoAndCapture(page, '/admin/courses', folder, '11-catalog-groups.png');

      // Group modal (select one_time to show hosting cost notice)
      const addBtn = page.locator('main button:has-text("إضافة"), main button:has-text("جديدة"), main button:has-text("جديد")').first();
      await captureModal(page, folder, '12-group-modal.png', addBtn, async (p) => {
        const billingSelect = p.locator('[role="dialog"] select').filter({ hasText: 'one_time' }).first();
        if ((await billingSelect.count()) > 0) {
          await billingSelect.selectOption('one_time');
        }
      });

      // Group lectures quick modal
      const lecBtn = page.locator('table tbody tr button:has-text("المحاضرات"), table tbody tr button:has-text("Lectures")').first();
      await captureModal(page, folder, '13-group-lectures-modal.png', lecBtn);

      // Courses tab
      const coursesTab = page.locator('main button:has-text("الدورات"), main button:has-text("الكورسات"), main button:has-text("Courses")').first();
      await coursesTab.click();
      await capture(page, folder, '14-catalog-courses.png');
      await captureModal(page, folder, '15-course-modal.png', addBtn);

      // Categories tab
      const catsTab = page.locator('main button:has-text("التصنيفات"), main button:has-text("الأقسام"), main button:has-text("Categories")').first();
      await catsTab.click();
      await capture(page, folder, '16-catalog-categories.png');
      await captureModal(page, folder, '17-category-modal.png', addBtn);

      // Events tab
      const eventsTab = page.locator('main button:has-text("الفعاليات"), main button:has-text("الأحداث"), main button:has-text("Events")').first();
      await eventsTab.click();
      await capture(page, folder, '18-catalog-events.png');
      await captureModal(page, folder, '19-event-modal.png', addBtn);
    });

    // Payments & Subscriptions Page
    await safeStep('admin-payments', async () => {
      await gotoAndCapture(page, '/admin/payments', folder, '20-payments-all.png');

      const filterContainer = page.locator('main .flex.flex-wrap.gap-2').first();
      const filterBtns = filterContainer.locator('button');
      if ((await filterBtns.count()) >= 4) {
        await filterBtns.nth(1).click();
        await capture(page, folder, '21-payments-pending.png');

        await filterBtns.nth(2).click();
        await capture(page, folder, '22-payments-approved.png');

        await filterBtns.nth(3).click();
        await capture(page, folder, '23-payments-rejected.png');

        await filterBtns.nth(1).click();
        await waitForPageReady(page);
      }

      const previewBtn = page.locator('button:has-text("معاينة"), button:has-text("الإيصال"), button:has-text("عرض")').first();
      await captureModal(page, folder, '24-receipt-preview-modal.png', previewBtn);

      const rejectBtn = page.locator('button:has-text("رفض")').first();
      await captureModal(page, folder, '25-reject-modal.png', rejectBtn);

      // Subscriptions tab
      const subsTab = page.locator('main button:has-text("الاشتراكات"), main button:has-text("Subscriptions")').first();
      await subsTab.click();
      await capture(page, folder, '26-subscriptions.png');

      const moveBtn = page.locator('button:has-text("نقل لمجموعة"), button:has-text("Move")').first();
      await captureModal(page, folder, '27-move-student-modal.png', moveBtn);

      const extendBtn = page.locator('button:has-text("تمديد جماعي"), button:has-text("Bulk Extend")').first();
      await captureModal(page, folder, '28-bulk-extend-modal.png', extendBtn);

      // Coupons & Grants tab
      const couponsTab = page.locator('main button:has-text("الكوبونات"), main button:has-text("Coupons")').first();
      await couponsTab.click();
      await capture(page, folder, '29-coupons-grants.png');

      const newCouponBtn = page.locator('button:has-text("كوبون جديد"), button:has-text("New Coupon")').first();
      await captureModal(page, folder, '30-create-coupon-modal.png', newCouponBtn);

      const newGrantBtn = page.locator('button:has-text("منح اشتراك مجاني"), button:has-text("Grant Access")').first();
      await captureModal(page, folder, '31-create-grant-modal.png', newGrantBtn);
    });

    // Finance Page
    await safeStep('admin-finance', async () => {
      await gotoAndCapture(page, '/admin/finance', folder, '32-finance-summary.png');

      // Teacher Payouts tab
      const payoutsTab = page.locator('main button:has-text("مستحقات المعلمين"), main button:has-text("Payouts")').first();
      await payoutsTab.click();
      await capture(page, folder, '33-finance-payouts.png');

      const rulesBtn = page.locator('button:has-text("قاعدة"), button:has-text("نسبة"), button:has-text("Rule")').first();
      await captureModal(page, folder, '34-payout-rules-modal.png', rulesBtn);

      const calcBtn = page.locator('button:has-text("احتساب المستحقات لفترة"), button:has-text("Calculate Payouts")').first();
      await captureModal(page, folder, '35-calculate-payouts-modal.png', calcBtn);

      const adjBtn = page.locator('button:has-text("تعديل يدوي"), button:has-text("تسوية"), button:has-text("Adjust")').first();
      await captureModal(page, folder, '36-adjust-payout-modal.png', adjBtn);

      // Expenses & Profit Calculator tab
      const expTab = page.locator('main button:has-text("المصروفات"), main button:has-text("Expenses")').first();
      await expTab.click();
      await capture(page, folder, '37-finance-expenses-calculator.png');

      const addExpBtn = page.locator('button:has-text("إضافة مصروف"), button:has-text("مصروف جديد"), button:has-text("Add Expense")').first();
      await captureModal(page, folder, '38-add-expense-modal.png', addExpBtn);

      // Exports & R2 Backups tab
      const backupsTab = page.locator('main button:has-text("النسخ الاحتياطي"), main button:has-text("التصدير"), main button:has-text("Backups")').first();
      await backupsTab.click();
      await capture(page, folder, '39-finance-backups.png');
    });

    // Support & Internal Comms Page
    await safeStep('admin-support', async () => {
      await gotoAndCapture(page, '/admin/support', folder, '40-support-all.png');

      for (const [idx, label, name] of [
        ['41', 'مفتوحة', 'open'],
        ['42', 'قيد المتابعة', 'claimed'],
      ]) {
        const filterBtn = page.locator(`button:has-text("${label}")`).first();
        if (await filterBtn.isVisible().catch(() => false)) {
          await filterBtn.click();
          await capture(page, folder, `${idx}-support-${name}.png`);
        }
      }

      const allBtn = page.locator('button:has-text("الكل")').first();
      if (await allBtn.isVisible().catch(() => false)) {
        await allBtn.click();
        await waitForPageReady(page);
      }

      const ticketBtn = page.locator('main button:has(h3), main button:has(p)').first();
      if (await ticketBtn.isVisible().catch(() => false)) {
        await ticketBtn.click();
        await waitForPageReady(page);
        await capture(page, folder, '43-support-open-ticket.png');
      }

      const commsTab = page.locator('button:has-text("التواصل الداخلي"), button:has-text("Internal")').first();
      if (await commsTab.isVisible().catch(() => false)) {
        await commsTab.click();
        await capture(page, folder, '44-internal-comms.png');
      }
    });

    // Reports & Audit Logs Page
    await safeStep('admin-reports', async () => {
      await gotoAndCapture(page, '/admin/reports', folder, '45-reports-daily.png');
      const weeklyBtn = page.locator('button:has-text("تقرير أسبوعي"), button:has-text("Weekly Report")').first();
      if (await weeklyBtn.isVisible().catch(() => false)) {
        await weeklyBtn.click();
        await capture(page, folder, '46-reports-weekly.png');
      }
    });

    // Operational Settings Page
    await safeStep('admin-settings', async () => {
      await gotoAndCapture(page, '/admin/settings', folder, '47-settings.png');
    });
  } finally {
    await context.close();
  }
}

function writeReport() {
  const folders = Object.keys(captured).sort();
  let grandTotal = 0;
  const lines = [
    '# Exhaustive Screenshot Capture Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Viewport: ${VIEWPORT.width}x${VIEWPORT.height} (fullPage: true)`,
    '',
    '## Summary',
    '',
    '| Folder | Count |',
    '| --- | ---: |',
  ];

  for (const f of folders) {
    const count = captured[f].length;
    grandTotal += count;
    lines.push(`| \`${f}/\` | ${count} |`);
  }
  lines.push(`| **Total** | **${grandTotal}** |`, '');

  lines.push('## Captured Files', '');
  for (const f of folders) {
    lines.push(`### ${f}/ (${captured[f].length})`, '');
    for (const file of captured[f]) {
      lines.push(`- \`${f}/${file}\``);
    }
    lines.push('');
  }

  lines.push('## Diagnostics', '');
  lines.push(`- **Console Errors:** ${consoleErrors.length}`);
  lines.push(`- **Page Errors:** ${pageErrors.length}`);
  lines.push(`- **API Errors (>= 400):** ${apiErrors.length}`);
  lines.push(`- **Skipped Items:** ${skipped.length}`, '');

  if (consoleErrors.length) {
    lines.push('### Console Errors', '', ...consoleErrors.map((e) => `- ${e}`), '');
  }
  if (pageErrors.length) {
    lines.push('### Page Errors', '', ...pageErrors.map((e) => `- ${e}`), '');
  }
  if (apiErrors.length) {
    lines.push('### API Errors', '', ...apiErrors.map((e) => `- ${e}`), '');
  }
  if (skipped.length) {
    lines.push('### Skipped Items', '', ...skipped.map((e) => `- ${e}`), '');
  }

  writeFileSync(resolve(outRoot, 'REPORT.md'), lines.join('\n'), 'utf8');
  console.log(`\nReport written to screenshot/REPORT.md (Total: ${grandTotal} screenshots)`);
}

async function main() {
  rmSync(outRoot, { recursive: true, force: true });
  mkdirSync(outRoot, { recursive: true });

  console.log('Starting dev:api and dev:web...');
  const isWin = process.platform === 'win32';
  const apiProc = spawn(
    isWin ? 'cmd.exe' : 'npm',
    isWin ? ['/c', 'npm.cmd', '--workspace=apps/api', 'run', 'dev'] : ['--workspace=apps/api', 'run', 'dev'],
    {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  const webProc = spawn(
    isWin ? 'cmd.exe' : 'npm',
    isWin ? ['/c', 'npm.cmd', '--workspace=apps/web', 'run', 'dev'] : ['--workspace=apps/web', 'run', 'dev'],
    {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const cleanup = () => {
    killProcessTree(webProc);
    killProcessTree(apiProc);
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(143);
  });

  let browser;
  try {
    await Promise.all([
      waitForUrl(`${API_URL}/api/catalog/landing`, 'API'),
      waitForUrl(`${WEB_URL}/`, 'Web'),
    ]);

    browser = await chromium.launch({ headless: true });

    await runPublicFlow(browser);
    await runStudentFlow(browser);
    await runTeacherFlow(browser);
    await runSupervisorFlow(browser);
    await runAdminFlow(browser);
  } finally {
    if (browser) await browser.close().catch(() => {});
    cleanup();
    writeReport();
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
