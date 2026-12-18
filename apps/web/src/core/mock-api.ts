import { ApiError, getAuthToken } from './api';
import { demoImageUrl, getMockDb, toAuthUser } from './mock-data';
import type { AdminUserRow } from '../modules/admin/admin.types';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function getCurrentUser(): AdminUserRow | null {
  const token = getAuthToken();
  if (!token) return null;
  const db = getMockDb();
  if (token.startsWith('demo:')) {
    const id = token.slice(5);
    return db.users.find((u) => u.id === id) ?? null;
  }
  return db.users[0] ?? null;
}

function requireUser(): AdminUserRow {
  const user = getCurrentUser();
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولاً.');
  }
  return user;
}

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object' && !(body instanceof FormData)) {
    return body as Record<string, unknown>;
  }
  return {};
}

export function exportStaticCsv(type: 'students' | 'payments' | 'expenses'): string {
  const db = getMockDb();
  if (type === 'students') {
    const rows = db.users.filter((u) => u.role === 'student');
    const header = 'id,name,email,phone,status,createdAt';
    const lines = rows.map((r) => `"${r.id}","${r.name}","${r.email}","${r.phone ?? ''}","${r.status}","${r.createdAt}"`);
    return [header, ...lines].join('\n');
  }
  if (type === 'payments') {
    const header = 'id,studentName,studentEmail,groupTitle,amount,method,status,createdAt';
    const lines = db.payments.map(
      (p) => `"${p.id}","${p.studentName}","${p.studentEmail}","${p.groupTitle}",${p.amount},"${p.method}","${p.status}","${p.createdAt}"`
    );
    return [header, ...lines].join('\n');
  }
  const header = 'id,title,category,amount,expenseDate';
  const lines = db.expenses.map((e) => `"${e.id}","${e.title}","${e.category}",${e.amount},"${e.expenseDate}"`);
  return [header, ...lines].join('\n');
}

export async function mockApiFetch<T>(
  rawPath: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const db = getMockDb();
  const method = (options.method || 'GET').toUpperCase();
  const url = new URL(rawPath.startsWith('/') ? rawPath : `/${rawPath}`, 'http://static.local');
  const path = url.pathname;
  const search = url.searchParams;
  const body = parseBody(options.body);

  // Small realistic async tick
  await new Promise((r) => setTimeout(r, 25));

  // ==================== AUTH ====================
  if (path === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || password !== 'Demo@2026') {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    }
    return { token: `demo:${user.id}`, user: toAuthUser(user) } as T;
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const user = requireUser();
    return { user: toAuthUser(user) } as T;
  }

  if (path === '/api/auth/register/student' && method === 'POST') {
    const newUser: AdminUserRow = {
      id: makeId('usr_std'),
      email: String(body.email || `student_${Date.now()}@academy.demo`),
      name: String(body.name || 'طالب جديد'),
      phone: body.phone ? String(body.phone) : null,
      whatsapp: body.whatsapp ? String(body.whatsapp) : null,
      role: 'student',
      status: 'active',
      teacherProfile: null,
      boundDeviceId: null,
      supervisorPermissions: null,
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(newUser);
    return { token: `demo:${newUser.id}`, user: toAuthUser(newUser) } as T;
  }

  if (path === '/api/auth/register/teacher' && method === 'POST') {
    const newUser: AdminUserRow = {
      id: makeId('usr_tch'),
      email: String(body.email || `teacher_${Date.now()}@academy.demo`),
      name: String(body.name || 'معلم جديد'),
      phone: body.phone ? String(body.phone) : null,
      whatsapp: body.whatsapp ? String(body.whatsapp) : null,
      role: 'teacher',
      status: 'pending_approval',
      teacherProfile: {
        job: String(body.job || 'محاضر'),
        specialty: String(body.specialty || 'التدريب الأكاديمي'),
        bio: String(body.bio || ''),
      },
      boundDeviceId: null,
      supervisorPermissions: null,
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(newUser);
    return { token: `demo:${newUser.id}`, user: toAuthUser(newUser) } as T;
  }

  if ((path === '/api/auth/forgot-password' || path === '/api/auth/reset-password') && method === 'POST') {
    return { ok: true } as T;
  }

  // ==================== CATALOG ====================
  if (path === '/api/catalog/landing' && method === 'GET') {
    return {
      siteSettings: {
        ...db.settings,
        heroImageUrl: demoImageUrl(db.settings.heroImageKey),
        instapayAddress: db.settings.instapayAccount,
      },
      categories: db.categories.map((c) => ({ ...c, imageUrl: demoImageUrl(c.imageKey), attributes: null })),
      courses: db.courses.map((c) => ({ ...c, imageUrl: demoImageUrl(c.imageKey), attributes: null })),
      groups: db.groups
        .filter((g) => g.isApproved)
        .map((g) => ({
          id: g.id,
          courseId: g.courseId,
          teacherId: g.teacherId,
          title: g.title,
          imageKey: g.imageKey,
          imageUrl: demoImageUrl(g.imageKey),
          capacity: g.capacity,
          billingModel: g.billingModel,
          price: g.price,
          sortOrder: 1,
          attributes: g.attributes,
        })),
    } as T;
  }

  if (path === '/api/catalog/categories') {
    if (method === 'GET') return { categories: db.categories } as T;
    if (method === 'POST') {
      const cat = {
        id: makeId('cat'),
        parentId: (body.parentId as string | null) ?? null,
        nameAr: String(body.nameAr || ''),
        nameEn: String(body.nameEn || ''),
        imageKey: 'cat-1.jpg',
        sortOrder: Number(body.sortOrder || db.categories.length + 1),
      };
      db.categories.push(cat);
      return { category: cat } as T;
    }
  }

  const catIdMatch = path.match(/^\/api\/catalog\/categories\/([^/]+)$/);
  if (catIdMatch) {
    const id = catIdMatch[1];
    if (method === 'PATCH') {
      const item = db.categories.find((c) => c.id === id);
      if (item) Object.assign(item, body);
      return { category: item } as T;
    }
    if (method === 'DELETE') {
      db.categories = db.categories.filter((c) => c.id !== id);
      return { ok: true } as T;
    }
  }

  if (path === '/api/catalog/courses') {
    if (method === 'GET') return { courses: db.courses } as T;
    if (method === 'POST') {
      const course = {
        id: makeId('crs'),
        categoryId: String(body.categoryId || db.categories[0]?.id || ''),
        titleAr: String(body.titleAr || ''),
        titleEn: String(body.titleEn || ''),
        descriptionAr: body.descriptionAr ? String(body.descriptionAr) : null,
        descriptionEn: body.descriptionEn ? String(body.descriptionEn) : null,
        imageKey: 'course-1.jpg',
        placementTestRequired: Boolean(body.placementTestRequired),
        sortOrder: Number(body.sortOrder || db.courses.length + 1),
      };
      db.courses.unshift(course);
      return { course } as T;
    }
  }

  const courseDetailMatch = path.match(/^\/api\/catalog\/courses\/([^/]+)$/);
  if (courseDetailMatch) {
    const id = courseDetailMatch[1];
    if (method === 'GET') {
      const course = db.courses.find((c) => c.id === id) || db.courses[0];
      const courseGroups = db.groups
        .filter((g) => g.courseId === course.id && g.isApproved)
        .map((g) => {
          const teacher = db.users.find((u) => u.id === g.teacherId);
          const grpLectures = db.lectures
            .filter((l) => l.groupId === g.id)
            .map((l) => ({
              id: l.id,
              title: l.title,
              description: l.description,
              thumbnailUrl: l.thumbnailUrl,
              isFree: l.isFree,
              scheduledAt: l.scheduledAt,
              sortOrder: l.sortOrder,
              attachments: l.attachments.map((a) => ({ id: a.id, title: a.title, isFree: a.isFree })),
            }));
          return {
            id: g.id,
            courseId: g.courseId,
            teacherId: g.teacherId,
            teacherName: teacher?.name ?? null,
            teacherProfile: teacher?.teacherProfile ?? null,
            title: g.title,
            imageKey: g.imageKey,
            imageUrl: demoImageUrl(g.imageKey),
            capacity: g.capacity,
            billingModel: g.billingModel,
            price: g.price,
            sortOrder: 1,
            lectures: grpLectures,
          };
        });
      return {
        course: { ...course, imageUrl: demoImageUrl(course.imageKey), attributes: null },
        groups: courseGroups,
      } as T;
    }
    if (method === 'PATCH') {
      const item = db.courses.find((c) => c.id === id);
      if (item) Object.assign(item, body);
      return { course: item } as T;
    }
    if (method === 'DELETE') {
      db.courses = db.courses.filter((c) => c.id !== id);
      return { ok: true } as T;
    }
  }

  if (path === '/api/catalog/groups') {
    if (method === 'GET') return { groups: db.groups } as T;
    if (method === 'POST') {
      const grp = {
        id: makeId('grp'),
        courseId: String(body.courseId || db.courses[0]?.id || ''),
        teacherId: String(body.teacherId || ''),
        title: String(body.title || ''),
        imageKey: 'group-1.jpg',
        capacity: body.capacity ? Number(body.capacity) : null,
        billingModel: (body.billingModel as 'monthly' | 'one_time' | 'free') || 'monthly',
        price: Number(body.price || 0),
        chatLink: body.chatLink ? String(body.chatLink) : null,
        chatLinkType: (body.chatLinkType as 'whatsapp' | 'telegram' | null) ?? null,
        isApproved: body.isApproved !== undefined ? Boolean(body.isApproved) : true,
        attributes: null,
      };
      db.groups.unshift(grp);
      return { group: grp } as T;
    }
  }

  const groupMatch = path.match(/^\/api\/catalog\/groups\/([^/]+)$/);
  if (groupMatch) {
    const id = groupMatch[1];
    if (method === 'PATCH') {
      const item = db.groups.find((g) => g.id === id);
      if (item) Object.assign(item, body);
      return { group: item } as T;
    }
    if (method === 'DELETE') {
      db.groups = db.groups.filter((g) => g.id !== id);
      return { ok: true } as T;
    }
  }

  if (path === '/api/catalog/teacher/groups') {
    const user = requireUser();
    if (method === 'GET') {
      const teacherGroups = db.groups
        .filter((g) => user.role === 'admin' || g.teacherId === user.id)
        .map((g) => {
          const course = db.courses.find((c) => c.id === g.courseId);
          const studentCount = db.subscriptions.filter((s) => s.groupId === g.id && s.status === 'active').length;
          const lectureCount = db.lectures.filter((l) => l.groupId === g.id).length;
          return {
            ...g,
            courseTitleAr: course?.titleAr || '',
            courseTitleEn: course?.titleEn || '',
            imageUrl: demoImageUrl(g.imageKey),
            studentCount,
            lectureCount,
            attendanceRate: 84,
            createdAt: new Date().toISOString(),
          };
        });
      return {
        groups: teacherGroups,
        courses: db.courses.map((c) => ({ id: c.id, titleAr: c.titleAr, titleEn: c.titleEn })),
        summary: {
          activeGroupsCount: teacherGroups.filter((g) => g.isApproved).length,
          pendingGroupsCount: teacherGroups.filter((g) => !g.isApproved).length,
          totalStudents: teacherGroups.reduce((acc, g) => acc + g.studentCount, 0),
          averageAttendanceRate: 86,
        },
      } as T;
    }
    if (method === 'POST') {
      const grp = {
        id: makeId('grp'),
        courseId: String(body.courseId || db.courses[0]?.id || ''),
        teacherId: user.id,
        title: String(body.title || ''),
        imageKey: 'group-1.jpg',
        capacity: body.capacity ? Number(body.capacity) : null,
        billingModel: (body.billingModel as 'monthly' | 'one_time' | 'free') || 'monthly',
        price: Number(body.price || 0),
        chatLink: body.chatLink ? String(body.chatLink) : null,
        chatLinkType: (body.chatLinkType as 'whatsapp' | 'telegram' | null) ?? null,
        isApproved: false,
        attributes: null,
      };
      db.groups.unshift(grp);
      return { group: grp } as T;
    }
  }

  // ==================== CONTENT ====================
  if (path === '/api/content/upload-url' && method === 'POST') {
    return { uploadUrl: 'static://mock-upload', key: `uploads/${Date.now()}_${String(body.fileName || 'file')}` } as T;
  }

  const grpLecturesMatch = path.match(/^\/api\/content\/groups\/([^/]+)\/lectures$/);
  if (grpLecturesMatch && method === 'GET') {
    const groupId = grpLecturesMatch[1];
    const group = db.groups.find((g) => g.id === groupId);
    const lectures = db.lectures.filter((l) => l.groupId === groupId);
    return {
      group: group
        ? { id: group.id, courseId: group.courseId, title: group.title, billingModel: group.billingModel, isApproved: group.isApproved, capacity: group.capacity }
        : null,
      lectures,
    } as T;
  }

  if (path === '/api/content/lectures' && method === 'POST') {
    const lec = {
      id: makeId('lec'),
      groupId: String(body.groupId || ''),
      title: String(body.title || ''),
      description: body.description ? String(body.description) : null,
      thumbnailKey: body.thumbnailKey ? String(body.thumbnailKey) : 'lec-1.jpg',
      thumbnailUrl: demoImageUrl('lec-1.jpg'),
      videoKey: body.videoKey ? String(body.videoKey) : null,
      isFree: Boolean(body.isFree),
      scheduledAt: body.scheduledAt ? String(body.scheduledAt) : null,
      sortOrder: Number(body.sortOrder || 1),
      attachments: [],
      attendanceCount: 0,
    };
    db.lectures.push(lec);
    return { lecture: lec } as T;
  }

  const lecIdMatch = path.match(/^\/api\/content\/lectures\/([^/]+)$/);
  if (lecIdMatch) {
    const id = lecIdMatch[1];
    if (method === 'PATCH') {
      const lec = db.lectures.find((l) => l.id === id);
      if (lec) Object.assign(lec, body);
      return { lecture: lec } as T;
    }
    if (method === 'DELETE') {
      db.lectures = db.lectures.filter((l) => l.id !== id);
      return { ok: true } as T;
    }
  }

  const lecNoteMatch = path.match(/^\/api\/content\/lectures\/([^/]+)\/my-note$/);
  if (lecNoteMatch) {
    const user = requireUser();
    const key = `${user.id}:${lecNoteMatch[1]}`;
    if (method === 'GET') return { note: db.studentLectureNotes[key] ?? '' } as T;
    if (method === 'PUT' || method === 'POST') {
      db.studentLectureNotes[key] = String(body.note || '');
      return { note: db.studentLectureNotes[key] } as T;
    }
  }

  if (path === '/api/content/attachments' && method === 'POST') {
    const att = {
      id: makeId('att'),
      lectureId: String(body.lectureId || ''),
      title: String(body.title || ''),
      fileKey: String(body.fileKey || 'file.pdf'),
      isFree: Boolean(body.isFree),
    };
    db.attachments.push(att);
    const lec = db.lectures.find((l) => l.id === att.lectureId);
    if (lec) lec.attachments.push(att);
    return { attachment: att } as T;
  }

  const attDownloadMatch = path.match(/^\/api\/content\/attachments\/([^/]+)\/download$/);
  if (attDownloadMatch && method === 'GET') {
    return { downloadUrl: '/demo-images/cat-1.jpg' } as T;
  }

  const attIdMatch = path.match(/^\/api\/content\/attachments\/([^/]+)$/);
  if (attIdMatch) {
    const id = attIdMatch[1];
    if (method === 'PATCH') {
      const att = db.attachments.find((a) => a.id === id);
      if (att) Object.assign(att, body);
      return { attachment: att } as T;
    }
    if (method === 'DELETE') {
      db.attachments = db.attachments.filter((a) => a.id !== id);
      db.lectures.forEach((l) => {
        l.attachments = l.attachments.filter((a) => a.id !== id);
      });
      return { ok: true } as T;
    }
  }

  const grpAnnouncementsMatch = path.match(/^\/api\/content\/groups\/([^/]+)\/announcements$/);
  if (grpAnnouncementsMatch) {
    const groupId = grpAnnouncementsMatch[1];
    if (method === 'GET') {
      return { announcements: db.announcements.filter((a) => a.groupId === groupId) } as T;
    }
    if (method === 'POST') {
      const user = requireUser();
      const ann = {
        id: makeId('ann'),
        groupId,
        authorId: user.id,
        authorName: user.name,
        body: String(body.body || ''),
        createdAt: new Date().toISOString(),
      };
      db.announcements.unshift(ann);
      return { announcement: ann } as T;
    }
  }

  const annDeleteMatch = path.match(/^\/api\/content\/announcements\/([^/]+)$/);
  if (annDeleteMatch && method === 'DELETE') {
    db.announcements = db.announcements.filter((a) => a.id !== annDeleteMatch[1]);
    return { ok: true } as T;
  }

  const grpStudentsMatch = path.match(/^\/api\/content\/groups\/([^/]+)\/students$/);
  if (grpStudentsMatch) {
    const groupId = grpStudentsMatch[1];
    if (method === 'GET') {
      const groupLectures = db.lectures.filter((l) => l.groupId === groupId);
      const subs = db.subscriptions.filter((s) => s.groupId === groupId);
      const students = subs.map((s) => {
        const user = db.users.find((u) => u.id === s.studentId);
        const attended = db.watchedLectures[`${s.studentId}:${groupId}`] || groupLectures.slice(0, 1).map((l) => l.id);
        const notesCount = db.privateNotes.filter((n) => n.groupId === groupId && n.studentId === s.studentId).length;
        return {
          studentId: s.studentId,
          name: s.studentName,
          email: s.studentEmail,
          phone: user?.phone ?? null,
          status: s.status,
          startsAt: s.startsAt,
          expiresAt: s.expiresAt,
          attendedLectureIds: attended,
          attendedCount: attended.length,
          totalLectures: groupLectures.length,
          progressPercent: groupLectures.length ? Math.round((attended.length / groupLectures.length) * 100) : 0,
          privateNotesCount: notesCount,
        };
      });
      return { students } as T;
    }
    if (method === 'POST') {
      const studentId = String(body.studentId || '');
      const lectureId = String(body.lectureId || '');
      const key = `${studentId}:${groupId}`;
      const current = new Set(db.watchedLectures[key] || []);
      if (body.attended === false) current.delete(lectureId);
      else current.add(lectureId);
      db.watchedLectures[key] = Array.from(current);
      return { ok: true } as T;
    }
  }

  const pnoteListMatch = path.match(/^\/api\/content\/groups\/([^/]+)\/students\/([^/]+)\/private-notes$/);
  if (pnoteListMatch) {
    const [, groupId, studentId] = pnoteListMatch;
    if (method === 'GET') {
      return { privateNotes: db.privateNotes.filter((n) => n.groupId === groupId && n.studentId === studentId) } as T;
    }
    if (method === 'POST') {
      const user = requireUser();
      const note = {
        id: makeId('pnote'),
        groupId,
        studentId,
        note: String(body.note || ''),
        authorId: user.id,
        authorName: user.name,
        createdAt: new Date().toISOString(),
      };
      db.privateNotes.unshift(note);
      return { privateNote: note } as T;
    }
  }

  const pnoteDeleteMatch = path.match(/^\/api\/content\/private-notes\/([^/]+)$/);
  if (pnoteDeleteMatch && method === 'DELETE') {
    db.privateNotes = db.privateNotes.filter((n) => n.id !== pnoteDeleteMatch[1]);
    return { ok: true } as T;
  }

  // ==================== ENROLLMENTS & PAYMENTS ====================
  if (path === '/api/enrollments/my' && method === 'GET') {
    const user = requireUser();
    const mySubs = db.subscriptions
      .filter((s) => s.studentId === user.id)
      .map((s) => {
        const grp = db.groups.find((g) => g.id === s.groupId);
        const course = db.courses.find((c) => c.id === grp?.courseId);
        return {
          id: s.id,
          groupId: s.groupId,
          groupTitle: s.groupTitle,
          courseId: course?.id || '',
          courseTitleAr: course?.titleAr || '',
          courseTitleEn: course?.titleEn || '',
          status: s.status,
          startsAt: s.startsAt,
          expiresAt: s.expiresAt,
          hasChatLink: Boolean(grp?.chatLink),
          chatLinkType: grp?.chatLinkType ?? null,
          chatLinkViewed: false,
          chatLinkViewedAt: null,
        };
      });
    const myPays = db.payments
      .filter((p) => p.studentId === user.id)
      .map((p) => ({
        id: p.id,
        groupId: p.groupId,
        groupTitle: p.groupTitle,
        amount: p.amount,
        method: p.method,
        senderNumber: p.senderNumber,
        status: p.status,
        rejectionReason: p.rejectionReason,
        createdAt: p.createdAt,
      }));
    return { subscriptions: mySubs, payments: myPays } as T;
  }

  if (path === '/api/enrollments/receipt-upload-url' && method === 'POST') {
    return { uploadUrl: 'static://mock-receipt', key: `receipt-1.jpg` } as T;
  }

  if (path === '/api/enrollments/payments') {
    if (method === 'GET') {
      const statusFilter = search.get('status');
      const items = statusFilter && statusFilter !== 'all'
        ? db.payments.filter((p) => p.status === statusFilter)
        : db.payments;
      return { payments: items } as T;
    }
    if (method === 'POST') {
      const user = requireUser();
      const grp = db.groups.find((g) => g.id === body.groupId) || db.groups[0];
      const pay = {
        id: makeId('pay'),
        studentId: user.id,
        studentName: user.name,
        studentEmail: user.email,
        studentPhone: user.phone,
        studentWhatsapp: user.whatsapp,
        groupId: grp.id,
        groupTitle: grp.title,
        amount: grp.price || 350,
        method: (body.method as 'vodafone_cash' | 'instapay') || 'vodafone_cash',
        senderNumber: String(body.senderNumber || ''),
        receiptKey: 'receipt-1.jpg',
        receiptUrl: demoImageUrl('receipt-1.jpg'),
        status: 'pending' as const,
        rejectionReason: null,
        createdAt: new Date().toISOString(),
      };
      db.payments.unshift(pay);
      return { payment: pay } as T;
    }
  }

  const payReviewMatch = path.match(/^\/api\/enrollments\/payments\/([^/]+)\/review$/);
  if (payReviewMatch && method === 'POST') {
    const pay = db.payments.find((p) => p.id === payReviewMatch[1]);
    if (pay) {
      pay.status = body.decision === 'approve' || body.status === 'approved' ? 'approved' : 'rejected';
      pay.rejectionReason = body.rejectionReason ? String(body.rejectionReason) : null;
    }
    return { payment: pay } as T;
  }

  if (path === '/api/enrollments/subscriptions' && method === 'GET') {
    return { subscriptions: db.subscriptions } as T;
  }

  const subChatMatch = path.match(/^\/api\/enrollments\/subscriptions\/([^/]+)\/chat-link$/);
  if (subChatMatch) {
    const sub = db.subscriptions.find((s) => s.id === subChatMatch[1]);
    const grp = db.groups.find((g) => g.id === sub?.groupId);
    return { chatLink: grp?.chatLink || 'https://t.me/academy_demo', chatLinkType: grp?.chatLinkType || 'telegram' } as T;
  }

  const subStatusMatch = path.match(/^\/api\/enrollments\/subscriptions\/([^/]+)\/status$/);
  if (subStatusMatch && method === 'PATCH') {
    const sub = db.subscriptions.find((s) => s.id === subStatusMatch[1]);
    if (sub && body.status) sub.status = body.status as 'active' | 'expired' | 'cancelled';
    return { subscription: sub } as T;
  }

  const subMoveMatch = path.match(/^\/api\/enrollments\/subscriptions\/([^/]+)\/move$/);
  if (subMoveMatch && method === 'POST') {
    const sub = db.subscriptions.find((s) => s.id === subMoveMatch[1]);
    const targetGrp = db.groups.find((g) => g.id === body.targetGroupId);
    if (sub && targetGrp) {
      sub.groupId = targetGrp.id;
      sub.groupTitle = targetGrp.title;
    }
    return { subscription: sub } as T;
  }

  if (path.match(/^\/api\/enrollments\/groups\/([^/]+)\/extend$/) && method === 'POST') {
    return { ok: true, extendedCount: 12 } as T;
  }

  if (path === '/api/enrollments/coupons') {
    if (method === 'GET') return { coupons: db.coupons } as T;
    if (method === 'POST') {
      const cpn = {
        id: makeId('cpn'),
        code: String(body.code || '').toUpperCase(),
        discountType: (body.discountType as 'percentage' | 'fixed') || 'percentage',
        discountValue: Number(body.discountValue || 10),
        maxUses: body.maxUses ? Number(body.maxUses) : null,
        usedCount: 0,
        expiresAt: body.expiresAt ? String(body.expiresAt) : null,
        isActive: true,
      };
      db.coupons.unshift(cpn);
      return { coupon: cpn } as T;
    }
  }

  const couponIdMatch = path.match(/^\/api\/enrollments\/coupons\/([^/]+)$/);
  if (couponIdMatch) {
    if (method === 'PATCH') {
      const cpn = db.coupons.find((c) => c.id === couponIdMatch[1]);
      if (cpn) Object.assign(cpn, body);
      return { coupon: cpn } as T;
    }
    if (method === 'DELETE') {
      db.coupons = db.coupons.filter((c) => c.id !== couponIdMatch[1]);
      return { ok: true } as T;
    }
  }

  if (path === '/api/enrollments/grants') {
    if (method === 'GET') return { grants: db.grants } as T;
    if (method === 'POST') {
      const user = requireUser();
      const grant = {
        id: makeId('grn'),
        studentId: String(body.studentId || ''),
        groupId: String(body.groupId || ''),
        grantedBy: user.id,
        note: body.note ? String(body.note) : null,
        createdAt: new Date().toISOString(),
      };
      db.grants.unshift(grant);
      return { grant } as T;
    }
  }

  const grantDeleteMatch = path.match(/^\/api\/enrollments\/grants\/([^/]+)$/);
  if (grantDeleteMatch && method === 'DELETE') {
    db.grants = db.grants.filter((g) => g.id !== grantDeleteMatch[1]);
    return { ok: true } as T;
  }

  // ==================== ASSESSMENTS ====================
  const grpProgressMatch = path.match(/^\/api\/assessments\/groups\/([^/]+)\/progress$/);
  if (grpProgressMatch && method === 'GET') {
    const user = requireUser();
    const groupId = grpProgressMatch[1];
    const groupLectures = db.lectures.filter((l) => l.groupId === groupId);
    const watchedIds = new Set(db.watchedLectures[`${user.id}:${groupId}`] || groupLectures.slice(0, 1).map((l) => l.id));
    const watchedLectures = groupLectures
      .filter((l) => watchedIds.has(l.id))
      .map((l) => ({ id: l.id, title: l.title, sortOrder: l.sortOrder, scheduledAt: l.scheduledAt, watchedAt: new Date().toISOString() }));
    const remainingLectures = groupLectures
      .filter((l) => !watchedIds.has(l.id))
      .map((l) => ({ id: l.id, title: l.title, sortOrder: l.sortOrder, scheduledAt: l.scheduledAt }));
    return {
      groupId,
      totalLectures: groupLectures.length,
      watchedCount: watchedLectures.length,
      completionPercentage: groupLectures.length ? Math.round((watchedLectures.length / groupLectures.length) * 100) : 0,
      watchedLectures,
      remainingLectures,
    } as T;
  }

  const grpCertMatch = path.match(/^\/api\/assessments\/groups\/([^/]+)\/certificate$/);
  if (grpCertMatch) {
    const user = requireUser();
    const groupId = grpCertMatch[1];
    const existing = db.certificates.find((c) => c.studentId === user.id && c.groupId === groupId);
    if (method === 'GET') return { certificate: existing || null } as T;
    if (method === 'POST') {
      if (existing) return { certificate: existing } as T;
      const grp = db.groups.find((g) => g.id === groupId) || db.groups[0];
      const course = db.courses.find((c) => c.id === grp.courseId) || db.courses[0];
      const cert = {
        id: makeId('cert'),
        studentId: user.id,
        groupId,
        verificationCode: `CERT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        issuedAt: new Date().toISOString(),
        studentName: user.name,
        groupTitle: grp.title,
        courseTitleAr: course.titleAr,
        courseTitleEn: course.titleEn,
      };
      db.certificates.unshift(cert);
      return { certificate: cert } as T;
    }
  }

  const certVerifyMatch = path.match(/^\/api\/assessments\/certificates\/verify\/([^/]+)$/);
  if (certVerifyMatch && method === 'GET') {
    const code = decodeURIComponent(certVerifyMatch[1]).trim().toUpperCase();
    const cert = db.certificates.find((c) => c.verificationCode.toUpperCase() === code);
    if (!cert) throw new ApiError(404, 'NOT_FOUND', 'لم يتم العثور على شهادة بهذا الرمز.');
    return { certificate: cert } as T;
  }

  if (path === '/api/assessments/exams') {
    if (method === 'GET') {
      const groupId = search.get('groupId');
      const courseId = search.get('courseId');
      const type = search.get('type');
      let list = db.exams;
      if (groupId) list = list.filter((e) => e.groupId === groupId);
      if (courseId) list = list.filter((e) => e.courseId === courseId);
      if (type) list = list.filter((e) => e.type === type);
      return { exams: list } as T;
    }
    if (method === 'POST') {
      const exam = {
        id: makeId('exm'),
        courseId: String(body.courseId || db.courses[0]?.id || ''),
        groupId: body.groupId ? String(body.groupId) : null,
        title: String(body.title || ''),
        type: (body.type as 'placement' | 'regular' | 'final') || 'regular',
        passingScore: Number(body.passingScore || 60),
        scheduledAt: body.scheduledAt ? String(body.scheduledAt) : null,
      };
      db.exams.unshift(exam);
      return { exam } as T;
    }
  }

  const examManageMatch = path.match(/^\/api\/assessments\/exams\/([^/]+)\/manage$/);
  if (examManageMatch && method === 'GET') {
    const examId = examManageMatch[1];
    return {
      questions: db.questions.filter((q) => q.examId === examId),
      placementRules: db.placementRules.filter((r) => r.examId === examId),
    } as T;
  }

  const examTakeMatch = path.match(/^\/api\/assessments\/exams\/([^/]+)\/take$/);
  if (examTakeMatch && method === 'GET') {
    const exam = db.exams.find((e) => e.id === examTakeMatch[1]) || db.exams[0];
    const questions = db.questions
      .filter((q) => q.examId === exam.id)
      .map(({ id, examId, question, options, sortOrder }) => ({ id, examId, question, options, sortOrder }));
    return { exam, questions } as T;
  }

  const examSubmitMatch = path.match(/^\/api\/assessments\/exams\/([^/]+)\/submit$/);
  if (examSubmitMatch && method === 'POST') {
    const exam = db.exams.find((e) => e.id === examSubmitMatch[1]) || db.exams[0];
    const questions = db.questions.filter((q) => q.examId === exam.id);
    const answers = (body.answers || {}) as Record<string, number>;
    let correctCount = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correctOptionIndex) correctCount++;
    });
    const total = questions.length || 1;
    const score = Math.round((correctCount / total) * 100);
    return {
      attemptId: makeId('attm'),
      score,
      correctCount,
      totalQuestions: total,
      passed: score >= exam.passingScore,
    } as T;
  }

  const examQuestionsMatch = path.match(/^\/api\/assessments\/exams\/([^/]+)\/questions$/);
  if (examQuestionsMatch && method === 'POST') {
    const q = {
      id: makeId('qst'),
      examId: examQuestionsMatch[1],
      question: String(body.question || ''),
      options: (body.options as string[]) || [],
      correctOptionIndex: Number(body.correctOptionIndex || 0),
      sortOrder: Number(body.sortOrder || 1),
    };
    db.questions.push(q);
    return { question: q } as T;
  }

  const examRulesMatch = path.match(/^\/api\/assessments\/exams\/([^/]+)\/placement-rules$/);
  if (examRulesMatch && method === 'POST') {
    const rule = {
      id: makeId('plr'),
      examId: examRulesMatch[1],
      minScore: Number(body.minScore || 0),
      maxScore: Number(body.maxScore || 100),
      targetGroupId: String(body.targetGroupId || ''),
      recommendationText: String(body.recommendationText || ''),
    };
    db.placementRules.push(rule);
    return { placementRule: rule } as T;
  }

  const examIdMatch = path.match(/^\/api\/assessments\/exams\/([^/]+)$/);
  if (examIdMatch) {
    if (method === 'PATCH') {
      const ex = db.exams.find((e) => e.id === examIdMatch[1]);
      if (ex) Object.assign(ex, body);
      return { exam: ex } as T;
    }
    if (method === 'DELETE') {
      db.exams = db.exams.filter((e) => e.id !== examIdMatch[1]);
      return { ok: true } as T;
    }
  }

  const questionDeleteMatch = path.match(/^\/api\/assessments\/questions\/([^/]+)$/);
  if (questionDeleteMatch && method === 'DELETE') {
    db.questions = db.questions.filter((q) => q.id !== questionDeleteMatch[1]);
    return { ok: true } as T;
  }

  const ruleDeleteMatch = path.match(/^\/api\/assessments\/placement-rules\/([^/]+)$/);
  if (ruleDeleteMatch && method === 'DELETE') {
    db.placementRules = db.placementRules.filter((r) => r.id !== ruleDeleteMatch[1]);
    return { ok: true } as T;
  }

  const grpAssignmentsMatch = path.match(/^\/api\/assessments\/groups\/([^/]+)\/assignments$/);
  if (grpAssignmentsMatch && method === 'GET') {
    return { assignments: db.assignments.filter((a) => a.groupId === grpAssignmentsMatch[1]) } as T;
  }

  if (path === '/api/assessments/assignments' && method === 'POST') {
    const asg = {
      id: makeId('asg'),
      groupId: String(body.groupId || ''),
      title: String(body.title || ''),
      description: body.description ? String(body.description) : null,
      fileKey: null,
      dueAt: body.dueAt ? String(body.dueAt) : null,
      createdAt: new Date().toISOString(),
    };
    db.assignments.unshift(asg);
    return { assignment: asg } as T;
  }

  const asgSubsMatch = path.match(/^\/api\/assessments\/assignments\/([^/]+)\/submissions$/);
  if (asgSubsMatch && method === 'GET') {
    return { submissions: db.submissions.filter((s) => s.assignmentId === asgSubsMatch[1]) } as T;
  }

  const gradeSubMatch = path.match(/^\/api\/assessments\/submissions\/([^/]+)\/grade$/);
  if (gradeSubMatch && method === 'POST') {
    const sub = db.submissions.find((s) => s.id === gradeSubMatch[1]);
    if (sub) {
      sub.grade = body.grade !== undefined ? Number(body.grade) : sub.grade;
      sub.feedbackText = body.feedbackText ? String(body.feedbackText) : sub.feedbackText;
      sub.gradedAt = new Date().toISOString();
    }
    return { submission: sub } as T;
  }

  // ==================== SUPPORT & NOTIFICATIONS ====================
  if (path === '/api/support/notifications' && method === 'GET') {
    const user = requireUser();
    return { notifications: db.notifications.filter((n) => n.userId === user.id) } as T;
  }

  const notifReadMatch = path.match(/^\/api\/support\/notifications\/([^/]+)\/read$/);
  if (notifReadMatch && method === 'POST') {
    const n = db.notifications.find((item) => item.id === notifReadMatch[1]);
    if (n) n.isRead = true;
    return { ok: true } as T;
  }

  if (path === '/api/support/internal') {
    const user = requireUser();
    if (method === 'GET') {
      const list = db.tickets.filter(
        (t) => t.channel === 'internal_comm' && (user.role === 'admin' || user.role === 'supervisor' || t.createdBy === user.id)
      );
      return { tickets: list } as T;
    }
    if (method === 'POST') {
      const id = makeId('tkt');
      const tkt = {
        id,
        channel: 'internal_comm' as const,
        targetRole: (body.targetRole as 'admin' | 'supervisor') || 'admin',
        subject: String(body.subject || ''),
        status: 'open' as const,
        createdBy: user.id,
        claimedBy: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.tickets.unshift(tkt);
      db.ticketMessages[id] = [
        {
          id: makeId('msg'),
          senderId: user.id,
          senderName: user.name,
          senderRole: user.role,
          body: String(body.body || body.message || ''),
          createdAt: new Date().toISOString(),
        },
      ];
      return { ticket: tkt } as T;
    }
  }

  if (path === '/api/support/tickets') {
    const user = requireUser();
    if (method === 'GET') {
      const channel = search.get('channel');
      let list = db.tickets;
      if (channel) list = list.filter((t) => t.channel === channel);
      if (user.role === 'student') list = list.filter((t) => t.createdBy === user.id);
      return { tickets: list } as T;
    }
    if (method === 'POST') {
      const id = makeId('tkt');
      const tkt = {
        id,
        channel: 'student_support' as const,
        targetRole: 'admin' as const,
        subject: String(body.subject || ''),
        status: 'open' as const,
        createdBy: user.id,
        claimedBy: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.tickets.unshift(tkt);
      db.ticketMessages[id] = [
        {
          id: makeId('msg'),
          senderId: user.id,
          senderName: user.name,
          senderRole: user.role,
          body: String(body.body || body.message || ''),
          createdAt: new Date().toISOString(),
        },
      ];
      return { ticket: tkt } as T;
    }
  }

  const tktMsgMatch = path.match(/^\/api\/support\/tickets\/([^/]+)\/messages$/);
  if (tktMsgMatch && method === 'POST') {
    const user = requireUser();
    const id = tktMsgMatch[1];
    const msg = {
      id: makeId('msg'),
      senderId: user.id,
      senderName: user.name,
      senderRole: user.role,
      body: String(body.body || ''),
      createdAt: new Date().toISOString(),
    };
    db.ticketMessages[id] = [...(db.ticketMessages[id] || []), msg];
    return { message: msg } as T;
  }

  const tktClaimMatch = path.match(/^\/api\/support\/tickets\/([^/]+)\/claim$/);
  if (tktClaimMatch && method === 'POST') {
    const user = requireUser();
    const tkt = db.tickets.find((t) => t.id === tktClaimMatch[1]);
    if (tkt) {
      tkt.status = 'claimed';
      tkt.claimedBy = user.id;
    }
    return { ticket: tkt } as T;
  }

  const tktCloseMatch = path.match(/^\/api\/support\/tickets\/([^/]+)\/close$/);
  if (tktCloseMatch && method === 'POST') {
    const tkt = db.tickets.find((t) => t.id === tktCloseMatch[1]);
    if (tkt) tkt.status = 'closed';
    return { ticket: tkt } as T;
  }

  const tktDetailMatch = path.match(/^\/api\/support\/tickets\/([^/]+)$/);
  if (tktDetailMatch && method === 'GET') {
    const ticket = db.tickets.find((t) => t.id === tktDetailMatch[1]) || db.tickets[0];
    return { ticket, messages: db.ticketMessages[ticket.id] || [] } as T;
  }

  // ==================== ADMIN ====================
  if (path === '/api/admin/overview' && method === 'GET') {
    return {
      counts: {
        activeStudents: db.users.filter((u) => u.role === 'student' && u.status === 'active').length,
        pendingPayments: db.payments.filter((p) => p.status === 'pending').length,
        pendingTeachers: db.users.filter((u) => u.role === 'teacher' && u.status === 'pending_approval').length,
        openTickets: db.tickets.filter((t) => t.status !== 'closed').length,
      },
      recentLogs: db.auditLogs.slice(0, 12),
    } as T;
  }

  if (path === '/api/admin/audit-logs' && method === 'GET') {
    const page = Number(search.get('page') || 1);
    const limit = Number(search.get('limit') || 20);
    const cat = search.get('category');
    const filtered = cat ? db.auditLogs.filter((l) => l.category === cat) : db.auditLogs;
    const start = (page - 1) * limit;
    return {
      logs: filtered.slice(start, start + limit),
      total: filtered.length,
      page,
      limit,
    } as T;
  }

  if (path === '/api/admin/users') {
    if (method === 'GET') {
      const role = search.get('role');
      const list = role ? db.users.filter((u) => u.role === role) : db.users;
      return { users: list } as T;
    }
    if (method === 'POST') {
      const user: AdminUserRow = {
        id: makeId('usr'),
        email: String(body.email || ''),
        name: String(body.name || ''),
        phone: body.phone ? String(body.phone) : null,
        whatsapp: body.whatsapp ? String(body.whatsapp) : null,
        role: (body.role as AdminUserRow['role']) || 'student',
        status: (body.status as AdminUserRow['status']) || 'active',
        teacherProfile: null,
        boundDeviceId: null,
        supervisorPermissions: null,
        createdAt: new Date().toISOString(),
      };
      db.users.unshift(user);
      return { user } as T;
    }
  }

  const userApprovalMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/teacher-approval$/);
  if (userApprovalMatch && method === 'POST') {
    const u = db.users.find((x) => x.id === userApprovalMatch[1]);
    if (u) u.status = body.approved ? 'active' : 'suspended';
    return { user: u } as T;
  }

  const userUnbindMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/unbind-device$/);
  if (userUnbindMatch && method === 'POST') {
    const u = db.users.find((x) => x.id === userUnbindMatch[1]);
    if (u) u.boundDeviceId = null;
    return { user: u } as T;
  }

  const userPermsMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/permissions$/);
  if (userPermsMatch && method === 'PATCH') {
    const u = db.users.find((x) => x.id === userPermsMatch[1]);
    if (u) u.supervisorPermissions = body as AdminUserRow['supervisorPermissions'];
    return { user: u } as T;
  }

  const userIdMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (userIdMatch) {
    const id = userIdMatch[1];
    if (method === 'PATCH') {
      const u = db.users.find((x) => x.id === id);
      if (u) Object.assign(u, body);
      return { user: u } as T;
    }
    if (method === 'DELETE') {
      db.users = db.users.filter((x) => x.id !== id);
      return { ok: true } as T;
    }
  }

  if (path === '/api/admin/events') {
    if (method === 'GET') return { events: db.events } as T;
    if (method === 'POST') {
      const evt = {
        id: makeId('evt'),
        title: String(body.title || ''),
        description: body.description ? String(body.description) : null,
        imageKey: 'event-1.jpg',
        eventDate: String(body.eventDate || new Date().toISOString()),
      };
      db.events.unshift(evt);
      return { event: evt } as T;
    }
  }

  const eventIdMatch = path.match(/^\/api\/admin\/events\/([^/]+)$/);
  if (eventIdMatch) {
    if (method === 'PATCH') {
      const evt = db.events.find((e) => e.id === eventIdMatch[1]);
      if (evt) Object.assign(evt, body);
      return { event: evt } as T;
    }
    if (method === 'DELETE') {
      db.events = db.events.filter((e) => e.id !== eventIdMatch[1]);
      return { ok: true } as T;
    }
  }

  if (path === '/api/admin/reports' && method === 'GET') {
    const period = (search.get('period') as 'daily' | 'weekly') || 'daily';
    const approvedRevenue = db.payments.filter((p) => p.status === 'approved').reduce((s, p) => s + p.amount, 0);
    return {
      period,
      newStudentsCount: period === 'daily' ? 18 : 94,
      revenue: period === 'daily' ? 14_500 : approvedRevenue,
      pendingPaymentsCount: db.payments.filter((p) => p.status === 'pending').length,
      teacherRosterChanges: db.auditLogs.filter((l) => l.category === 'user').slice(0, 8),
      inactiveStudentDays: db.settings.inactiveStudentDays || 14,
      idleGroupDays: db.settings.idleGroupDays || 21,
      inactiveStudents: db.users
        .filter((u) => u.role === 'student')
        .slice(10, 18)
        .map((u) => ({ studentId: u.id, name: u.name, email: u.email })),
      idleGroups: db.groups.slice(20, 26).map((g) => ({ id: g.id, title: g.title })),
    } as T;
  }

  if (path === '/api/admin/settings') {
    if (method === 'GET') return { settings: db.settings } as T;
    if (method === 'PATCH' || method === 'PUT') {
      Object.assign(db.settings, body);
      return { settings: db.settings } as T;
    }
  }

  // ==================== FINANCE ====================
  if (path === '/api/finance/summary' && method === 'GET') {
    const approvedPayments = db.payments.filter((p) => p.status === 'approved');
    const totalRevenue = approvedPayments.reduce((acc, p) => acc + p.amount, 0);
    const totalPayouts = db.payouts.reduce((acc, p) => acc + p.calculatedAmount + p.manualAdjustment, 0);
    const totalExpenses = db.expenses.reduce((acc, e) => acc + e.amount, 0);
    return {
      totalRevenue,
      totalPayouts,
      totalExpenses,
      netProfit: totalRevenue - totalPayouts - totalExpenses,
      paymentsCount: approvedPayments.length,
    } as T;
  }

  if (path === '/api/finance/payout-rules') {
    if (method === 'GET') return { rules: db.payoutRules } as T;
    if (method === 'POST') {
      const rule = {
        id: makeId('prl'),
        teacherId: String(body.teacherId || ''),
        groupId: body.groupId ? String(body.groupId) : null,
        ruleType: (body.ruleType as 'percentage' | 'per_student' | 'per_lecture') || 'percentage',
        value: Number(body.value || 60),
      };
      db.payoutRules.unshift(rule);
      return { rule } as T;
    }
  }

  const prlDeleteMatch = path.match(/^\/api\/finance\/payout-rules\/([^/]+)$/);
  if (prlDeleteMatch && method === 'DELETE') {
    db.payoutRules = db.payoutRules.filter((r) => r.id !== prlDeleteMatch[1]);
    return { ok: true } as T;
  }

  if (path === '/api/finance/payouts' && method === 'GET') {
    return { payouts: db.payouts } as T;
  }

  if (path === '/api/finance/payouts/calculate' && method === 'POST') {
    return { createdCount: 3 } as T;
  }

  const payoutMatch = path.match(/^\/api\/finance\/payouts\/([^/]+)$/);
  if (payoutMatch && method === 'PATCH') {
    const p = db.payouts.find((x) => x.id === payoutMatch[1]);
    if (p) Object.assign(p, body);
    return { payout: p } as T;
  }

  if (path === '/api/finance/expenses') {
    if (method === 'GET') return { expenses: db.expenses } as T;
    if (method === 'POST') {
      const exp = {
        id: makeId('exp'),
        title: String(body.title || ''),
        category: String(body.category || 'عام'),
        amount: Number(body.amount || 0),
        expenseDate: String(body.expenseDate || new Date().toISOString()),
        note: body.note ? String(body.note) : null,
      };
      db.expenses.unshift(exp);
      return { expense: exp } as T;
    }
  }

  const expDeleteMatch = path.match(/^\/api\/finance\/expenses\/([^/]+)$/);
  if (expDeleteMatch && method === 'DELETE') {
    db.expenses = db.expenses.filter((e) => e.id !== expDeleteMatch[1]);
    return { ok: true } as T;
  }

  if (path === '/api/finance/backups') {
    if (method === 'GET') return { backups: db.backups } as T;
    if (method === 'POST') {
      const b = {
        key: `backups/academy-db-${new Date().toISOString().slice(0, 10)}.sqlite`,
        size: 3_120_000,
        uploadedAt: new Date().toISOString(),
      };
      db.backups.unshift(b);
      return { backup: b } as T;
    }
  }

  // ==================== PLAYER ====================
  if (path === '/api/player/launch' && method === 'POST') {
    const lectureId = String(body.lectureId || 'lec_0001');
    return {
      launchUrl: `secureplayer://play?token=demo_${lectureId}&api=https://static-demo.invalid`,
    } as T;
  }

  throw new ApiError(404, 'NOT_FOUND', `Static mock endpoint not found: ${method} ${path}`);
}
