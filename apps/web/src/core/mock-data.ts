import type { AuthUser, UserRole, UserStatus } from './auth';
import type {
  AdminCategoryRow,
  AdminCouponRow,
  AdminCourseRow,
  AdminEventRow,
  AdminGrantRow,
  AdminGroupRow,
  AdminPaymentRow,
  AdminSubscriptionRow,
  AdminUserRow,
  AuditLogItem,
  BackupRow,
  ExpenseRow,
  OperationalSettingsData,
  PayoutRow,
  PayoutRuleRow,
  SupportMessageRow,
  SupportTicketRow,
} from '../modules/admin/admin.types';
import type {
  GroupAnnouncement,
  GroupExamSummary,
  IssuedCertificate,
} from '../modules/student/student.types';
import type {
  TeacherAssignment,
  TeacherAssignmentSubmission,
  TeacherAttachmentItem,
  TeacherExamQuestion,
  TeacherLectureItem,
  TeacherPlacementRule,
  TeacherPrivateNote,
} from '../modules/teacher/teacher.types';

export interface MockNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface MockDatabase {
  users: AdminUserRow[];
  categories: AdminCategoryRow[];
  courses: AdminCourseRow[];
  groups: AdminGroupRow[];
  events: AdminEventRow[];
  lectures: TeacherLectureItem[];
  attachments: TeacherAttachmentItem[];
  announcements: GroupAnnouncement[];
  privateNotes: Array<TeacherPrivateNote & { groupId: string; studentId: string }>;
  studentLectureNotes: Record<string, string>;
  watchedLectures: Record<string, string[]>;
  subscriptions: AdminSubscriptionRow[];
  payments: AdminPaymentRow[];
  coupons: AdminCouponRow[];
  grants: AdminGrantRow[];
  exams: GroupExamSummary[];
  questions: TeacherExamQuestion[];
  placementRules: TeacherPlacementRule[];
  assignments: TeacherAssignment[];
  submissions: TeacherAssignmentSubmission[];
  certificates: Array<
    IssuedCertificate & {
      studentName: string;
      groupTitle: string;
      courseTitleAr: string;
      courseTitleEn: string;
    }
  >;
  tickets: SupportTicketRow[];
  ticketMessages: Record<string, SupportMessageRow[]>;
  notifications: MockNotification[];
  auditLogs: AuditLogItem[];
  payoutRules: PayoutRuleRow[];
  payouts: PayoutRow[];
  expenses: ExpenseRow[];
  backups: BackupRow[];
  settings: OperationalSettingsData;
}

const ARABIC_FIRST_NAMES = [
  'أحمد', 'محمد', 'يوسف', 'عمر', 'كريم', 'طارق', 'مصطفى', 'خالد', 'إبراهيم', 'عبدالرحمن',
  'سارة', 'نور', 'مريم', 'فاطمة', 'سلمى', 'ياسمين', 'هبة', 'آية', 'دينا', 'ريم',
  'زياد', 'حمزة', 'علي', 'حسام', 'وليد', 'تامر', 'شريف', 'رامي', 'مازن', 'باسم',
  'ملك', 'جنى', 'حبيبة', 'ندى', 'روان', 'لينا', 'تسنيم', 'مي', 'إيمان', 'هدى',
];

const ARABIC_LAST_NAMES = [
  'الشافعي', 'المنصور', 'العربي', 'السيد', 'حسن', 'فاروق', 'سليمان', 'عبدالله', 'نصر', 'بركات',
  'النجار', 'الصاوي', 'رشاد', 'جمال', 'كمال', 'صالح', 'حافظ', 'زكي', 'فؤاد', 'عاشور',
  'المصري', 'الحسيني', 'الخطيب', 'عامر', 'مجدي', 'توفيق', 'بدر', 'سعد', 'شوقي', 'رمضان',
];

const CATEGORY_DEFS = [
  { ar: 'البرمجة وتطوير الويب', en: 'Web Development & Programming', img: 'cat-1.jpg' },
  { ar: 'الذكاء الاصطناعي وعلوم البيانات', en: 'AI & Data Science', img: 'cat-2.jpg' },
  { ar: 'التصميم الجرافيكي والمونتاج', en: 'Graphic Design & Video Editing', img: 'cat-3.jpg' },
  { ar: 'التسويق الرقمي وإدارة الأعمال', en: 'Digital Marketing & Business', img: 'cat-4.jpg' },
  { ar: 'تطوير تطبيقات الموبايل', en: 'Mobile App Development', img: 'cat-1.jpg' },
  { ar: 'الأمن السيبراني والشبكات', en: 'Cybersecurity & Networking', img: 'cat-2.jpg' },
  { ar: 'اللغات والترجمة الاحترافية', en: 'Languages & Translation', img: 'cat-3.jpg' },
  { ar: 'المحاسبة والتحليل المالي', en: 'Accounting & Financial Analysis', img: 'cat-4.jpg' },
  { ar: 'الهندسة والتصميم المعماري', en: 'Engineering & Architecture', img: 'cat-1.jpg' },
  { ar: 'المهارات القيادية والإدارة', en: 'Leadership & Management', img: 'cat-2.jpg' },
  { ar: 'التجارة الإلكترونية والعمل الحر', en: 'E-Commerce & Freelancing', img: 'cat-3.jpg' },
  { ar: 'العلوم الطبية والصحية', en: 'Medical & Health Sciences', img: 'cat-4.jpg' },
];

const COURSE_TOPICS_AR = [
  'الأساسيات الشاملة',
  'المسار العملي المتقدم',
  'بناء المشاريع الواقعية',
  'الاحتراف من الصفر للإنتاج',
];

const COURSE_TOPICS_EN = [
  'Comprehensive Fundamentals',
  'Advanced Practical Track',
  'Real-World Project Building',
  'Zero to Production Mastery',
];

const TEACHER_SPECIALTIES = [
  'تطوير الواجهات الأمامية وReact',
  'هندسة الباك اند وقواعد البيانات',
  'الذكاء الاصطناعي وتعلم الآلة',
  'تصميم تجربة المستخدم UI/UX',
  'التسويق الرقمي ونمو الأعمال',
  'الأمن السيبراني واختبار الاختراق',
  'تطوير تطبيقات Flutter',
  'إدارة المنتجات والتحليل المالي',
];

const EXPENSE_CATEGORIES = ['استضافة وسيرفرات', 'تسويق وإعلانات', 'رواتب وتشغيل', 'إنتاج محتوى', 'تراخيص برمجية'];

function pad(n: number, len = 4): string {
  return String(n).padStart(len, '0');
}

function daysAgoIso(days: number, hoursOffset = 0): string {
  const ms = Date.now() - days * 86_400_000 - hoursOffset * 3_600_000;
  return new Date(ms).toISOString();
}

function daysFromNowIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

function pick<T>(arr: readonly T[], index: number): T {
  return arr[index % arr.length];
}

export function demoImageUrl(fileName: string | null | undefined): string | null {
  if (!fileName) return null;
  if (fileName.startsWith('http') || fileName.startsWith('/')) return fileName;
  return `/demo-images/${fileName}`;
}

export function createMockDatabase(): MockDatabase {
  const users: AdminUserRow[] = [];

  // 1. Admins (2)
  users.push({
    id: 'usr_admin_001',
    email: 'admin@academy.com',
    name: 'طارق المنصور',
    phone: '01001234567',
    whatsapp: '201001234567',
    role: 'admin',
    status: 'active',
    teacherProfile: null,
    boundDeviceId: null,
    supervisorPermissions: null,
    createdAt: daysAgoIso(360),
  });
  users.push({
    id: 'usr_admin_002',
    email: 'director@academy.demo',
    name: 'سارة الشافعي',
    phone: '01009876543',
    whatsapp: '201009876543',
    role: 'admin',
    status: 'active',
    teacherProfile: null,
    boundDeviceId: null,
    supervisorPermissions: null,
    createdAt: daysAgoIso(340),
  });

  // 2. Supervisors (5)
  for (let i = 1; i <= 5; i++) {
    users.push({
      id: `usr_sup_${pad(i, 3)}`,
      email: i === 1 ? 'supervisor@academy.com' : `supervisor${i}@academy.com`,
      name: `${pick(ARABIC_FIRST_NAMES, i + 4)} ${pick(ARABIC_LAST_NAMES, i * 3)}`,
      phone: `0111${pad(100000 + i * 137, 7)}`,
      whatsapp: `20111${pad(100000 + i * 137, 7)}`,
      role: 'supervisor',
      status: 'active',
      teacherProfile: null,
      boundDeviceId: null,
      supervisorPermissions: {
        canApprovePayments: true,
        canManageUsers: i <= 3,
        canManageContent: i <= 4,
        canHandleSupport: true,
        canViewFinance: false,
      },
      createdAt: daysAgoIso(250 - i * 10),
    });
  }

  // 3. Teachers (30)
  const teachers: AdminUserRow[] = [];
  for (let i = 1; i <= 30; i++) {
    const status: UserStatus = i <= 25 ? 'active' : 'pending_approval';
    const specialty = pick(TEACHER_SPECIALTIES, i - 1);
    const teacher: AdminUserRow = {
      id: `usr_tch_${pad(i, 3)}`,
      email: i === 1 ? 'teacher@academy.com' : `teacher${i}@academy.com`,
      name: `د. ${pick(ARABIC_FIRST_NAMES, i * 2)} ${pick(ARABIC_LAST_NAMES, i * 5)}`,
      phone: `0122${pad(200000 + i * 241, 7)}`,
      whatsapp: `20122${pad(200000 + i * 241, 7)}`,
      role: 'teacher',
      status,
      teacherProfile: {
        job: 'محاضر ومدرب معتمد',
        specialty,
        subjects: [specialty],
        bioAr: `خبير في ${specialty} مع أكثر من ${4 + (i % 10)} سنوات من الخبرة العملية والتدريسية.`,
        bioEn: `Specialist in ${specialty} with ${4 + (i % 10)}+ years of practical and teaching experience.`,
        yearsOfExperience: 4 + (i % 10),
      },
      boundDeviceId: null,
      supervisorPermissions: null,
      createdAt: daysAgoIso(240 - i * 5),
    };
    teachers.push(teacher);
    users.push(teacher);
  }

  // 4. Students (300)
  const students: AdminUserRow[] = [];
  for (let i = 1; i <= 300; i++) {
    const status: UserStatus = i % 37 === 0 ? 'suspended' : 'active';
    const student: AdminUserRow = {
      id: `usr_std_${pad(i, 3)}`,
      email: i === 1 ? 'student@academy.com' : `student${i}@academy.com`,
      name: `${pick(ARABIC_FIRST_NAMES, i)} ${pick(ARABIC_LAST_NAMES, i * 7)}`,
      phone: `010${pad(1000000 + i * 319, 8)}`,
      whatsapp: `2010${pad(1000000 + i * 319, 8)}`,
      role: 'student',
      status,
      teacherProfile: null,
      boundDeviceId: i % 3 === 0 ? `DEV-AND-${pad(i * 19, 6)}` : null,
      supervisorPermissions: null,
      createdAt: daysAgoIso(180 - (i % 175), i % 24),
    };
    students.push(student);
    users.push(student);
  }

  // 5. Categories (12)
  const categories: AdminCategoryRow[] = CATEGORY_DEFS.map((def, idx) => ({
    id: `cat_${pad(idx + 1, 3)}`,
    parentId: null,
    nameAr: def.ar,
    nameEn: def.en,
    imageKey: def.img,
    sortOrder: idx + 1,
  }));

  // 6. Courses (48 — 4 per category)
  const courses: AdminCourseRow[] = [];
  let courseCounter = 1;
  for (let cIdx = 0; cIdx < categories.length; cIdx++) {
    const cat = categories[cIdx];
    for (let t = 0; t < 4; t++) {
      const id = `crs_${pad(courseCounter, 3)}`;
      const imgNum = ((courseCounter - 1) % 6) + 1;
      courses.push({
        id,
        categoryId: cat.id,
        titleAr: `${cat.nameAr} — ${COURSE_TOPICS_AR[t]}`,
        titleEn: `${cat.nameEn} — ${COURSE_TOPICS_EN[t]}`,
        descriptionAr: `برنامج تدريبي متكامل يغطي ${COURSE_TOPICS_AR[t]} في مجال ${cat.nameAr} مع تطبيقات عملية واختبارات تقييمية.`,
        descriptionEn: `Comprehensive training program covering ${COURSE_TOPICS_EN[t]} in ${cat.nameEn} with hands-on projects and assessments.`,
        imageKey: `course-${imgNum}.jpg`,
        placementTestRequired: t >= 2,
        sortOrder: courseCounter,
      });
      courseCounter++;
    }
  }

  // 7. Groups (144 — 3 per course)
  const groups: AdminGroupRow[] = [];
  const activeTeachers = teachers.filter((t) => t.status === 'active');
  let groupCounter = 1;
  for (let cIdx = 0; cIdx < courses.length; cIdx++) {
    const course = courses[cIdx];
    for (let g = 1; g <= 3; g++) {
      const teacher = g === 1 && cIdx < 6 ? activeTeachers[0] : pick(activeTeachers, groupCounter);
      const billingModel: AdminGroupRow['billingModel'] =
        g === 3 && cIdx % 4 === 0 ? 'free' : g % 2 === 0 ? 'one_time' : 'monthly';
      const price = billingModel === 'free' ? 0 : billingModel === 'monthly' ? 250 + ((groupCounter % 6) * 100) : 950 + ((groupCounter % 5) * 200);
      const imgNum = ((groupCounter - 1) % 6) + 1;
      groups.push({
        id: `grp_${pad(groupCounter, 3)}`,
        courseId: course.id,
        teacherId: teacher.id,
        title: `مجموعة ${g === 1 ? 'الصباحية' : g === 2 ? 'المسائية' : 'المكثفة'} #${groupCounter}`,
        imageKey: `group-${imgNum}.jpg`,
        capacity: 40 + (groupCounter % 4) * 15,
        billingModel,
        price,
        chatLink: `https://t.me/academy_group_${groupCounter}`,
        chatLinkType: groupCounter % 2 === 0 ? 'whatsapp' : 'telegram',
        isApproved: groupCounter <= 136,
        attributes: { schedule: g === 1 ? 'الأحد والثلاثاء' : 'الإثنين والأربعاء' },
      });
      groupCounter++;
    }
  }

  // 8. Events (24)
  const events: AdminEventRow[] = Array.from({ length: 24 }, (_, idx) => ({
    id: `evt_${pad(idx + 1, 3)}`,
    title: `ورشة عمل مباشرة #${idx + 1}: تطبيقات عملية ومراجعة شاملة`,
    description: 'لقاء تفاعلي مباشر مع المحاضرين لمناقشة أبرز الأسئلة وحل التحديات العملية.',
    imageKey: `event-${(idx % 3) + 1}.jpg`,
    eventDate: idx < 12 ? daysFromNowIso(idx + 2) : daysAgoIso(idx - 10),
  }));

  // 9. Lectures (432 — 3 per group) & Attachments (240) & Announcements (144)
  const lectures: TeacherLectureItem[] = [];
  const attachments: TeacherAttachmentItem[] = [];
  const announcements: GroupAnnouncement[] = [];
  let lecCounter = 1;
  let attCounter = 1;
  let annCounter = 1;

  for (let gIdx = 0; gIdx < groups.length; gIdx++) {
    const grp = groups[gIdx];
    const teacher = users.find((u) => u.id === grp.teacherId) || activeTeachers[0];
    for (let l = 1; l <= 3; l++) {
      const lecId = `lec_${pad(lecCounter, 4)}`;
      const lecAtts: TeacherAttachmentItem[] = [];
      if (lecCounter % 2 === 0 || l === 1) {
        const att: TeacherAttachmentItem = {
          id: `att_${pad(attCounter, 4)}`,
          lectureId: lecId,
          title: `ملخص المحاضرة ${l} وتمارين PDF`,
          fileKey: `attachments/${grp.id}/${lecId}.pdf`,
          isFree: l === 1,
        };
        attachments.push(att);
        lecAtts.push(att);
        attCounter++;
      }

      lectures.push({
        id: lecId,
        groupId: grp.id,
        title: `المحاضرة ${l}: المفاهيم الأساسية والتطبيق العملي`,
        description: `شرح تفصيلي لمحاور المحاضرة ${l} ضمن ${grp.title} مع أمثلة تطبيقية.`,
        thumbnailKey: `lec-${((lecCounter - 1) % 8) + 1}.jpg`,
        thumbnailUrl: demoImageUrl(`lec-${((lecCounter - 1) % 8) + 1}.jpg`),
        videoKey: `videos/${grp.id}/${lecId}.mp4`,
        isFree: l === 1,
        scheduledAt: daysAgoIso(30 - l * 3),
        sortOrder: l,
        attachments: lecAtts,
        attendanceCount: 12 + (lecCounter % 35),
      });
      lecCounter++;
    }

    announcements.push({
      id: `ann_${pad(annCounter++, 4)}`,
      groupId: grp.id,
      authorId: teacher.id,
      authorName: teacher.name,
      body: `مرحباً بكم في ${grp.title}! تم رفع جدول المحاضرات والملفات التمهيدية. بالتوفيق للجميع.`,
      createdAt: daysAgoIso(10 - (gIdx % 9)),
    });
  }

  // 10. Subscriptions (360) & Payments (280)
  const subscriptions: AdminSubscriptionRow[] = [];
  const payments: AdminPaymentRow[] = [];
  const watchedLectures: Record<string, string[]> = {};

  // Give demo student (students[0]) 6 rich subscriptions so Student Portal is full
  for (let g = 0; g < 6; g++) {
    const grp = groups[g];
    const subId = `sub_${pad(g + 1, 4)}`;
    subscriptions.push({
      id: subId,
      studentId: students[0].id,
      studentName: students[0].name,
      studentEmail: students[0].email,
      groupId: grp.id,
      groupTitle: grp.title,
      status: g === 5 ? 'expired' : 'active',
      startsAt: daysAgoIso(45 - g * 5),
      expiresAt: g === 5 ? daysAgoIso(2) : daysFromNowIso(25 + g * 5),
    });
    const grpLecs = lectures.filter((l) => l.groupId === grp.id);
    if (grpLecs.length > 0) {
      watchedLectures[`${students[0].id}:${grp.id}`] = grpLecs.slice(0, 2).map((l) => l.id);
    }
  }

  for (let s = 7; s <= 360; s++) {
    const student = pick(students, s);
    const grp = pick(groups, s * 3);
    const status: AdminSubscriptionRow['status'] =
      s % 15 === 0 ? 'cancelled' : s % 9 === 0 ? 'expired' : 'active';
    subscriptions.push({
      id: `sub_${pad(s, 4)}`,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      groupId: grp.id,
      groupTitle: grp.title,
      status,
      startsAt: daysAgoIso(60 - (s % 55)),
      expiresAt: status === 'active' ? daysFromNowIso(10 + (s % 50)) : daysAgoIso(1 + (s % 10)),
    });
  }

  for (let p = 1; p <= 280; p++) {
    const student = p <= 4 ? students[0] : pick(students, p + 5);
    const grp = pick(groups, p * 2);
    const status: AdminPaymentRow['status'] =
      p <= 100 ? 'pending' : p <= 220 ? 'approved' : 'rejected';
    payments.push({
      id: `pay_${pad(p, 4)}`,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentPhone: student.phone,
      studentWhatsapp: student.whatsapp,
      groupId: grp.id,
      groupTitle: grp.title,
      amount: grp.price || 350,
      method: p % 2 === 0 ? 'instapay' : 'vodafone_cash',
      senderNumber: `010${pad(5000000 + p * 777, 8)}`,
      receiptKey: `receipt-${(p % 2) + 1}.jpg`,
      receiptUrl: demoImageUrl(`receipt-${(p % 2) + 1}.jpg`),
      status,
      rejectionReason: status === 'rejected' ? 'صورة الإيصال غير واضحة أو المبلغ غير مطابق' : null,
      createdAt: daysAgoIso(p % 90, p % 12),
    });
  }

  // 11. Coupons (20) & Grants (30)
  const COUPON_CODES = [
    'DEMO10', 'WELCOME15', 'VIP25', 'RAMADAN30', 'SUMMER20',
    'STUDENT50', 'PRO15', 'ELITE40', 'START10', 'FLASH35',
  ];
  const coupons: AdminCouponRow[] = Array.from({ length: 20 }, (_, idx) => ({
    id: `cpn_${pad(idx + 1, 3)}`,
    code: idx < COUPON_CODES.length ? COUPON_CODES[idx] : `ACADEMY${idx + 1}`,
    discountType: idx % 3 === 0 ? 'fixed' : 'percentage',
    discountValue: idx % 3 === 0 ? 100 : 10 + (idx % 4) * 10,
    maxUses: 100,
    usedCount: 5 + (idx * 3) % 45,
    expiresAt: daysFromNowIso(30 + idx * 5),
    isActive: idx < 17,
  }));

  const grants: AdminGrantRow[] = Array.from({ length: 30 }, (_, idx) => ({
    id: `grn_${pad(idx + 1, 3)}`,
    studentId: pick(students, idx * 4).id,
    groupId: pick(groups, idx * 5).id,
    grantedBy: users[0].id,
    note: 'منحة تفوق دراسي كاملة',
    createdAt: daysAgoIso(idx * 2 + 1),
  }));

  // 12. Exams (60), Questions (300), Placement Rules (24), Assignments (150), Submissions (300), Certificates (120)
  const exams: GroupExamSummary[] = [];
  const questions: TeacherExamQuestion[] = [];
  const placementRules: TeacherPlacementRule[] = [];
  let qCounter = 1;

  for (let e = 1; e <= 60; e++) {
    const grp = pick(groups, e - 1);
    const type: GroupExamSummary['type'] = e % 5 === 0 ? 'placement' : e % 3 === 0 ? 'final' : 'regular';
    const examId = `exm_${pad(e, 3)}`;
    exams.push({
      id: examId,
      courseId: grp.courseId,
      groupId: type === 'placement' ? null : grp.id,
      title: type === 'placement' ? `اختبار تحديد المستوى #${e}` : `تقييم الوحدة ${e}`,
      type,
      passingScore: 60,
      scheduledAt: daysAgoIso(5),
    });

    for (let q = 1; q <= 5; q++) {
      questions.push({
        id: `qst_${pad(qCounter++, 4)}`,
        examId,
        question: `السؤال ${q} في ${type === 'placement' ? 'تحديد المستوى' : 'الاختبار'}: ما هي الممارسة الأصح لتطبيق المفهوم رقم ${q}؟`,
        options: [
          'تطبيق المنهجية القياسية والتحقق من النتائج',
          'تجاهل الخطوات التمهيدية والبدء مباشرة',
          'الاعتماد على الحلول المؤقتة فقط',
          'جميع ما سبق غير صحيح',
        ],
        correctOptionIndex: 0,
        sortOrder: q,
      });
    }

    if (type === 'placement' && placementRules.length < 24) {
      placementRules.push({
        id: `plr_${pad(placementRules.length + 1, 3)}`,
        examId,
        minScore: 0,
        maxScore: 59,
        targetGroupId: grp.id,
        recommendationText: 'نوصي بالبدء بالمجموعة التأسيسية لتقوية الأساسيات.',
      });
      placementRules.push({
        id: `plr_${pad(placementRules.length + 1, 3)}`,
        examId,
        minScore: 60,
        maxScore: 100,
        targetGroupId: pick(groups, e + 1).id,
        recommendationText: 'مستواك ممتاز! يمكنك الالتحاق مباشرة بالمجموعة المتقدمة.',
      });
    }
  }

  const assignments: TeacherAssignment[] = [];
  const submissions: TeacherAssignmentSubmission[] = [];
  let subCounter = 1;

  for (let a = 1; a <= 150; a++) {
    const grp = pick(groups, a - 1);
    const asgId = `asg_${pad(a, 3)}`;
    assignments.push({
      id: asgId,
      groupId: grp.id,
      title: `التكليف العملي #${a}: مشروع تطبيقي`,
      description: 'قم برفع ملف الحل بصيغة PDF مع توضيح خطوات التنفيذ.',
      fileKey: null,
      dueAt: daysFromNowIso(7 + (a % 14)),
      createdAt: daysAgoIso(12 - (a % 10)),
    });

    for (let s = 1; s <= 2; s++) {
      const student = pick(students, a + s * 3);
      const graded = subCounter % 2 === 0;
      submissions.push({
        id: `subm_${pad(subCounter++, 4)}`,
        assignmentId: asgId,
        studentId: student.id,
        studentName: student.name,
        studentEmail: student.email,
        fileKey: `submissions/${asgId}/${student.id}.pdf`,
        fileUrl: null,
        audioKey: null,
        audioUrl: null,
        feedbackText: graded ? 'عمل ممتاز ومرتب، استمر في التقدم!' : null,
        feedbackAudioKey: null,
        feedbackAudioUrl: null,
        grade: graded ? 82 + (subCounter % 18) : null,
        submittedAt: daysAgoIso(3),
        gradedAt: graded ? daysAgoIso(1) : null,
      });
    }
  }

  const certificates = Array.from({ length: 120 }, (_, idx) => {
    const student = idx === 0 ? students[0] : pick(students, idx * 2);
    const grp = pick(groups, idx);
    const course = courses.find((c) => c.id === grp.courseId) || courses[0];
    return {
      id: `cert_${pad(idx + 1, 4)}`,
      studentId: student.id,
      groupId: grp.id,
      verificationCode: `CERT-2026-${pad(idx + 1, 4)}`,
      issuedAt: daysAgoIso(idx % 60),
      studentName: student.name,
      groupTitle: grp.title,
      courseTitleAr: course.titleAr,
      courseTitleEn: course.titleEn,
    };
  });

  // 13. Private Notes (120)
  const privateNotes = Array.from({ length: 120 }, (_, idx) => {
    const grp = pick(groups, idx);
    const teacher = users.find((u) => u.id === grp.teacherId) || activeTeachers[0];
    const student = pick(students, idx * 3);
    return {
      id: `pnote_${pad(idx + 1, 4)}`,
      groupId: grp.id,
      studentId: student.id,
      note: `ملاحظة متابعة #${idx + 1}: أداء الطالب منتظم ويحتاج لمراجعة إضافية في الجزء العملي.`,
      authorId: teacher.id,
      authorName: teacher.name,
      createdAt: daysAgoIso(idx % 20),
    };
  });

  // 14. Support Tickets (140 student + 40 internal) & Messages
  const tickets: SupportTicketRow[] = [];
  const ticketMessages: Record<string, SupportMessageRow[]> = {};
  const ticketSubjects = [
    'استفسار عن تفعيل الاشتراك',
    'مشكلة في تشغيل المحاضرة على التطبيق',
    'طلب تغيير المجموعة الدراسية',
    'مراجعة إيصال الدفع',
    'استفسار عن الشهادة المعتمدة',
  ];

  for (let t = 1; t <= 180; t++) {
    const isInternal = t > 140;
    const creator = isInternal ? pick(activeTeachers, t) : t <= 3 ? students[0] : pick(students, t);
    const status: SupportTicketRow['status'] =
      t % 3 === 0 ? 'closed' : t % 2 === 0 ? 'claimed' : 'open';
    const id = `tkt_${pad(t, 4)}`;
    tickets.push({
      id,
      channel: isInternal ? 'internal_comm' : 'student_support',
      targetRole: t % 4 === 0 ? 'supervisor' : 'admin',
      subject: isInternal
        ? `تواصل داخلي #${t - 140}: تنسيق جدول المجموعات`
        : `${pick(ticketSubjects, t)} (#${t})`,
      status,
      createdBy: creator.id,
      claimedBy: status !== 'open' ? users[0].id : null,
      createdAt: daysAgoIso(t % 45),
      updatedAt: daysAgoIso(t % 10),
    });

    ticketMessages[id] = [
      {
        id: `msg_${id}_1`,
        senderId: creator.id,
        senderName: creator.name,
        senderRole: creator.role,
        body: isInternal
          ? 'السلام عليكم، نرجو مراجعة طلب اعتماد المجموعة الجديدة وتحديث المواعيد.'
          : 'السلام عليكم، أرجو المساعدة بخصوص هذا الطلب في أقرب وقت ممكن.',
        createdAt: daysAgoIso(t % 45),
      },
      ...(status !== 'open'
        ? [
            {
              id: `msg_${id}_2`,
              senderId: users[0].id,
              senderName: users[0].name,
              senderRole: 'admin',
              body: 'أهلاً بك، تم استلام طلبك وجارٍ المتابعة والتنفيذ الآن.',
              createdAt: daysAgoIso(t % 10),
            },
          ]
        : []),
    ];
  }

  // 15. Notifications (120)
  const notifications: MockNotification[] = Array.from({ length: 120 }, (_, idx) => ({
    id: `ntf_${pad(idx + 1, 4)}`,
    userId: idx < 15 ? students[0].id : idx < 30 ? activeTeachers[0].id : users[0].id,
    title: idx % 2 === 0 ? 'تم تحديث جدول المحاضرات' : 'إشعار جديد من المنصة',
    body: `تمت إضافة محتوى جديد وتحديث البيانات (${idx + 1}).`,
    isRead: idx % 3 === 0,
    createdAt: daysAgoIso(idx % 30),
  }));

  // 16. Audit Logs (150)
  const auditCategories: AuditLogItem['category'][] = ['enrollment', 'payment', 'user', 'content', 'system'];
  const auditLogs: AuditLogItem[] = Array.from({ length: 150 }, (_, idx) => ({
    id: `log_${pad(idx + 1, 4)}`,
    actorId: users[0].id,
    actorName: idx % 3 === 0 ? users[2].name : users[0].name,
    summary: `عملية نظامية مسجلة #${idx + 1}: مراجعة وتحديث بيانات التشغيل`,
    category: pick(auditCategories, idx),
    createdAt: daysAgoIso(idx % 40, idx % 12),
  }));

  // 17. Finance: Payout Rules (30), Payouts (150), Expenses (120), Backups (12)
  const payoutRules: PayoutRuleRow[] = activeTeachers.map((t, idx) => ({
    id: `prl_${pad(idx + 1, 3)}`,
    teacherId: t.id,
    groupId: null,
    ruleType: idx % 3 === 0 ? 'per_student' : 'percentage',
    value: idx % 3 === 0 ? 120 : 60 + (idx % 3) * 5,
  }));

  const payouts: PayoutRow[] = Array.from({ length: 150 }, (_, idx) => ({
    id: `pyo_${pad(idx + 1, 4)}`,
    teacherId: pick(activeTeachers, idx).id,
    periodStart: daysAgoIso(60 - (idx % 30)),
    periodEnd: daysAgoIso(30 - (idx % 25)),
    calculatedAmount: 3500 + (idx % 12) * 750,
    manualAdjustment: idx % 5 === 0 ? 250 : 0,
    adjustmentNote: idx % 5 === 0 ? 'مكافأة التزام وجودة تقييمات' : null,
    status: idx < 50 ? 'pending' : 'paid',
    paidAt: idx < 50 ? null : daysAgoIso(idx % 20),
  }));

  const expenses: ExpenseRow[] = Array.from({ length: 120 }, (_, idx) => ({
    id: `exp_${pad(idx + 1, 4)}`,
    title: `مصروف تشغيلي #${idx + 1}`,
    category: pick(EXPENSE_CATEGORIES, idx),
    amount: 450 + (idx % 15) * 320,
    expenseDate: daysAgoIso(idx % 90),
    note: 'فاتورة تشغيلية معتمدة',
  }));

  const backups: BackupRow[] = Array.from({ length: 12 }, (_, idx) => ({
    key: `backups/academy-db-2026-${pad(12 - idx, 2)}-01.sqlite`,
    size: 2_450_000 + idx * 145_000,
    uploadedAt: daysAgoIso(idx * 7),
  }));

  const settings: OperationalSettingsData = {
    heroTitleAr: 'منصة تعليمية متكاملة لبناء المهارات العملية',
    heroTitleEn: 'A Complete Academy Platform for Practical Mastery',
    heroSubtitleAr: 'تعلم من نخبة المدربين عبر مجموعات تفاعلية، محاضرات محمية، اختبارات تقييمية، وشهادات موثقة.',
    heroSubtitleEn: 'Learn from top instructors through interactive cohorts, protected lectures, assessments, and verified certificates.',
    heroImageKey: 'hero-banner.jpg',
    vodafoneCashNumber: '01001234567',
    instapayAccount: 'academy@instapay',
    inactiveStudentDays: 14,
    idleGroupDays: 21,
    maintenanceMode: false,
  };

  return {
    users,
    categories,
    courses,
    groups,
    events,
    lectures,
    attachments,
    announcements,
    privateNotes,
    studentLectureNotes: {},
    watchedLectures,
    subscriptions,
    payments,
    coupons,
    grants,
    exams,
    questions,
    placementRules,
    assignments,
    submissions,
    certificates,
    tickets,
    ticketMessages,
    notifications,
    auditLogs,
    payoutRules,
    payouts,
    expenses,
    backups,
    settings,
  };
}

let cachedDb: MockDatabase | null = null;

export function getMockDb(): MockDatabase {
  if (!cachedDb) {
    cachedDb = createMockDatabase();
  }
  return cachedDb;
}

export function toAuthUser(u: AdminUserRow): AuthUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    whatsapp: u.whatsapp,
    role: u.role,
    status: u.status,
    teacherProfile: u.teacherProfile,
    supervisorPermissions: u.supervisorPermissions,
  };
}
