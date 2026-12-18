import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/core/crypto.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const apiDir = resolve(__dirname, '..');
const outSqlPath = resolve(apiDir, '.wrangler', 'seed-dev.sql');

function sqlStr(value: string | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlJson(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  return sqlStr(JSON.stringify(value));
}

function sqlBool(value: boolean): string {
  return value ? '1' : '0';
}

function sqlNum(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  return String(value);
}

function pushBatchedInserts(
  statements: string[],
  table: string,
  columns: string[],
  rows: string[][],
  batchSize = 50
): void {
  if (rows.length === 0) return;
  const colList = columns.join(', ');
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const valuesList = chunk.map((r) => `(${r.join(', ')})`).join(',\n  ');
    statements.push(`INSERT INTO ${table} (${colList}) VALUES\n  ${valuesList};`);
  }
}

// Deterministic pseudo-random helper so seed output is realistic and reproducible
function createRng(seed = 20261215) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function main(): Promise<void> {
  const now = Date.now();
  const hourMs = 60 * 60 * 1000;
  const dayMs = 24 * hourMs;
  const rng = createRng();
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;
  const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

  // Compute password hash ONCE and reuse for all generated users
  const passwordHash = await hashPassword('Password123!');

  const statements: string[] = [];

  // 0. Cleanly reset all tables in reverse dependency order for idempotency
  const tablesToReset = [
    'launch_tokens',
    'fcm_tokens',
    'notifications',
    'ticket_messages',
    'tickets',
    'backups',
    'expenses',
    'teacher_payouts',
    'teacher_payout_rules',
    'grants',
    'payments',
    'subscriptions',
    'coupons',
    'certificates',
    'attendance',
    'assignment_submissions',
    'assignments',
    'exam_attempts',
    'placement_rules',
    'exam_questions',
    'exams',
    'student_notes',
    'private_notes',
    'announcements',
    'attachments',
    'lectures',
    'groups',
    'courses',
    'categories',
    'password_resets',
    'events',
    'audit_logs',
    'site_settings',
    'users',
  ];

  for (const table of tablesToReset) {
    statements.push(`DELETE FROM ${table};`);
  }

  // ---------------------------------------------------------------------------
  // 1. USERS: 1 Admin, 5 Supervisors, 18 Teachers (15 active, 3 pending), 320 Students
  // ---------------------------------------------------------------------------
  interface SeedUser {
    id: string;
    email: string;
    name: string;
    phone: string;
    whatsapp: string;
    role: 'admin' | 'supervisor' | 'teacher' | 'student';
    status: 'active' | 'pending_approval';
    teacherProfile: Record<string, unknown> | null;
    supervisorPermissions: Record<string, boolean> | null;
    createdAt: number;
  }

  const usersData: SeedUser[] = [
    {
      id: 'usr_admin_1',
      email: 'admin@academysource.dev',
      name: 'أحمد المنصور',
      phone: '01000000001',
      whatsapp: '01000000001',
      role: 'admin',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: null,
      createdAt: now - 150 * dayMs,
    },
    {
      id: 'usr_sup_1',
      email: 'sup1@academysource.dev',
      name: 'سارة عبد الرحمن',
      phone: '01000000002',
      whatsapp: '01000000002',
      role: 'supervisor',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: {
        canApprovePayments: true,
        canManageUsers: true,
        canManageContent: true,
        canHandleSupport: true,
        canViewFinance: true,
      },
      createdAt: now - 140 * dayMs,
    },
    {
      id: 'usr_sup_2',
      email: 'sup2@academysource.dev',
      name: 'محمود الشريف',
      phone: '01000000003',
      whatsapp: '01000000003',
      role: 'supervisor',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: {
        canApprovePayments: true,
        canManageUsers: false,
        canManageContent: true,
        canHandleSupport: true,
        canViewFinance: false,
      },
      createdAt: now - 135 * dayMs,
    },
    {
      id: 'usr_sup_3',
      email: 'sup3@academysource.dev',
      name: 'هند طارق',
      phone: '01000000004',
      whatsapp: '01000000004',
      role: 'supervisor',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: {
        canApprovePayments: false,
        canManageUsers: true,
        canManageContent: false,
        canHandleSupport: true,
        canViewFinance: false,
      },
      createdAt: now - 125 * dayMs,
    },
    {
      id: 'usr_sup_4',
      email: 'sup4@academysource.dev',
      name: 'عمرو الدسوقي',
      phone: '01000000005',
      whatsapp: '01000000005',
      role: 'supervisor',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: {
        canApprovePayments: true,
        canManageUsers: true,
        canManageContent: false,
        canHandleSupport: true,
        canViewFinance: true,
      },
      createdAt: now - 110 * dayMs,
    },
    {
      id: 'usr_sup_5',
      email: 'sup5@academysource.dev',
      name: 'ياسمين الفقي',
      phone: '01000000006',
      whatsapp: '01000000006',
      role: 'supervisor',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: {
        canApprovePayments: true,
        canManageUsers: false,
        canManageContent: true,
        canHandleSupport: true,
        canViewFinance: false,
      },
      createdAt: now - 95 * dayMs,
    },
  ];

  const teacherSeeds: Array<{
    name: string;
    specialty: string;
    bioAr: string;
    bioEn: string;
    years: number;
    status: 'active' | 'pending_approval';
  }> = [
    {
      name: 'د. طارق النجار',
      specialty: 'اللغة العربية والبلاغة',
      bioAr: 'أستاذ اللغة العربية والأدب بخبرة ١٢ عاماً في التدريس الأكاديمي.',
      bioEn: 'Arabic Language & Literature instructor with 12 years of academic experience.',
      years: 12,
      status: 'active',
    },
    {
      name: 'م. كريم فؤاد',
      specialty: 'البرمجة وتطوير الويب',
      bioAr: 'مهندس برمجيات ومدرب تطوير تطبيقات الويب الحديثة.',
      bioEn: 'Software engineer and modern web development instructor.',
      years: 8,
      status: 'active',
    },
    {
      name: 'أ. سلمى الجوهري',
      specialty: 'تصميم الواجهات وتجربة المستخدم',
      bioAr: 'مصممة تجربة مستخدم وواجهات رقمية بخبرة في المنتجات الرقمية.',
      bioEn: 'UI/UX designer specializing in clean editorial digital products.',
      years: 7,
      status: 'active',
    },
    {
      name: 'د. وليد سليمان',
      specialty: 'إدارة الأعمال وريادة المشروعات',
      bioAr: 'مستشار إدارة الأعمال والتخطيط الاستراتيجي للمشروعات الناشئة.',
      bioEn: 'Business management and startup strategy consultant.',
      years: 10,
      status: 'active',
    },
    {
      name: 'م. أحمد السعيد',
      specialty: 'تحليل البيانات والذكاء الاصطناعي',
      bioAr: 'خبير علوم البيانات وبناء النماذج التحليلية للمؤسسات.',
      bioEn: 'Data science and analytics specialist.',
      years: 9,
      status: 'active',
    },
    {
      name: 'أ. ريم عبد الله',
      specialty: 'اللغة الإنجليزية للأعمال',
      bioAr: 'مدربة مهارات التواصل والعرض باللغة الإنجليزية للفرق المهنية.',
      bioEn: 'Business English communication and presentation coach.',
      years: 6,
      status: 'active',
    },
    {
      name: 'د. حسام الدين زكي',
      specialty: 'المحاسبة والإدارة المالية',
      bioAr: 'محاضر في التحليل المالي وإعداد الميزانيات للشركات الناشئة.',
      bioEn: 'Lecturer in financial analysis and corporate budgeting.',
      years: 14,
      status: 'active',
    },
    {
      name: 'م. نورهان مصطفى',
      specialty: 'تطوير تطبيقات الهواتف',
      bioAr: 'مهندسة تطبيقات Flutter بخبرة في بناء التطبيقات التعليمية.',
      bioEn: 'Mobile app engineer focused on cross-platform Flutter products.',
      years: 6,
      status: 'active',
    },
    {
      name: 'أ. شريف البنا',
      specialty: 'التسويق الرقمي والنمو',
      bioAr: 'استراتيجي تسويق وإعلانات ممولة بخبرة في نمو المنصات التعليمية.',
      bioEn: 'Performance marketing and growth strategist.',
      years: 8,
      status: 'active',
    },
    {
      name: 'د. مروة كامل',
      specialty: 'التربية وتصميم المناهج',
      bioAr: 'متخصصة في تصميم التجارب التعليمية التفاعلية وبناء الحقائب التدريبية.',
      bioEn: 'Instructional design and curriculum architecture specialist.',
      years: 11,
      status: 'active',
    },
    {
      name: 'م. عمر فاروق',
      specialty: 'أمن المعلومات والشبكات',
      bioAr: 'مهندس أمن سيبراني وحماية البنية السحابية للتطبيقات.',
      bioEn: 'Cybersecurity and cloud infrastructure engineer.',
      years: 9,
      status: 'active',
    },
    {
      name: 'أ. دينا الرفاعي',
      specialty: 'الكتابة الإبداعية والمحتوى',
      bioAr: 'محررة ومؤلفة محتوى تعليمي وإعلاني بخبرة واسعة في النشر الرقمي.',
      bioEn: 'Editorial copywriter and digital content strategist.',
      years: 7,
      status: 'active',
    },
    {
      name: 'د. خالد الغندور',
      specialty: 'الإحصاء والرياضيات التطبيقية',
      bioAr: 'أستاذ مساعد في الإحصاء التطبيقي وتحليل المؤشرات الكمية.',
      bioEn: 'Assistant professor of applied statistics and quantitative methods.',
      years: 13,
      status: 'active',
    },
    {
      name: 'م. تامر عبد المنعم',
      specialty: 'هندسة البرمجيات والاختبار',
      bioAr: 'قائد فرق جودة البرمجيات والاختبارات الآلية.',
      bioEn: 'QA engineering lead and test automation mentor.',
      years: 10,
      status: 'active',
    },
    {
      name: 'أ. لمياء حسن',
      specialty: 'الهوية البصرية والموشن جرافيك',
      bioAr: 'مصممة هويات بصرية وحركة رقمية للعلامات التجارية العربية.',
      bioEn: 'Visual identity and motion design instructor.',
      years: 6,
      status: 'active',
    },
    {
      name: 'أ. ندى حسام',
      specialty: 'اللغة الإنجليزية',
      bioAr: 'مدربة مهارات التحدث والاستماع باللغة الإنجليزية للأعمال.',
      bioEn: 'Business English speaking and listening coach.',
      years: 5,
      status: 'pending_approval',
    },
    {
      name: 'م. باسل الشرقاوي',
      specialty: 'الحوسبة السحابية DevOps',
      bioAr: 'مهندس بنية تحتية سحابية وأتمتة النشر المستمر.',
      bioEn: 'Cloud infrastructure and CI/CD automation engineer.',
      years: 4,
      status: 'pending_approval',
    },
    {
      name: 'أ. غادة التهامي',
      specialty: 'الخط العربي والزخرفة',
      bioAr: 'فنانة خط عربي ومدربة أساسيات النسخ والرقعة.',
      bioEn: 'Arabic calligraphy artist and traditional script instructor.',
      years: 7,
      status: 'pending_approval',
    },
  ];

  teacherSeeds.forEach((t, idx) => {
    const n = idx + 1;
    const padded = String(n).padStart(2, '0');
    usersData.push({
      id: `usr_teacher_${n}`,
      email: `teacher${n}@academysource.dev`,
      name: t.name,
      phone: `010111100${padded}`,
      whatsapp: `010111100${padded}`,
      role: 'teacher',
      status: t.status,
      teacherProfile: {
        bioAr: t.bioAr,
        bioEn: t.bioEn,
        specialty: t.specialty,
        yearsOfExperience: t.years,
      },
      supervisorPermissions: null,
      createdAt: now - (130 - idx * 4) * dayMs,
    });
  });

  // 320 Students with realistic varied Arabic first & last names and Egyptian mobile numbers
  const primaryStudents = [
    'يوسف إبراهيم',
    'مريم عادل',
    'عمر خالد',
    'نور الهدى مصطفى',
    'زياد وائل',
    'حبيبة سمير',
    'أنس محمود',
    'فرحة حسن',
    'مصطفى علاء',
    'شهد رامي',
    'باسم أشرف',
    'آية محمد',
    'سيف الدين عماد',
    'رنا هشام',
    'حمزة تامر',
  ];

  const firstNames = [
    'أحمد', 'محمد', 'يوسف', 'عمر', 'علي', 'كريم', 'مصطفى', 'طارق', 'خالد', 'إبراهيم',
    'حسام', 'زياد', 'أنس', 'حمزة', 'مازن', 'ياسين', 'بلال', 'رامي', 'شريف', 'وليد',
    'مريم', 'سارة', 'نور', 'فرح', 'حبيبة', 'آية', 'شهد', 'رنا', 'سلمى', 'دينا',
    'هنا', 'ملك', 'ليلى', 'يارا', 'جنى', 'ندى', 'ياسمين', 'ريهام', 'أميرة', 'هدير',
  ];

  const lastNames = [
    'المنصور', 'الشريف', 'النجار', 'سليمان', 'عبد الرحمن', 'إبراهيم', 'فؤاد', 'عادل',
    'مصطفى', 'حسن', 'السعيد', 'كامل', 'زكي', 'البنا', 'الغندور', 'الرفاعي',
    'عبد الله', 'فاروق', 'الشرقاوي', 'التهامي', 'الدسوقي', 'الفقي', 'عبد المنعم', 'رشاد',
    'ناجي', 'عطية', 'صلاح', 'جمال', 'نبيل', 'توفيق', 'ماهر', 'حجازي',
  ];

  const egPrefixes = ['010', '011', '012', '015'];

  for (let n = 1; n <= 320; n++) {
    const name =
      n <= primaryStudents.length
        ? primaryStudents[n - 1]!
        : `${firstNames[(n * 7) % firstNames.length]} ${lastNames[(n * 11 + Math.floor(n / 7)) % lastNames.length]}`;
    const prefix = egPrefixes[n % egPrefixes.length]!;
    const suffix = String(22000000 + n * 731).slice(-8);
    const phone =
      n <= 15
        ? `010222200${String(n).padStart(2, '0')}`
        : `${prefix}${suffix}`;
    usersData.push({
      id: `usr_student_${n}`,
      email: `student${n}@academysource.dev`,
      name,
      phone,
      whatsapp: phone,
      role: 'student',
      status: 'active',
      teacherProfile: null,
      supervisorPermissions: null,
      createdAt: now - randInt(3, 130) * dayMs,
    });
  }

  pushBatchedInserts(
    statements,
    'users',
    [
      'id',
      'email',
      'password_hash',
      'name',
      'phone',
      'whatsapp',
      'role',
      'status',
      'teacher_profile',
      'bound_device_id',
      'supervisor_permissions',
      'created_at',
    ],
    usersData.map((u) => [
      sqlStr(u.id),
      sqlStr(u.email),
      sqlStr(passwordHash),
      sqlStr(u.name),
      sqlStr(u.phone),
      sqlStr(u.whatsapp),
      sqlStr(u.role),
      sqlStr(u.status),
      sqlJson(u.teacherProfile),
      'NULL',
      sqlJson(u.supervisorPermissions),
      sqlNum(u.createdAt),
    ])
  );

  // ---------------------------------------------------------------------------
  // 2. CATEGORIES (6)
  // ---------------------------------------------------------------------------
  const categoriesData = [
    { id: 'cat_tech', nameAr: 'التقنية والبرمجة', nameEn: 'Technology & Programming', imageKey: '/demo-images/cat-1.jpg', sortOrder: 1 },
    { id: 'cat_lang', nameAr: 'اللغات والمهارات', nameEn: 'Languages & Skills', imageKey: '/demo-images/cat-2.jpg', sortOrder: 2 },
    { id: 'cat_design', nameAr: 'التصميم وتجربة المستخدم', nameEn: 'Design & UX', imageKey: '/demo-images/cat-3.jpg', sortOrder: 3 },
    { id: 'cat_business', nameAr: 'إدارة الأعمال والقيادة', nameEn: 'Business & Leadership', imageKey: '/demo-images/cat-4.jpg', sortOrder: 4 },
    { id: 'cat_data', nameAr: 'البيانات والذكاء الاصطناعي', nameEn: 'Data & AI', imageKey: '/demo-images/cat-1.jpg', sortOrder: 5 },
    { id: 'cat_marketing', nameAr: 'التسويق والمحتوى الرقمي', nameEn: 'Marketing & Content', imageKey: '/demo-images/cat-2.jpg', sortOrder: 6 },
  ];

  pushBatchedInserts(
    statements,
    'categories',
    ['id', 'parent_id', 'name_ar', 'name_en', 'image_key', 'sort_order', 'attributes'],
    categoriesData.map((c) => [
      sqlStr(c.id),
      'NULL',
      sqlStr(c.nameAr),
      sqlStr(c.nameEn),
      sqlStr(c.imageKey),
      sqlNum(c.sortOrder),
      sqlStr('{"featured":true}'),
    ])
  );

  // ---------------------------------------------------------------------------
  // 3. COURSES (14)
  // ---------------------------------------------------------------------------
  const coursesData = [
    {
      id: 'crs_web_ts',
      categoryId: 'cat_tech',
      titleAr: 'تطوير تطبيقات الويب الحديثة',
      titleEn: 'Modern Web Development',
      descriptionAr: 'مسار عملي متكامل لبناء تطبيقات الويب باستخدام TypeScript و React.',
      descriptionEn: 'Hands-on track for building modern web apps with TypeScript and React.',
      imageKey: '/demo-images/course-1.jpg',
      placementTestRequired: true,
      sortOrder: 1,
    },
    {
      id: 'crs_intro_cs',
      categoryId: 'cat_tech',
      titleAr: 'مقدمة في علوم الحاسب',
      titleEn: 'Introduction to Computer Science',
      descriptionAr: 'مدخل مجاني لفهم الخوارزميات وهياكل البيانات للمبتدئين.',
      descriptionEn: 'Free introduction to algorithms and data structures for beginners.',
      imageKey: '/demo-images/course-2.jpg',
      placementTestRequired: false,
      sortOrder: 2,
    },
    {
      id: 'crs_mobile_flutter',
      categoryId: 'cat_tech',
      titleAr: 'تطوير تطبيقات الهواتف بـ Flutter',
      titleEn: 'Mobile App Development with Flutter',
      descriptionAr: 'بناء تطبيقات متكاملة لنظامي أندرويد و iOS من قاعدة برمجية واحدة.',
      descriptionEn: 'Build cross-platform iOS and Android apps from a single codebase.',
      imageKey: '/demo-images/course-3.jpg',
      placementTestRequired: false,
      sortOrder: 3,
    },
    {
      id: 'crs_cloud_sec',
      categoryId: 'cat_tech',
      titleAr: 'أمن التطبيقات والحوسبة السحابية',
      titleEn: 'Application Security & Cloud',
      descriptionAr: 'أساسيات حماية الخوادم وإدارة الصلاحيات والبيانات في البيئات السحابية.',
      descriptionEn: 'Practical security fundamentals for modern cloud applications.',
      imageKey: '/demo-images/course-4.jpg',
      placementTestRequired: false,
      sortOrder: 4,
    },
    {
      id: 'crs_arabic_eloquence',
      categoryId: 'cat_lang',
      titleAr: 'البلاغة والنحو التطبيقي',
      titleEn: 'Applied Arabic Grammar & Rhetoric',
      descriptionAr: 'إتقان قواعد النحو والأساليب البلاغية بأسلوب مبسط وتطبيقات حية.',
      descriptionEn: 'Master Arabic grammar and rhetoric through clear examples and live practice.',
      imageKey: '/demo-images/course-3.jpg',
      placementTestRequired: true,
      sortOrder: 5,
    },
    {
      id: 'crs_english_biz',
      categoryId: 'cat_lang',
      titleAr: 'اللغة الإنجليزية للأعمال والتواصل',
      titleEn: 'Business English & Communication',
      descriptionAr: 'تطوير مهارات التحدث والاجتماعات وكتابة المراسلات المهنية.',
      descriptionEn: 'Improve speaking, meetings, and professional business writing.',
      imageKey: '/demo-images/course-5.jpg',
      placementTestRequired: false,
      sortOrder: 6,
    },
    {
      id: 'crs_ui_ux',
      categoryId: 'cat_design',
      titleAr: 'تصميم واجهات وتجربة المستخدم',
      titleEn: 'UI/UX Product Design',
      descriptionAr: 'منهج عملي لتصميم أنظمة الواجهات الهادئة وبناء نماذج تفاعلية احترافية.',
      descriptionEn: 'Practical curriculum for editorial UI systems and interactive prototyping.',
      imageKey: '/demo-images/course-4.jpg',
      placementTestRequired: false,
      sortOrder: 7,
    },
    {
      id: 'crs_brand_systems',
      categoryId: 'cat_design',
      titleAr: 'الهوية البصرية ونظم التصميم',
      titleEn: 'Visual Identity & Design Systems',
      descriptionAr: 'بناء الهويات البصرية المتكاملة وتوثيق مكونات التصميم للفرق.',
      descriptionEn: 'Crafting cohesive visual identities and scalable component libraries.',
      imageKey: '/demo-images/course-5.jpg',
      placementTestRequired: false,
      sortOrder: 8,
    },
    {
      id: 'crs_pm_strategy',
      categoryId: 'cat_business',
      titleAr: 'إدارة المنتجات والتخطيط الاستراتيجي',
      titleEn: 'Product Management & Strategy',
      descriptionAr: 'تخطيط خارطة الطريق، تحليل السوق، وقيادة فرق العمل نحو أهداف واضحة.',
      descriptionEn: 'Roadmapping, market analysis, and leading cross-functional teams.',
      imageKey: '/demo-images/course-6.jpg',
      placementTestRequired: false,
      sortOrder: 9,
    },
    {
      id: 'crs_finance_mgt',
      categoryId: 'cat_business',
      titleAr: 'الإدارة المالية للمشروعات الناشئة',
      titleEn: 'Startup Financial Management',
      descriptionAr: 'إعداد الموازنات، قراءة القوائم المالية، وإدارة التدفقات النقدية.',
      descriptionEn: 'Budgeting, financial statements, and cashflow management.',
      imageKey: '/demo-images/course-1.jpg',
      placementTestRequired: false,
      sortOrder: 10,
    },
    {
      id: 'crs_data_analytics',
      categoryId: 'cat_data',
      titleAr: 'تحليل البيانات ولوحات المؤشرات',
      titleEn: 'Data Analytics & Dashboards',
      descriptionAr: 'تنظيف البيانات وتحويلها إلى تقارير واضحة تدعم اتخاذ القرار.',
      descriptionEn: 'Clean, analyze, and turn raw data into actionable executive reports.',
      imageKey: '/demo-images/course-2.jpg',
      placementTestRequired: false,
      sortOrder: 11,
    },
    {
      id: 'crs_applied_stats',
      categoryId: 'cat_data',
      titleAr: 'الإحصاء التطبيقي والنماذج الكمية',
      titleEn: 'Applied Statistics & Modeling',
      descriptionAr: 'فهم الاحتمالات والاختبارات الإحصائية وتطبيقاتها في الأعمال.',
      descriptionEn: 'Probability, hypothesis testing, and business modeling.',
      imageKey: '/demo-images/course-6.jpg',
      placementTestRequired: false,
      sortOrder: 12,
    },
    {
      id: 'crs_growth_mkt',
      categoryId: 'cat_marketing',
      titleAr: 'التسويق الرقمي وإدارة الحملات',
      titleEn: 'Digital Marketing & Campaigns',
      descriptionAr: 'تخطيط الحملات الإعلانية وتحليل العائد على الاستثمار الإعلاني.',
      descriptionEn: 'Plan paid acquisition campaigns and optimize ROAS.',
      imageKey: '/demo-images/course-4.jpg',
      placementTestRequired: false,
      sortOrder: 13,
    },
    {
      id: 'crs_copywriting',
      categoryId: 'cat_marketing',
      titleAr: 'صناعة المحتوى والكتابة الإعلانية',
      titleEn: 'Content Creation & Copywriting',
      descriptionAr: 'صياغة الرسائل التسويقية والمقالات بأسلوب عربي رصين ومؤثر.',
      descriptionEn: 'Craft persuasive Arabic copy and editorial storytelling.',
      imageKey: '/demo-images/course-3.jpg',
      placementTestRequired: false,
      sortOrder: 14,
    },
  ];

  pushBatchedInserts(
    statements,
    'courses',
    [
      'id',
      'category_id',
      'title_ar',
      'title_en',
      'description_ar',
      'description_en',
      'image_key',
      'placement_test_required',
      'sort_order',
      'attributes',
    ],
    coursesData.map((crs) => [
      sqlStr(crs.id),
      sqlStr(crs.categoryId),
      sqlStr(crs.titleAr),
      sqlStr(crs.titleEn),
      sqlStr(crs.descriptionAr),
      sqlStr(crs.descriptionEn),
      sqlStr(crs.imageKey),
      sqlBool(crs.placementTestRequired),
      sqlNum(crs.sortOrder),
      'NULL',
    ])
  );

  // ---------------------------------------------------------------------------
  // 4. GROUPS (24: mix of monthly, one_time, free; prices 250-1200 EGP)
  // ---------------------------------------------------------------------------
  interface SeedGroup {
    id: string;
    courseId: string;
    teacherId: string;
    title: string;
    imageKey: string;
    capacity: number;
    billingModel: 'monthly' | 'one_time' | 'free';
    price: number;
    chatLink: string | null;
    chatLinkType: 'whatsapp' | 'telegram' | null;
    isApproved: boolean;
  }

  const groupsData: SeedGroup[] = [
    { id: 'grp_web_cohort1', courseId: 'crs_web_ts', teacherId: 'usr_teacher_2', title: 'دفعة تطوير الويب — المسائية', imageKey: '/demo-images/group-1.jpg', capacity: 60, billingModel: 'monthly', price: 450, chatLink: 'https://chat.whatsapp.com/example-web-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_web_cohort2', courseId: 'crs_web_ts', teacherId: 'usr_teacher_2', title: 'دفعة تطوير الويب — المتقدمة', imageKey: '/demo-images/group-2.jpg', capacity: 45, billingModel: 'monthly', price: 550, chatLink: 'https://t.me/example_web_adv', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_cs_open', courseId: 'crs_intro_cs', teacherId: 'usr_teacher_2', title: 'المجموعة المفتوحة لأساسيات البرمجة', imageKey: '/demo-images/group-3.jpg', capacity: 250, billingModel: 'free', price: 0, chatLink: 'https://chat.whatsapp.com/example-cs-free', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_arabic_lvl1', courseId: 'crs_arabic_eloquence', teacherId: 'usr_teacher_1', title: 'المستوى التأسيسي في النحو', imageKey: '/demo-images/group-4.jpg', capacity: 50, billingModel: 'one_time', price: 800, chatLink: 'https://t.me/example_arabic_1', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_arabic_lvl2', courseId: 'crs_arabic_eloquence', teacherId: 'usr_teacher_1', title: 'المستوى المتقدم في البلاغة', imageKey: '/demo-images/group-5.jpg', capacity: 40, billingModel: 'monthly', price: 350, chatLink: null, chatLinkType: null, isApproved: true },
    { id: 'grp_ux_studio', courseId: 'crs_ui_ux', teacherId: 'usr_teacher_3', title: 'استوديو تصميم تجربة المستخدم', imageKey: '/demo-images/group-6.jpg', capacity: 45, billingModel: 'one_time', price: 950, chatLink: 'https://chat.whatsapp.com/example-ux-studio', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_pm_exec', courseId: 'crs_pm_strategy', teacherId: 'usr_teacher_4', title: 'مسار قيادة المنتجات الرقمية', imageKey: '/demo-images/group-1.jpg', capacity: 40, billingModel: 'monthly', price: 500, chatLink: null, chatLinkType: null, isApproved: true },
    { id: 'grp_brand_pending', courseId: 'crs_brand_systems', teacherId: 'usr_teacher_3', title: 'ورشة نظم التصميم — دفعة الشتاء', imageKey: '/demo-images/group-2.jpg', capacity: 35, billingModel: 'one_time', price: 750, chatLink: null, chatLinkType: null, isApproved: false },
    { id: 'grp_flutter_1', courseId: 'crs_mobile_flutter', teacherId: 'usr_teacher_8', title: 'مسار تطبيقات Flutter — الدفعة الأولى', imageKey: '/demo-images/group-3.jpg', capacity: 50, billingModel: 'monthly', price: 500, chatLink: 'https://chat.whatsapp.com/example-flutter-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_flutter_2', courseId: 'crs_mobile_flutter', teacherId: 'usr_teacher_8', title: 'بناء تطبيقات التجارة الإلكترونية بـ Flutter', imageKey: '/demo-images/group-4.jpg', capacity: 35, billingModel: 'one_time', price: 1100, chatLink: 'https://t.me/example_flutter_2', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_sec_1', courseId: 'crs_cloud_sec', teacherId: 'usr_teacher_11', title: 'أساسيات أمن التطبيقات السحابية', imageKey: '/demo-images/group-5.jpg', capacity: 40, billingModel: 'monthly', price: 480, chatLink: 'https://t.me/example_sec_1', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_eng_biz_1', courseId: 'crs_english_biz', teacherId: 'usr_teacher_6', title: 'محادثات الأعمال — المستوى المتوسط', imageKey: '/demo-images/group-6.jpg', capacity: 45, billingModel: 'monthly', price: 320, chatLink: 'https://chat.whatsapp.com/example-eng-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_eng_biz_2', courseId: 'crs_english_biz', teacherId: 'usr_teacher_6', title: 'مهارات العرض والتفاوض بالإنجليزية', imageKey: '/demo-images/group-1.jpg', capacity: 30, billingModel: 'one_time', price: 650, chatLink: null, chatLinkType: null, isApproved: true },
    { id: 'grp_ux_2', courseId: 'crs_ui_ux', teacherId: 'usr_teacher_3', title: 'معسكر النماذج التفاعلية السريع', imageKey: '/demo-images/group-2.jpg', capacity: 40, billingModel: 'monthly', price: 420, chatLink: 'https://chat.whatsapp.com/example-ux-2', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_brand_1', courseId: 'crs_brand_systems', teacherId: 'usr_teacher_15', title: 'تأسيس الهوية البصرية والمطبوعات', imageKey: '/demo-images/group-3.jpg', capacity: 40, billingModel: 'one_time', price: 880, chatLink: 'https://t.me/example_brand_1', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_fin_1', courseId: 'crs_finance_mgt', teacherId: 'usr_teacher_7', title: 'الإدارة المالية لرواد الأعمال', imageKey: '/demo-images/group-4.jpg', capacity: 45, billingModel: 'one_time', price: 900, chatLink: 'https://chat.whatsapp.com/example-fin-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_fin_open', courseId: 'crs_finance_mgt', teacherId: 'usr_teacher_7', title: 'مقدمة مجانية في قراءة الميزانيات', imageKey: '/demo-images/group-5.jpg', capacity: 180, billingModel: 'free', price: 0, chatLink: 'https://t.me/example_fin_free', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_data_1', courseId: 'crs_data_analytics', teacherId: 'usr_teacher_5', title: 'تحليل البيانات باستخدام SQL و Python', imageKey: '/demo-images/group-6.jpg', capacity: 55, billingModel: 'monthly', price: 520, chatLink: 'https://chat.whatsapp.com/example-data-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_data_2', courseId: 'crs_data_analytics', teacherId: 'usr_teacher_5', title: 'بناء لوحات المؤشرات التنفيذية', imageKey: '/demo-images/group-1.jpg', capacity: 35, billingModel: 'one_time', price: 1200, chatLink: null, chatLinkType: null, isApproved: true },
    { id: 'grp_stats_1', courseId: 'crs_applied_stats', teacherId: 'usr_teacher_13', title: 'الإحصاء التطبيقي واتخاذ القرار', imageKey: '/demo-images/group-2.jpg', capacity: 40, billingModel: 'monthly', price: 300, chatLink: 'https://t.me/example_stats_1', chatLinkType: 'telegram', isApproved: true },
    { id: 'grp_mkt_1', courseId: 'crs_growth_mkt', teacherId: 'usr_teacher_9', title: 'إدارة الحملات الإعلانية الممولة', imageKey: '/demo-images/group-3.jpg', capacity: 50, billingModel: 'monthly', price: 400, chatLink: 'https://chat.whatsapp.com/example-mkt-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_mkt_open', courseId: 'crs_growth_mkt', teacherId: 'usr_teacher_9', title: 'مدخل التسويق الرقمي — المجموعة المفتوحة', imageKey: '/demo-images/group-4.jpg', capacity: 200, billingModel: 'free', price: 0, chatLink: null, chatLinkType: null, isApproved: true },
    { id: 'grp_copy_1', courseId: 'crs_copywriting', teacherId: 'usr_teacher_12', title: 'ورشة الكتابة الإعلانية والتحرير', imageKey: '/demo-images/group-5.jpg', capacity: 40, billingModel: 'monthly', price: 250, chatLink: 'https://chat.whatsapp.com/example-copy-1', chatLinkType: 'whatsapp', isApproved: true },
    { id: 'grp_qa_pending', courseId: 'crs_cloud_sec', teacherId: 'usr_teacher_14', title: 'اختبار جودة البرمجيات — دفعة يناير', imageKey: '/demo-images/group-6.jpg', capacity: 30, billingModel: 'one_time', price: 700, chatLink: null, chatLinkType: null, isApproved: false },
  ];

  pushBatchedInserts(
    statements,
    'groups',
    [
      'id',
      'course_id',
      'teacher_id',
      'title',
      'image_key',
      'capacity',
      'billing_model',
      'price',
      'chat_link',
      'chat_link_type',
      'is_approved',
      'attributes',
      'created_at',
    ],
    groupsData.map((g, idx) => [
      sqlStr(g.id),
      sqlStr(g.courseId),
      sqlStr(g.teacherId),
      sqlStr(g.title),
      sqlStr(g.imageKey),
      sqlNum(g.capacity),
      sqlStr(g.billingModel),
      sqlNum(g.price),
      sqlStr(g.chatLink),
      sqlStr(g.chatLinkType),
      sqlBool(g.isApproved),
      'NULL',
      sqlNum(now - (120 - idx * 3) * dayMs),
    ])
  );

  // ---------------------------------------------------------------------------
  // 5. LECTURES (96 lectures across 24 groups) & ATTACHMENTS (40 PDFs)
  // ---------------------------------------------------------------------------
  interface SeedLecture {
    id: string;
    groupId: string;
    title: string;
    desc: string;
    thumb: string;
    free: boolean;
    sched: number;
    order: number;
  }

  const lecturesData: SeedLecture[] = [
    { id: 'lec_web_1', groupId: 'grp_web_cohort1', title: 'أساسيات TypeScript والأنواع الصارمة', desc: 'مقدمة مجانية في الأنواع والواجهات البرمجية.', thumb: '/demo-images/lec-1.jpg', free: true, sched: now - 25 * dayMs, order: 1 },
    { id: 'lec_web_2', groupId: 'grp_web_cohort1', title: 'بناء المكونات وإدارة الحالة في React', desc: 'تنظيم المكونات القابلة لإعادة الاستخدام.', thumb: '/demo-images/lec-2.jpg', free: false, sched: now - 18 * dayMs, order: 2 },
    { id: 'lec_web_3', groupId: 'grp_web_cohort1', title: 'التوجيه وجلب البيانات عبر REST APIs', desc: 'أنماط التعامل مع الخادم ومعالجة الأخطاء.', thumb: '/demo-images/lec-3.jpg', free: false, sched: now - 10 * dayMs, order: 3 },
    { id: 'lec_web_4', groupId: 'grp_web_cohort1', title: 'تحسين الأداء والنشر السحابي', desc: 'بناء النسخة الإنتاجية ورفعها على Cloudflare.', thumb: '/demo-images/lec-4.jpg', free: false, sched: now + 3 * dayMs, order: 4 },

    { id: 'lec_web2_1', groupId: 'grp_web_cohort2', title: 'معمارية الواجهات القابلة للتوسع', desc: 'فصل الوحدات البرمجية وتنظيم الاعتماديات.', thumb: '/demo-images/lec-5.jpg', free: true, sched: now - 20 * dayMs, order: 1 },
    { id: 'lec_web2_2', groupId: 'grp_web_cohort2', title: 'الاختبارات الآلية وتحليل الحزم', desc: 'كتابة اختبارات فعالة وتقليل حجم البناء.', thumb: '/demo-images/lec-6.jpg', free: false, sched: now - 12 * dayMs, order: 2 },
    { id: 'lec_web2_3', groupId: 'grp_web_cohort2', title: 'أمن التطبيقات وإدارة الجلسات', desc: 'أفضل ممارسات التوثيق وحماية البيانات.', thumb: '/demo-images/lec-7.jpg', free: false, sched: now - 4 * dayMs, order: 3 },
    { id: 'lec_web2_4', groupId: 'grp_web_cohort2', title: 'تحسين تجربة التحميل والتخزين المؤقت', desc: 'استراتيجيات الكاش وتقليل زمن الاستجابة.', thumb: '/demo-images/lec-8.jpg', free: false, sched: now + 5 * dayMs, order: 4 },

    { id: 'lec_cs_1', groupId: 'grp_cs_open', title: 'كيف يعمل الحاسب والذاكرة؟', desc: 'شرح مبسط لتمثيل البيانات والذاكرة.', thumb: '/demo-images/lec-8.jpg', free: true, sched: now - 28 * dayMs, order: 1 },
    { id: 'lec_cs_2', groupId: 'grp_cs_open', title: 'مقدمة في الخوارزميات والتعقيد الزمني', desc: 'فهم Big-O بأمثلة عملية واضحة.', thumb: '/demo-images/lec-1.jpg', free: true, sched: now - 18 * dayMs, order: 2 },
    { id: 'lec_cs_3', groupId: 'grp_cs_open', title: 'هياكل البيانات الأساسية: القوائم والمكدسات', desc: 'متى نختار كل بنية بيانات في مشاريعنا.', thumb: '/demo-images/lec-2.jpg', free: true, sched: now - 8 * dayMs, order: 3 },
    { id: 'lec_cs_4', groupId: 'grp_cs_open', title: 'مقدمة في الأشجار والبحث الثنائي', desc: 'تطبيقات عملية على البحث السريع في البيانات.', thumb: '/demo-images/lec-3.jpg', free: true, sched: now - 2 * dayMs, order: 4 },

    { id: 'lec_arab1_1', groupId: 'grp_arabic_lvl1', title: 'مدخل إلى الإعراب والبناء', desc: 'فهم الفارق الأساسي بين المعرب والمبني.', thumb: '/demo-images/lec-3.jpg', free: true, sched: now - 22 * dayMs, order: 1 },
    { id: 'lec_arab1_2', groupId: 'grp_arabic_lvl1', title: 'الجملة الاسمية ونواسخها', desc: 'تطبيقات عملية على كان وأخواتها وإن وأخواتها.', thumb: '/demo-images/lec-4.jpg', free: false, sched: now - 14 * dayMs, order: 2 },
    { id: 'lec_arab1_3', groupId: 'grp_arabic_lvl1', title: 'الجملة الفعلية وأحكام الفاعل', desc: 'تطبيقات إعرابية متدرجة من النصوص الفصيحة.', thumb: '/demo-images/lec-5.jpg', free: false, sched: now - 6 * dayMs, order: 3 },
    { id: 'lec_arab1_4', groupId: 'grp_arabic_lvl1', title: 'المفاعيل الخمسة وتطبيقاتها', desc: 'نماذج إعرابية مختارة وتصويب الأخطاء الشائعة.', thumb: '/demo-images/lec-6.jpg', free: false, sched: now + 2 * dayMs, order: 4 },

    { id: 'lec_arab2_1', groupId: 'grp_arabic_lvl2', title: 'علم المعاني والأساليب الخبرية', desc: 'دلالات التقديم والتأخير في السياق البلاغي.', thumb: '/demo-images/lec-6.jpg', free: true, sched: now - 19 * dayMs, order: 1 },
    { id: 'lec_arab2_2', groupId: 'grp_arabic_lvl2', title: 'التشبيه والاستعارة في النثر والشعر', desc: 'تحليل جمالي لنماذج مختارة من الأدب العربي.', thumb: '/demo-images/lec-7.jpg', free: false, sched: now - 11 * dayMs, order: 2 },
    { id: 'lec_arab2_3', groupId: 'grp_arabic_lvl2', title: 'الكناية والمحسنات البديعية', desc: 'تذوق البلاغة وتطبيقها في الكتابة الإبداعية.', thumb: '/demo-images/lec-8.jpg', free: false, sched: now - 3 * dayMs, order: 3 },
    { id: 'lec_arab2_4', groupId: 'grp_arabic_lvl2', title: 'تطبيقات نقدية على القصيدة العربية', desc: 'دراسة نص متكامل وتفكيك صوره البيانية.', thumb: '/demo-images/lec-1.jpg', free: false, sched: now + 6 * dayMs, order: 4 },

    { id: 'lec_ux_1', groupId: 'grp_ux_studio', title: 'أسس التصميم التحريري والهدوء البصري', desc: 'استخدام المساحات البيضاء والتسلسل الهرمي للنصوص.', thumb: '/demo-images/lec-1.jpg', free: true, sched: now - 21 * dayMs, order: 1 },
    { id: 'lec_ux_2', groupId: 'grp_ux_studio', title: 'أبحاث المستخدمين ورسم رحلة العميل', desc: 'تحويل الملاحظات الميدانية إلى قرارات تصميمية.', thumb: '/demo-images/lec-2.jpg', free: false, sched: now - 13 * dayMs, order: 2 },
    { id: 'lec_ux_3', groupId: 'grp_ux_studio', title: 'بناء النماذج الأولية التفاعلية', desc: 'اختبار قابلية الاستخدام قبل بدء البرمجة.', thumb: '/demo-images/lec-3.jpg', free: false, sched: now - 5 * dayMs, order: 3 },
    { id: 'lec_ux_4', groupId: 'grp_ux_studio', title: 'تسليم ملفات التصميم لفريق التطوير', desc: 'توثيق المكونات والحالات والتجاوب مع الشاشات.', thumb: '/demo-images/lec-4.jpg', free: false, sched: now + 4 * dayMs, order: 4 },

    { id: 'lec_pm_1', groupId: 'grp_pm_exec', title: 'صياغة رؤية المنتج ومؤشرات النجاح', desc: 'تحديد المشكلة الحقيقية وقياس الأثر.', thumb: '/demo-images/lec-4.jpg', free: true, sched: now - 17 * dayMs, order: 1 },
    { id: 'lec_pm_2', groupId: 'grp_pm_exec', title: 'ترتيب الأولويات وبناء خارطة الطريق', desc: 'منهجيات التقييم والموازنة بين الأثر والجهد.', thumb: '/demo-images/lec-5.jpg', free: false, sched: now - 9 * dayMs, order: 2 },
    { id: 'lec_pm_3', groupId: 'grp_pm_exec', title: 'إطلاق المنتج وجمع تغذية السوق', desc: 'إدارة الإطلاق الأولي وتحسين التجربة.', thumb: '/demo-images/lec-6.jpg', free: false, sched: now - 2 * dayMs, order: 3 },
    { id: 'lec_pm_4', groupId: 'grp_pm_exec', title: 'التسعير وتجارب النمو للمنتجات الرقمية', desc: 'اختبار الباقات ومؤشرات الاحتفاظ بالعملاء.', thumb: '/demo-images/lec-7.jpg', free: false, sched: now + 7 * dayMs, order: 4 },
  ];

  // Generate 4 lectures for each of the remaining 17 groups (7*4=28 + 17*4=68 => 96 lectures total)
  const lectureTopicTemplates = [
    { prefix: 'المحاضرة الأولى: المدخل التأسيسي وخارطة المنهج', desc: 'شرح المفاهيم الأساسية والأهداف العملية للمسار.' },
    { prefix: 'المحاضرة الثانية: التطبيق العملي وبناء النماذج', desc: 'خطوات تنفيذية متدرجة مع أمثلة من واقع العمل.' },
    { prefix: 'المحاضرة الثالثة: دراسة حالة وحل المشكلات الشائعة', desc: 'تحليل سيناريوهات متقدمة وأفضل الممارسات.' },
    { prefix: 'المحاضرة الرابعة: المشروع الختامي والمراجعة الشاملة', desc: 'مراجعة شاملة وتوجيهات للتقييم النهائي.' },
  ];

  for (let gIdx = 7; gIdx < groupsData.length; gIdx++) {
    const grp = groupsData[gIdx]!;
    for (let l = 1; l <= 4; l++) {
      const tmpl = lectureTopicTemplates[l - 1]!;
      const isFree = grp.billingModel === 'free' || l === 1;
      const schedOffset = l === 4 ? randInt(2, 10) : -randInt(3 + (4 - l) * 6, 8 + (4 - l) * 8);
      lecturesData.push({
        id: `lec_${grp.id}_${l}`,
        groupId: grp.id,
        title: `${tmpl.prefix} — ${grp.title.split('—')[0]!.trim()}`,
        desc: tmpl.desc,
        thumb: `/demo-images/lec-${((gIdx + l) % 8) + 1}.jpg`,
        free: isFree,
        sched: now + schedOffset * dayMs,
        order: l,
      });
    }
  }

  pushBatchedInserts(
    statements,
    'lectures',
    [
      'id',
      'group_id',
      'title',
      'description',
      'thumbnail_key',
      'video_key',
      'is_free',
      'scheduled_at',
      'sort_order',
      'created_at',
    ],
    lecturesData.map((l) => [
      sqlStr(l.id),
      sqlStr(l.groupId),
      sqlStr(l.title),
      sqlStr(l.desc),
      sqlStr(l.thumb),
      sqlStr(`videos/${l.id}.mp4`),
      sqlBool(l.free),
      sqlNum(l.sched),
      sqlNum(l.order),
      sqlNum(now - 35 * dayMs),
    ])
  );

  // 40 PDF Attachments
  const attachmentsRows: string[][] = [];
  const attachmentTitles = [
    'ملخص المحاضرة الشامل — PDF',
    'دليل التطبيقات العملية والتمارين',
    'ورقة المراجعة السريعة (Cheat Sheet)',
    'نموذج عمل قابل للتحميل والتعديل',
    'أمثلة محلولة ودراسات حالة',
  ];
  for (let i = 1; i <= 40; i++) {
    const lec = lecturesData[(i * 2) % lecturesData.length]!;
    attachmentsRows.push([
      sqlStr(`att_${i}`),
      sqlStr(lec.id),
      sqlStr(`${attachmentTitles[i % attachmentTitles.length]} (${i})`),
      sqlStr(`attachments/resource-${i}.pdf`),
      sqlBool(lec.free || i % 3 === 0),
      sqlNum(now - randInt(2, 30) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'attachments',
    ['id', 'lecture_id', 'title', 'file_key', 'is_free', 'created_at'],
    attachmentsRows
  );

  // 25 Announcements across groups
  const announcementBodies = [
    'مرحباً بكم في المجموعة! تم رفع ملخص المحاضرة الأولى، وننتظر تطبيقاتكم قبل نهاية الأسبوع.',
    'تنبيه: موعد جلسة المتابعة الأسبوعية ومراجعة الأسئلة يوم الخميس الساعة ٨ مساءً بتوقيت القاهرة.',
    'تمت إضافة دراسة حالة جديدة وملف تدريبات في قسم المرفقات للمحاضرة الأخيرة.',
    'يرجى مراجعة الملاحظات المنشورة قبل الدخول إلى اختبار منتصف المسار.',
    'مجهود رائع من جميع المشاركين في تطبيقات الأسبوع الماضي، استمروا بنفس الحماس.',
  ];
  const approvedGroups = groupsData.filter((g) => g.isApproved);
  const announcementsRows: string[][] = [];
  for (let i = 1; i <= 25; i++) {
    const grp = approvedGroups[(i - 1) % approvedGroups.length]!;
    announcementsRows.push([
      sqlStr(`ann_${i}`),
      sqlStr(grp.id),
      sqlStr(grp.teacherId),
      sqlStr(announcementBodies[(i - 1) % announcementBodies.length]!),
      sqlNum(now - randInt(1, 28) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'announcements',
    ['id', 'group_id', 'author_id', 'body', 'created_at'],
    announcementsRows
  );

  // 30 Private Notes
  const privateNoteTemplates = [
    'أداء ممتاز في التطبيق العملي، يُنصح بترشيحه للمستوى المتقدم لاحقاً.',
    'مشاركة متميزة وإجابات دقيقة في التدريبات الأسبوعية.',
    'تم تجديد الاشتراك يدوياً بعد مراجعة التحويل البنكي.',
    'يحتاج إلى متابعة إضافية في الجزء العملي خلال الجلسة القادمة.',
    'طالب مجتهد وحضوره منتظم في جميع المحاضرات المنشورة.',
    'تقدم ملحوظ في نتائج الاختبارات مقارنة ببداية المسار.',
  ];
  const privateNotesRows: string[][] = [];
  for (let i = 1; i <= 30; i++) {
    const grp = approvedGroups[i % approvedGroups.length]!;
    const studentId = `usr_student_${((i - 1) * 5) % 120 + 1}`;
    const authorId = i % 5 === 0 ? 'usr_sup_1' : grp.teacherId;
    privateNotesRows.push([
      sqlStr(`pnote_${i}`),
      sqlStr(studentId),
      sqlStr(grp.id),
      sqlStr(authorId),
      sqlStr(privateNoteTemplates[i % privateNoteTemplates.length]!),
      sqlNum(now - randInt(1, 25) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'private_notes',
    ['id', 'student_id', 'group_id', 'author_id', 'note', 'created_at'],
    privateNotesRows
  );

  // Student Notes (20)
  const studentNoteBodies = [
    'مراجعة النقاط الأساسية والتطبيق عليها في مشروع مصغر.',
    'ملاحظة مهمة حول ترتيب الأولويات وتنظيم الخطوات قبل التنفيذ.',
    'تلخيص القواعد الأساسية مع أمثلة إضافية من المرفقات.',
    'نقطة تحتاج لإعادة مشاهدة في الدقيقة ٢٤ من المحاضرة.',
  ];
  const studentNotesRows: string[][] = [];
  for (let i = 1; i <= 20; i++) {
    const lec = lecturesData[(i * 3) % lecturesData.length]!;
    studentNotesRows.push([
      sqlStr(`snote_${i}`),
      sqlStr(`usr_student_${((i - 1) % 15) + 1}`),
      sqlStr(lec.id),
      sqlStr(studentNoteBodies[i % studentNoteBodies.length]!),
      sqlNum(now - randInt(1, 15) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'student_notes',
    ['id', 'student_id', 'lecture_id', 'note', 'updated_at'],
    studentNotesRows
  );

  // ---------------------------------------------------------------------------
  // 6. EXAMS, QUESTIONS, PLACEMENT RULES & 130 EXAM ATTEMPTS
  // ---------------------------------------------------------------------------
  const examsData = [
    { id: 'exm_arabic_placement', courseId: 'crs_arabic_eloquence', groupId: null, title: 'اختبار تحديد المستوى — اللغة العربية', type: 'placement', passingScore: 50, sched: null },
    { id: 'exm_web_placement', courseId: 'crs_web_ts', groupId: null, title: 'اختبار تحديد المستوى — تطوير الويب', type: 'placement', passingScore: 50, sched: null },
    { id: 'exm_web_mid', courseId: 'crs_web_ts', groupId: 'grp_web_cohort1', title: 'اختبار منتصف المسار — أساسيات React', type: 'regular', passingScore: 60, sched: now - 5 * dayMs },
    { id: 'exm_web_final', courseId: 'crs_web_ts', groupId: 'grp_web_cohort1', title: 'الاختبار النهائي — تطوير الويب', type: 'final', passingScore: 60, sched: now + 10 * dayMs },
    { id: 'exm_arab_final', courseId: 'crs_arabic_eloquence', groupId: 'grp_arabic_lvl1', title: 'الاختبار النهائي — النحو التأسيسي', type: 'final', passingScore: 65, sched: now + 8 * dayMs },
    { id: 'exm_ux_regular', courseId: 'crs_ui_ux', groupId: 'grp_ux_studio', title: 'تقييم مبادئ تجربة المستخدم', type: 'regular', passingScore: 60, sched: now - 3 * dayMs },
    { id: 'exm_flutter_mid', courseId: 'crs_mobile_flutter', groupId: 'grp_flutter_1', title: 'تقييم منتصف المسار — Flutter', type: 'regular', passingScore: 60, sched: now - 4 * dayMs },
    { id: 'exm_data_mid', courseId: 'crs_data_analytics', groupId: 'grp_data_1', title: 'تقييم تحليل البيانات و SQL', type: 'regular', passingScore: 60, sched: now - 2 * dayMs },
  ];

  pushBatchedInserts(
    statements,
    'exams',
    ['id', 'course_id', 'group_id', 'title', 'type', 'passing_score', 'scheduled_at', 'created_at'],
    examsData.map((ex) => [
      sqlStr(ex.id),
      sqlStr(ex.courseId),
      sqlStr(ex.groupId),
      sqlStr(ex.title),
      sqlStr(ex.type),
      sqlNum(ex.passingScore),
      sqlNum(ex.sched),
      sqlNum(now - 30 * dayMs),
    ])
  );

  const questionsData = [
    { id: 'q_ap_1', examId: 'exm_arabic_placement', q: 'ما إعراب كلمة "الطالبُ" في جملة: حضرَ الطالبُ مبكراً؟', opts: ['مبتدأ مرفوع', 'فاعل مرفوع', 'مفعول به منصوب', 'خبر مرفوع'], idx: 1, order: 1 },
    { id: 'q_ap_2', examId: 'exm_arabic_placement', q: 'أيٌّ من الحروف التالية من أخوات "إنّ"؟', opts: ['كان', 'ليس', 'لعلّ', 'أصبح'], idx: 2, order: 2 },
    { id: 'q_ap_3', examId: 'exm_arabic_placement', q: 'ما نوع الأسلوب في قولنا: "ألا ليت الشباب يعود يوماً"؟', opts: ['تمنٍ', 'نداء', 'استفهام', 'نهي'], idx: 0, order: 3 },

    { id: 'q_wp_1', examId: 'exm_web_placement', q: 'ما الكلمة المحجوزة لتعريف ثابت لا يُعاد إسناده في JavaScript؟', opts: ['var', 'let', 'const', 'static'], idx: 2, order: 1 },
    { id: 'q_wp_2', examId: 'exm_web_placement', q: 'أيٌّ من التالي يصف DOM بشكل صحيح؟', opts: ['قاعدة بيانات سحابية', 'تمثيل شجري لعناصر الصفحة في المتصفح', 'لغة تنسيق للأنماط', 'خادم ملفات'], idx: 1, order: 2 },
    { id: 'q_wp_3', examId: 'exm_web_placement', q: 'ما ناتج typeof [] في JavaScript؟', opts: ['array', 'list', 'object', 'undefined'], idx: 2, order: 3 },

    { id: 'q_wm_1', examId: 'exm_web_mid', q: 'ما الخطاف (Hook) المستخدم لتخزين حالة محلية داخل مكون React؟', opts: ['useMemo', 'useState', 'useRef', 'useId'], idx: 1, order: 1 },
    { id: 'q_wm_2', examId: 'exm_web_mid', q: 'لماذا نمرر خاصية key عند عرض قائمة عناصر في React؟', opts: ['لتلوين العناصر', 'لمساعدة React على تتبع التغييرات بكفاءة', 'لتشفير البيانات', 'لتسريع الشبكة'], idx: 1, order: 2 },

    { id: 'q_wf_1', examId: 'exm_web_final', q: 'أيُّ نوع في TypeScript يُستخدم لتمثيل قيمة غير معروفة بأمان قبل فحصها؟', opts: ['any', 'unknown', 'never', 'void'], idx: 1, order: 1 },
    { id: 'q_wf_2', examId: 'exm_web_final', q: 'ما الغرض الأساسي من useEffect في React؟', opts: ['تعريف الأنماط', 'مزامنة المكون مع أنظمة خارجية', 'إنشاء مسارات التوجيه', 'ضغط الصور'], idx: 1, order: 2 },
    { id: 'q_wf_3', examId: 'exm_web_final', q: 'ما رمز الحالة HTTP المناسب لإنشاء مورد جديد بنجاح؟', opts: ['200', '201', '204', '302'], idx: 1, order: 3 },

    { id: 'q_af_1', examId: 'exm_arab_final', q: 'تدخل "كان" على الجملة الاسمية فـ...', opts: ['تنصب المبتدأ وترفع الخبر', 'ترفع المبتدأ وتنصب الخبر', 'تجزم المبتدأ', 'تجر الخبر'], idx: 1, order: 1 },
    { id: 'q_af_2', examId: 'exm_arab_final', q: 'أيٌّ من الأسماء التالية من الأسماء الخمسة؟', opts: ['أبوك', 'قلمك', 'كتابك', 'بيتك'], idx: 0, order: 2 },

    { id: 'q_ux_1', examId: 'exm_ux_regular', q: 'ما الهدف الأول من التسلسل الهرمي البصري (Visual Hierarchy)؟', opts: ['ملء كل مساحة الشاشة', 'توجيه انتباه المستخدم للأهم فالمهم', 'إضافة أكبر عدد من الألوان', 'إخفاء النصوص'], idx: 1, order: 1 },
    { id: 'q_ux_2', examId: 'exm_ux_regular', q: 'متى يُفضّل إجراء اختبار قابلية الاستخدام (Usability Testing)؟', opts: ['بعد الإطلاق فقط', 'بدءاً من النماذج الأولية المبكرة', 'عند حدوث أعطال الخادم', 'لا حاجة له'], idx: 1, order: 2 },

    { id: 'q_fl_1', examId: 'exm_flutter_mid', q: 'ما الفارق الأساسي بين StatelessWidget و StatefulWidget في Flutter؟', opts: ['السرعة فقط', 'إمكانية تغيير الحالة وإعادة بناء الواجهة', 'دعم أندرويد فقط', 'لا يوجد فرق'], idx: 1, order: 1 },
    { id: 'q_fl_2', examId: 'exm_flutter_mid', q: 'أيُّ ويدجت يُستخدم لترتيب العناصر عمودياً؟', opts: ['Row', 'Column', 'Stack', 'Align'], idx: 1, order: 2 },

    { id: 'q_da_1', examId: 'exm_data_mid', q: 'ما الجملة المستخدمة لتصفية الصفوف في SQL قبل التجميع؟', opts: ['GROUP BY', 'WHERE', 'ORDER BY', 'LIMIT'], idx: 1, order: 1 },
    { id: 'q_da_2', examId: 'exm_data_mid', q: 'أيُّ دالة تُستخدم لحساب عدد الصفوف في SQL؟', opts: ['SUM()', 'COUNT()', 'AVG()', 'MAX()'], idx: 1, order: 2 },
  ];

  pushBatchedInserts(
    statements,
    'exam_questions',
    ['id', 'exam_id', 'question', 'options', 'correct_option_index', 'sort_order'],
    questionsData.map((q) => [
      sqlStr(q.id),
      sqlStr(q.examId),
      sqlStr(q.q),
      sqlJson(q.opts),
      sqlNum(q.idx),
      sqlNum(q.order),
    ])
  );

  const placementRulesData = [
    { id: 'pr_arab_1', examId: 'exm_arabic_placement', min: 0, max: 50, group: 'grp_arabic_lvl1', text: 'نوصي بالبدء بالمستوى التأسيسي في النحو لبناء قاعدة متينة.' },
    { id: 'pr_arab_2', examId: 'exm_arabic_placement', min: 51, max: 100, group: 'grp_arabic_lvl2', text: 'مستواك يؤهلك للانضمام مباشرة إلى المستوى المتقدم في البلاغة.' },
    { id: 'pr_web_1', examId: 'exm_web_placement', min: 0, max: 50, group: 'grp_web_cohort1', text: 'نوصي بالبدء مع دفعة تطوير الويب المسائية للتأسيس المتدرج.' },
    { id: 'pr_web_2', examId: 'exm_web_placement', min: 51, max: 100, group: 'grp_web_cohort2', text: 'نتيجتك ممتازة وتؤهلك للانضمام مباشرة إلى الدفعة المتقدمة.' },
  ];

  pushBatchedInserts(
    statements,
    'placement_rules',
    ['id', 'exam_id', 'min_score', 'max_score', 'target_group_id', 'recommendation_text'],
    placementRulesData.map((pr) => [
      sqlStr(pr.id),
      sqlStr(pr.examId),
      sqlNum(pr.min),
      sqlNum(pr.max),
      sqlStr(pr.group),
      sqlStr(pr.text),
    ])
  );

  // 130 Exam Attempts
  const questionsByExam = new Map<string, typeof questionsData>();
  for (const q of questionsData) {
    const list = questionsByExam.get(q.examId) ?? [];
    list.push(q);
    questionsByExam.set(q.examId, list);
  }
  const attemptExams = examsData.filter((e) => e.type !== 'final');
  const attemptsRows: string[][] = [];

  for (let i = 1; i <= 130; i++) {
    const ex = attemptExams[i % attemptExams.length]!;
    const qs = questionsByExam.get(ex.id)!;
    const total = qs.length;
    const shouldPass = i % 5 !== 0; // ~80% pass rate
    const score = shouldPass ? randInt(Math.ceil(total * 0.6), total) : randInt(0, Math.max(0, Math.floor(total * 0.5) - 1));
    const answers: Record<string, number> = {};
    qs.forEach((q, qIdx) => {
      answers[q.id] = qIdx < score ? q.idx : (q.idx + 1) % q.opts.length;
    });
    const passed = (score / total) * 100 >= ex.passingScore;
    attemptsRows.push([
      sqlStr(`attm_${i}`),
      sqlStr(`usr_student_${((i - 1) % 160) + 1}`),
      sqlStr(ex.id),
      sqlNum(score),
      sqlNum(total),
      sqlBool(passed),
      sqlJson(answers),
      sqlNum(now - randInt(1, 45) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'exam_attempts',
    ['id', 'student_id', 'exam_id', 'score', 'total', 'passed', 'answers', 'created_at'],
    attemptsRows
  );

  // ---------------------------------------------------------------------------
  // 7. ATTENDANCE (480 unique student-lecture records) & CERTIFICATES (35)
  // ---------------------------------------------------------------------------
  const lecturesByGroup = new Map<string, SeedLecture[]>();
  for (const l of lecturesData) {
    const list = lecturesByGroup.get(l.groupId) ?? [];
    list.push(l);
    lecturesByGroup.set(l.groupId, list);
  }

  const attendanceSeen = new Set<string>();
  const attendanceRows: string[][] = [];
  let atdIdx = 1;

  // Ensure primary student1 has realistic attendance in grp_web_cohort1
  for (const lecId of ['lec_web_1', 'lec_web_2', 'lec_web_3']) {
    attendanceSeen.add(`usr_student_1:${lecId}`);
    attendanceRows.push([
      sqlStr(`atd_${atdIdx++}`),
      sqlStr('usr_student_1'),
      sqlStr(lecId),
      sqlStr('grp_web_cohort1'),
      sqlNum(now - randInt(2, 15) * dayMs),
    ]);
  }

  for (let s = 2; s <= 240 && attendanceRows.length < 480; s++) {
    const studentId = `usr_student_${s}`;
    const grp = approvedGroups[(s - 1) % approvedGroups.length]!;
    const groupLectures = (lecturesByGroup.get(grp.id) ?? []).filter((l) => l.sched <= now);
    const takeCount = Math.min(groupLectures.length, (s % 3) + 1);
    for (let k = 0; k < takeCount && attendanceRows.length < 480; k++) {
      const lec = groupLectures[k]!;
      const key = `${studentId}:${lec.id}`;
      if (attendanceSeen.has(key)) continue;
      attendanceSeen.add(key);
      attendanceRows.push([
        sqlStr(`atd_${atdIdx++}`),
        sqlStr(studentId),
        sqlStr(lec.id),
        sqlStr(grp.id),
        sqlNum(now - randInt(1, 35) * dayMs),
      ]);
    }
  }

  pushBatchedInserts(
    statements,
    'attendance',
    ['id', 'student_id', 'lecture_id', 'group_id', 'watched_at'],
    attendanceRows
  );

  // 35 Issued Certificates
  const certificatesRows: string[][] = [
    [sqlStr('cert_1'), sqlStr('usr_student_1'), sqlStr('grp_cs_open'), sqlStr('ACAD-2026-WEB-001'), sqlNum(now - 4 * dayMs)],
    [sqlStr('cert_2'), sqlStr('usr_student_4'), sqlStr('grp_web_cohort1'), sqlStr('ACAD-2026-TS-002'), sqlNum(now - 1 * dayMs)],
  ];
  for (let i = 3; i <= 35; i++) {
    const grp = approvedGroups[i % approvedGroups.length]!;
    const studentId = `usr_student_${i * 3}`;
    const code = `ACAD-2026-${String(i).padStart(3, '0')}`;
    certificatesRows.push([
      sqlStr(`cert_${i}`),
      sqlStr(studentId),
      sqlStr(grp.id),
      sqlStr(code),
      sqlNum(now - randInt(1, 60) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'certificates',
    ['id', 'student_id', 'group_id', 'verification_code', 'issued_at'],
    certificatesRows
  );

  // ---------------------------------------------------------------------------
  // 8. COUPONS (8), PAYMENTS (280), SUBSCRIPTIONS (260), GRANTS (15)
  // ---------------------------------------------------------------------------
  const couponsData = [
    { id: 'cpn_welcome', code: 'WELCOME20', type: 'percentage', val: 20, max: 150, used: 42, exp: now + 60 * dayMs, active: true },
    { id: 'cpn_save100', code: 'SAVE100', type: 'fixed', val: 100, max: 100, used: 28, exp: now + 30 * dayMs, active: true },
    { id: 'cpn_winter', code: 'WINTER15', type: 'percentage', val: 15, max: 80, used: 19, exp: now + 45 * dayMs, active: true },
    { id: 'cpn_early', code: 'EARLYBIRD', type: 'percentage', val: 25, max: 60, used: 31, exp: now + 20 * dayMs, active: true },
    { id: 'cpn_student50', code: 'STUDENT50', type: 'fixed', val: 50, max: 200, used: 64, exp: now + 90 * dayMs, active: true },
    { id: 'cpn_vip30', code: 'VIP30', type: 'percentage', val: 30, max: 30, used: 12, exp: now + 15 * dayMs, active: true },
    { id: 'cpn_promo10', code: 'ACADEMY10', type: 'percentage', val: 10, max: 300, used: 55, exp: now + 75 * dayMs, active: true },
    { id: 'cpn_expired', code: 'AUTUMN20', type: 'percentage', val: 20, max: 50, used: 50, exp: now - 10 * dayMs, active: false },
  ];

  pushBatchedInserts(
    statements,
    'coupons',
    ['id', 'code', 'discount_type', 'discount_value', 'max_uses', 'used_count', 'expires_at', 'is_active'],
    couponsData.map((cpn) => [
      sqlStr(cpn.id),
      sqlStr(cpn.code),
      sqlStr(cpn.type),
      sqlNum(cpn.val),
      sqlNum(cpn.max),
      sqlNum(cpn.used),
      sqlNum(cpn.exp),
      sqlBool(cpn.active),
    ])
  );

  // 280 Payments spread across the last 4 months (~230 approved, ~28 pending, ~22 rejected)
  const paidGroups = approvedGroups.filter((g) => g.price > 0);
  const reviewers = ['usr_sup_1', 'usr_sup_2', 'usr_sup_4', 'usr_sup_5', 'usr_admin_1'];
  const rejectionReasons = [
    'صورة الإيصال غير واضحة ولا يظهر بها رقم العملية، يرجى إعادة الرفع.',
    'المبلغ المحول أقل من قيمة الاشتراك المطلوبة، يرجى استكمال المبلغ وإعادة الإرسال.',
    'رقم المرسل غير مطابق للرقم المسجل في الطلب، يرجى التحقق وإعادة المحاولة.',
    'الإيصال مكرر لعملية سابقة تم استخدامها بالفعل.',
  ];
  const methods = ['vodafone_cash', 'instapay'] as const;

  const paymentsRows: string[][] = [];
  const subscriptionsRows: string[][] = [];
  const subKeys = new Set<string>();

  // Keep core demo payments & subscriptions for student1..student15 consistent
  const corePayments = [
    { id: 'pay_1', studentId: 'usr_student_1', groupId: 'grp_web_cohort1', amount: 450, method: 'vodafone_cash', status: 'approved', reason: null, reviewer: 'usr_sup_1', coupon: null, offset: 15 },
    { id: 'pay_2', studentId: 'usr_student_4', groupId: 'grp_web_cohort1', amount: 360, method: 'instapay', status: 'approved', reason: null, reviewer: 'usr_sup_1', coupon: 'cpn_welcome', offset: 14 },
    { id: 'pay_3', studentId: 'usr_student_2', groupId: 'grp_arabic_lvl1', amount: 800, method: 'instapay', status: 'approved', reason: null, reviewer: 'usr_sup_2', coupon: null, offset: 12 },
    { id: 'pay_4', studentId: 'usr_student_5', groupId: 'grp_ux_studio', amount: 850, method: 'vodafone_cash', status: 'approved', reason: null, reviewer: 'usr_sup_1', coupon: 'cpn_save100', offset: 10 },
    { id: 'pay_5', studentId: 'usr_student_6', groupId: 'grp_pm_exec', amount: 500, method: 'instapay', status: 'approved', reason: null, reviewer: 'usr_admin_1', coupon: null, offset: 8 },
    { id: 'pay_6', studentId: 'usr_student_7', groupId: 'grp_arabic_lvl2', amount: 350, method: 'vodafone_cash', status: 'approved', reason: null, reviewer: 'usr_sup_2', coupon: null, offset: 28 },
    { id: 'pay_7', studentId: 'usr_student_9', groupId: 'grp_web_cohort1', amount: 450, method: 'vodafone_cash', status: 'approved', reason: null, reviewer: 'usr_sup_1', coupon: null, offset: 35 },
    { id: 'pay_8', studentId: 'usr_student_10', groupId: 'grp_arabic_lvl1', amount: 700, method: 'instapay', status: 'pending', reason: null, reviewer: null, coupon: 'cpn_save100', offset: 1 },
    { id: 'pay_9', studentId: 'usr_student_11', groupId: 'grp_ux_studio', amount: 950, method: 'vodafone_cash', status: 'pending', reason: null, reviewer: null, coupon: null, offset: 1 },
    { id: 'pay_10', studentId: 'usr_student_12', groupId: 'grp_web_cohort2', amount: 550, method: 'instapay', status: 'pending', reason: null, reviewer: null, coupon: null, offset: 0 },
    { id: 'pay_11', studentId: 'usr_student_3', groupId: 'grp_web_cohort1', amount: 450, method: 'vodafone_cash', status: 'rejected', reason: rejectionReasons[0]!, reviewer: 'usr_sup_1', coupon: null, offset: 3 },
    { id: 'pay_12', studentId: 'usr_student_13', groupId: 'grp_pm_exec', amount: 400, method: 'instapay', status: 'rejected', reason: rejectionReasons[1]!, reviewer: 'usr_sup_2', coupon: null, offset: 2 },
  ];

  for (const p of corePayments) {
    const stuNum = Number(p.studentId.replace('usr_student_', ''));
    const sender = `010222200${String(stuNum).padStart(2, '0')}`;
    paymentsRows.push([
      sqlStr(p.id),
      sqlStr(p.studentId),
      sqlStr(p.groupId),
      sqlNum(p.amount),
      sqlStr(p.method),
      sqlStr(sender),
      sqlStr(p.method === 'vodafone_cash' ? '/demo-images/receipt-1.jpg' : '/demo-images/receipt-2.jpg'),
      sqlStr(p.status),
      sqlStr(p.reason),
      sqlStr(p.reviewer),
      sqlStr(p.coupon),
      sqlNum(now - p.offset * dayMs),
    ]);
  }

  // Remaining 268 payments (total 280):
  // corePayments has 7 approved, 3 pending, 2 rejected.
  // So add: 223 approved (total 230), 25 pending (total 28), 20 rejected (total 22).
  for (let i = 13; i <= 280; i++) {
    const studentIdx = ((i - 1) % 305) + 16; // students 16..320
    const studentId = `usr_student_${studentIdx}`;
    const grp = paidGroups[(i * 3) % paidGroups.length]!;
    const method = methods[i % 2]!;
    const couponId = i % 5 === 0 ? couponsData[i % 7]!.id : null;
    const discountedAmount = couponId ? Math.max(200, Math.round(grp.price * 0.85)) : grp.price;
    const sender = `010${String(10000000 + i * 193).slice(-8)}`;
    const receipt = method === 'vodafone_cash' ? '/demo-images/receipt-1.jpg' : '/demo-images/receipt-2.jpg';

    let status: 'approved' | 'pending' | 'rejected';
    let reason: string | null = null;
    let reviewer: string | null = null;
    let offsetDays: number;

    if (i <= 235) {
      status = 'approved';
      reviewer = pick(reviewers);
      // Spread across last 120 days (4 months) with realistic recent growth
      offsetDays = i % 3 === 0 ? randInt(1, 30) : randInt(15, 118);
    } else if (i <= 260) {
      status = 'pending';
      offsetDays = randInt(0, 4);
    } else {
      status = 'rejected';
      reason = rejectionReasons[i % rejectionReasons.length]!;
      reviewer = pick(reviewers);
      offsetDays = randInt(1, 45);
    }

    paymentsRows.push([
      sqlStr(`pay_${i}`),
      sqlStr(studentId),
      sqlStr(grp.id),
      sqlNum(discountedAmount),
      sqlStr(method),
      sqlStr(sender),
      sqlStr(receipt),
      sqlStr(status),
      sqlStr(reason),
      sqlStr(reviewer),
      sqlStr(couponId),
      sqlNum(now - offsetDays * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'payments',
    [
      'id',
      'student_id',
      'group_id',
      'amount',
      'method',
      'sender_number',
      'receipt_key',
      'status',
      'rejection_reason',
      'reviewed_by',
      'coupon_id',
      'created_at',
    ],
    paymentsRows
  );

  // 260 Subscriptions:
  // ~215 active, ~25 expiring within 3 days, ~20 expired
  const coreSubs = [
    { id: 'sub_1', studentId: 'usr_student_1', groupId: 'grp_web_cohort1', status: 'active', starts: now - 15 * dayMs, expires: now + 15 * dayMs, chatViewed: now - 14 * dayMs },
    { id: 'sub_2', studentId: 'usr_student_4', groupId: 'grp_web_cohort1', status: 'active', starts: now - 14 * dayMs, expires: now + 16 * dayMs, chatViewed: now - 13 * dayMs },
    { id: 'sub_3', studentId: 'usr_student_2', groupId: 'grp_arabic_lvl1', status: 'active', starts: now - 12 * dayMs, expires: null, chatViewed: now - 11 * dayMs },
    { id: 'sub_4', studentId: 'usr_student_5', groupId: 'grp_ux_studio', status: 'active', starts: now - 10 * dayMs, expires: null, chatViewed: null },
    { id: 'sub_5', studentId: 'usr_student_6', groupId: 'grp_pm_exec', status: 'active', starts: now - 8 * dayMs, expires: now + 22 * dayMs, chatViewed: null },
    { id: 'sub_6', studentId: 'usr_student_7', groupId: 'grp_arabic_lvl2', status: 'active', starts: now - 28 * dayMs, expires: now + 2 * dayMs, chatViewed: null },
    { id: 'sub_7', studentId: 'usr_student_9', groupId: 'grp_web_cohort1', status: 'expired', starts: now - 35 * dayMs, expires: now - 5 * dayMs, chatViewed: now - 34 * dayMs },
    { id: 'sub_8', studentId: 'usr_student_8', groupId: 'grp_cs_open', status: 'active', starts: now - 11 * dayMs, expires: null, chatViewed: now - 10 * dayMs },
    { id: 'sub_9', studentId: 'usr_student_12', groupId: 'grp_cs_open', status: 'active', starts: now - 6 * dayMs, expires: null, chatViewed: null },
    { id: 'sub_10', studentId: 'usr_student_14', groupId: 'grp_web_cohort2', status: 'active', starts: now - 7 * dayMs, expires: now + 23 * dayMs, chatViewed: null },
    { id: 'sub_11', studentId: 'usr_student_15', groupId: 'grp_arabic_lvl1', status: 'active', starts: now - 5 * dayMs, expires: null, chatViewed: null },
  ];

  for (const s of coreSubs) {
    subKeys.add(`${s.studentId}:${s.groupId}`);
    subscriptionsRows.push([
      sqlStr(s.id),
      sqlStr(s.studentId),
      sqlStr(s.groupId),
      sqlStr(s.status),
      sqlNum(s.starts),
      sqlNum(s.expires),
      sqlNum(s.chatViewed),
    ]);
  }

  // Generate remaining 249 subscriptions (total 260)
  // Core already has: 9 active (healthy/lifetime), 1 expiring within 3 days, 1 expired.
  // Add: 24 expiring within 3 days (sub_12..sub_35), 19 expired (sub_36..sub_54), 206 active (sub_55..sub_260).
  const monthlyGroups = approvedGroups.filter((g) => g.billingModel === 'monthly');
  for (let i = 12; i <= 260; i++) {
    const studentNum = ((i * 7) % 305) + 16;
    const studentId = `usr_student_${studentNum}`;
    let grp = approvedGroups[(i * 5) % approvedGroups.length]!;
    if (i <= 54) {
      grp = monthlyGroups[i % monthlyGroups.length]!;
    }
    const pairKey = `${studentId}:${grp.id}`;
    if (subKeys.has(pairKey)) {
      grp = approvedGroups[(approvedGroups.indexOf(grp) + 1) % approvedGroups.length]!;
    }
    subKeys.add(`${studentId}:${grp.id}`);

    let status: 'active' | 'expired' = 'active';
    let startsAt: number;
    let expiresAt: number | null;

    if (i <= 35) {
      // Expiring within 3 days (24 items + 1 core = 25)
      const hoursLeft = randInt(10, 68);
      expiresAt = now + hoursLeft * hourMs;
      startsAt = expiresAt - 30 * dayMs;
    } else if (i <= 54) {
      // Expired (19 items + 1 core = 20)
      status = 'expired';
      const daysAgo = randInt(1, 25);
      expiresAt = now - daysAgo * dayMs;
      startsAt = expiresAt - 30 * dayMs;
    } else {
      // Active (206 items + 9 core = 215)
      const daysSinceStart = randInt(1, 22);
      startsAt = now - daysSinceStart * dayMs;
      expiresAt = grp.billingModel === 'monthly' ? startsAt + 30 * dayMs : null;
    }

    const chatViewed = i % 3 === 0 ? startsAt + dayMs : null;
    subscriptionsRows.push([
      sqlStr(`sub_${i}`),
      sqlStr(studentId),
      sqlStr(grp.id),
      sqlStr(status),
      sqlNum(startsAt),
      sqlNum(expiresAt),
      sqlNum(chatViewed),
    ]);
  }

  pushBatchedInserts(
    statements,
    'subscriptions',
    ['id', 'student_id', 'group_id', 'status', 'starts_at', 'expires_at', 'chat_link_viewed_at'],
    subscriptionsRows
  );

  // 15 Free Grants
  const grantNotes = [
    'منحة تفوق للمسار المتقدم',
    'منحة كاملة ضمن مبادرة دعم الطلاب المتفوقين',
    'منحة تقديرية للمشاركة المتميزة في الأنشطة',
    'إعفاء كامل من الرسوم بقرار الإدارة الأكاديمية',
  ];
  const grantsRows: string[][] = [
    [sqlStr('grnt_1'), sqlStr('usr_student_14'), sqlStr('grp_web_cohort2'), sqlStr('usr_admin_1'), sqlStr('منحة تفوق للمسار المتقدم في تطوير الويب'), sqlNum(now - 7 * dayMs)],
    [sqlStr('grnt_2'), sqlStr('usr_student_15'), sqlStr('grp_arabic_lvl1'), sqlStr('usr_admin_1'), sqlStr('منحة كاملة ضمن مبادرة دعم الطلاب المتفوقين'), sqlNum(now - 5 * dayMs)],
  ];
  for (let i = 3; i <= 15; i++) {
    const grp = paidGroups[i % paidGroups.length]!;
    grantsRows.push([
      sqlStr(`grnt_${i}`),
      sqlStr(`usr_student_${200 + i}`),
      sqlStr(grp.id),
      sqlStr('usr_admin_1'),
      sqlStr(grantNotes[i % grantNotes.length]!),
      sqlNum(now - randInt(2, 45) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'grants',
    ['id', 'student_id', 'group_id', 'granted_by', 'note', 'created_at'],
    grantsRows
  );

  // ---------------------------------------------------------------------------
  // 9. SUPPORT TICKETS (35 student_support + 10 internal_comm) & NOTIFICATIONS
  // ---------------------------------------------------------------------------
  const supportSubjects = [
    'متابعة تفعيل اشتراك المجموعة بعد التحويل',
    'استفسار عن سبب رفض إيصال التحويل',
    'مشكلة في تشغيل مرفق PDF على الهاتف',
    'طلب تجديد الاشتراك الشهري مع الاحتفاظ بالمقعد',
    'استفسار حول مواعيد البث والمراجعة الأسبوعية',
    'طلب فك ارتباط الجهاز القديم بعد تغيير الهاتف',
    'استفسار عن موعد الاختبار النهائي وإصدار الشهادة',
    'تعديل رقم الواتساب المسجل في الحساب',
  ];

  const internalSubjects = [
    'طلب رفع السعة الاستيعابية للمجموعة المسائية',
    'متابعة اعتماد ورشة نظم التصميم — دفعة الشتاء',
    'تقرير التحويلات المعلقة ومراجعة نهاية الأسبوع',
    'مقترح إضافة مرفقات تطبيقية جديدة للمسار',
    'طلب جدولة بث إضافي قبل الاختبار النهائي',
    'مراجعة شكاوى الطلاب حول توقيت المحاضرة الثالثة',
    'تحديث بيانات الحساب البنكي لصرف مستحقات المعلمين',
    'طلب اعتماد اختبار تحديد مستوى جديد للمسار',
    'ملاحظات حول جودة تسجيل المحاضرة الثانية',
    'تنسيق مواعيد إطلاق الدفعة الجديدة في يناير',
  ];

  const ticketsRows: string[][] = [];
  const ticketMsgsRows: string[][] = [];
  let msgIdx = 1;

  // 35 Student Support Tickets
  for (let i = 1; i <= 35; i++) {
    const tId = `tkt_${i}`;
    const studentId = `usr_student_${((i - 1) % 60) + 1}`;
    const status = i % 3 === 1 ? 'open' : i % 3 === 2 ? 'claimed' : 'closed';
    const claimedBy = status === 'open' ? null : reviewers[i % reviewers.length]!;
    const targetRole = i % 6 === 0 ? 'admin' : 'supervisor';
    const createdOffset = randInt(2, 20);
    const updatedOffset = Math.max(0, createdOffset - randInt(0, 2));
    const lecId = i % 4 === 0 ? lecturesData[i % lecturesData.length]!.id : null;

    ticketsRows.push([
      sqlStr(tId),
      sqlStr(studentId),
      sqlStr('student_support'),
      sqlStr(targetRole),
      sqlStr(supportSubjects[(i - 1) % supportSubjects.length]!),
      sqlStr(status),
      sqlStr(claimedBy),
      sqlStr(lecId),
      sqlNum(now - createdOffset * dayMs),
      sqlNum(now - updatedOffset * dayMs),
    ]);

    ticketMsgsRows.push([
      sqlStr(`tmsg_${msgIdx++}`),
      sqlStr(tId),
      sqlStr(studentId),
      sqlStr('السلام عليكم، أرجو التكرم بمتابعة هذا الطلب في أقرب وقت ممكن.'),
      sqlNum(now - createdOffset * dayMs),
    ]);

    if (status !== 'open' && claimedBy) {
      ticketMsgsRows.push([
        sqlStr(`tmsg_${msgIdx++}`),
        sqlStr(tId),
        sqlStr(claimedBy),
        sqlStr('أهلاً بك، تم استلام طلبك وجاري المتابعة. تم تحديث الحالة بما يلزم.'),
        sqlNum(now - updatedOffset * dayMs),
      ]);
    }
  }

  // 10 Internal Comm Threads
  for (let i = 1; i <= 10; i++) {
    const tId = `tkt_int_${i}`;
    const senderId = i <= 6 ? `usr_teacher_${i}` : `usr_sup_${i - 6}`;
    const status = i % 3 === 0 ? 'open' : i % 3 === 1 ? 'claimed' : 'closed';
    const claimedBy = status === 'open' ? null : 'usr_admin_1';
    const createdOffset = randInt(2, 18);
    const updatedOffset = Math.max(0, createdOffset - 1);

    ticketsRows.push([
      sqlStr(tId),
      sqlStr(senderId),
      sqlStr('internal_comm'),
      sqlStr('admin'),
      sqlStr(internalSubjects[i - 1]!),
      sqlStr(status),
      sqlStr(claimedBy),
      'NULL',
      sqlNum(now - createdOffset * dayMs),
      sqlNum(now - updatedOffset * dayMs),
    ]);

    ticketMsgsRows.push([
      sqlStr(`tmsg_${msgIdx++}`),
      sqlStr(tId),
      sqlStr(senderId),
      sqlStr('تحية طيبة، نرفع لكم هذا الموضوع للمراجعة والاعتماد.'),
      sqlNum(now - createdOffset * dayMs),
    ]);

    if (status !== 'open') {
      ticketMsgsRows.push([
        sqlStr(`tmsg_${msgIdx++}`),
        sqlStr(tId),
        sqlStr('usr_admin_1'),
        sqlStr('تم الاطلاع، وجاري التنسيق لتنفيذ المطلوب وفق الخطة.'),
        sqlNum(now - updatedOffset * dayMs),
      ]);
    }
  }

  pushBatchedInserts(
    statements,
    'tickets',
    ['id', 'user_id', 'channel', 'target_role', 'subject', 'status', 'claimed_by', 'lecture_id', 'created_at', 'updated_at'],
    ticketsRows
  );

  pushBatchedInserts(
    statements,
    'ticket_messages',
    ['id', 'ticket_id', 'sender_id', 'body', 'created_at'],
    ticketMsgsRows
  );

  // Notifications (30)
  const notificationsRows: string[][] = [
    [sqlStr('ntf_1'), sqlStr('usr_student_1'), sqlStr('تم تفعيل الاشتراك'), sqlStr('تم تفعيل اشتراكك في دفعة تطوير الويب — المسائية.'), sqlStr('payment_approved'), sqlBool(true), sqlNum(now - 15 * dayMs)],
    [sqlStr('ntf_2'), sqlStr('usr_student_1'), sqlStr('تم إصدار شهادة إتمام'), sqlStr('مبارك! أصبحت شهادتك في المجموعة المفتوحة جاهزة للتحقق.'), sqlStr('certificate_issued'), sqlBool(false), sqlNum(now - 4 * dayMs)],
    [sqlStr('ntf_3'), sqlStr('usr_student_3'), sqlStr('مراجعة طلب الدفع'), sqlStr('تم رفض إيصال الدفع لعدم وضوح رقم العملية، يرجى إعادة الإرسال.'), sqlStr('payment_rejected'), sqlBool(false), sqlNum(now - 3 * dayMs)],
    [sqlStr('ntf_4'), sqlStr('usr_student_7'), sqlStr('تنبيه قرب انتهاء الاشتراك'), sqlStr('ينتهي اشتراكك في المستوى المتقدم في البلاغة خلال يومين.'), sqlStr('subscription_expiring'), sqlBool(false), sqlNum(now - 1 * dayMs)],
    [sqlStr('ntf_5'), sqlStr('usr_sup_1'), sqlStr('تحويلات جديدة بانتظار المراجعة'), sqlStr('توجد ٢٨ عملية دفع جديدة بانتظار المراجعة والاعتماد.'), sqlStr('pending_payments'), sqlBool(false), sqlNum(now)],
    [sqlStr('ntf_6'), sqlStr('usr_admin_1'), sqlStr('طلبات انضمام معلمين جدد'), sqlStr('توجد ٣ طلبات اعتماد حساب معلم بانتظار المراجعة.'), sqlStr('teacher_approval'), sqlBool(false), sqlNum(now - 2 * dayMs)],
    [sqlStr('ntf_7'), sqlStr('usr_admin_1'), sqlStr('طلبات اعتماد مجموعات جديدة'), sqlStr('توجد مجموعتان بانتظار المراجعة والاعتماد قبل النشر.'), sqlStr('group_approval'), sqlBool(false), sqlNum(now - 1 * dayMs)],
  ];

  for (let i = 8; i <= 30; i++) {
    notificationsRows.push([
      sqlStr(`ntf_${i}`),
      sqlStr(`usr_student_${i}`),
      sqlStr('تحديث في اشتراكك'),
      sqlStr('تم نشر محاضرة جديدة ومرفقات تطبيقية في مجموعتك.'),
      sqlStr('content_published'),
      sqlBool(i % 2 === 0),
      sqlNum(now - randInt(1, 14) * dayMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'notifications',
    ['id', 'user_id', 'title', 'body', 'type', 'is_read', 'created_at'],
    notificationsRows
  );

  // ---------------------------------------------------------------------------
  // 10. FINANCE: PAYOUT RULES (12), TEACHER PAYOUTS (18), EXPENSES (24)
  // ---------------------------------------------------------------------------
  const payoutRulesRows: string[][] = [];
  const payoutModels = ['percentage', 'per_student', 'per_lecture'] as const;
  for (let i = 1; i <= 12; i++) {
    const grp = paidGroups[(i - 1) % paidGroups.length]!;
    const model = payoutModels[(i - 1) % payoutModels.length]!;
    const value = model === 'percentage' ? 65 + (i % 3) * 5 : model === 'per_student' ? 200 + (i % 4) * 50 : 600 + (i % 3) * 150;
    payoutRulesRows.push([
      sqlStr(`pru_${i}`),
      sqlStr(grp.teacherId),
      sqlStr(grp.id),
      sqlStr(model),
      sqlNum(value),
    ]);
  }

  pushBatchedInserts(
    statements,
    'teacher_payout_rules',
    ['id', 'teacher_id', 'group_id', 'model', 'value'],
    payoutRulesRows
  );

  // 18 Teacher Payouts
  const periods = ['سبتمبر ٢٠٢٦', 'أكتوبر ٢٠٢٦', 'نوفمبر ٢٠٢٦', 'ديسمبر ٢٠٢٦'];
  const payoutsRows: string[][] = [];
  for (let i = 1; i <= 18; i++) {
    const teacherId = `usr_teacher_${((i - 1) % 15) + 1}`;
    const period = periods[(i - 1) % periods.length]!;
    const isPaid = i <= 12;
    const calc = randInt(2400, 9500);
    const adj = i % 4 === 0 ? 300 : i % 7 === 0 ? -150 : 0;
    const note = adj > 0 ? 'مكافأة استكمال المحتوى التفاعلي' : adj < 0 ? 'تسوية رسوم مراجعة إضافية' : null;
    payoutsRows.push([
      sqlStr(`po_${i}`),
      sqlStr(teacherId),
      sqlStr(period),
      sqlNum(calc),
      sqlNum(adj),
      sqlStr(note),
      sqlStr(isPaid ? 'paid' : 'pending'),
      sqlNum(isPaid ? now - randInt(5, 90) * dayMs : null),
    ]);
  }

  pushBatchedInserts(
    statements,
    'teacher_payouts',
    ['id', 'teacher_id', 'period_label', 'calculated_amount', 'manual_adjustment', 'adjustment_note', 'status', 'paid_at'],
    payoutsRows
  );

  // 24 Expenses
  const expenseCatalog = [
    { title: 'استضافة البث والخدمات السحابية', cat: 'بنية تحتية', amount: 1450, note: 'تجديد باقة البنية السحابية الشهرية' },
    { title: 'حملة إعلانية ممولة على منصات التواصل', cat: 'تسويق', amount: 3200, note: 'استقطاب طلاب جدد للمسارات التقنية' },
    { title: 'تصميم المواد الإعلانية والهوية', cat: 'تسويق', amount: 950, note: 'تصميم إعلانات الدفعات الجديدة' },
    { title: 'تجهيز استوديو التسجيل الصوتي', cat: 'تجهيزات', amount: 2600, note: 'معدات صوت وإضاءة للمحاضرات' },
    { title: 'مكافآت فريق المتابعة والدعم الفني', cat: 'تشغيل', amount: 1800, note: 'حوافز مراجعة الاشتراكات والدعم' },
    { title: 'تجديد النطاقات وشهادات الأمان', cat: 'بنية تحتية', amount: 550, note: 'رسوم سنوية لنطاقات المنصة' },
  ];

  const expensesRows: string[][] = [];
  for (let i = 1; i <= 24; i++) {
    const item = expenseCatalog[(i - 1) % expenseCatalog.length]!;
    expensesRows.push([
      sqlStr(`exp_${i}`),
      sqlStr(`${item.title} — دفعة ${Math.ceil(i / 6)}`),
      sqlStr(item.cat),
      sqlNum(item.amount + (i % 4) * 150),
      sqlNum(now - randInt(2, 115) * dayMs),
      sqlStr(item.note),
      sqlStr('usr_admin_1'),
    ]);
  }

  pushBatchedInserts(
    statements,
    'expenses',
    ['id', 'title', 'category', 'amount', 'expense_date', 'note', 'created_by'],
    expensesRows
  );

  // ---------------------------------------------------------------------------
  // 11. EVENTS (6)
  // ---------------------------------------------------------------------------
  const eventsData = [
    {
      id: 'evt_1',
      title: 'لقاء تعريفي مفتوح: خارطة تعلم تطوير الويب ٢٠٢٧',
      desc: 'جلسة حوارية مفتوحة مع م. كريم فؤاد حول متطلبات سوق العمل وبناء المشاريع العملية.',
      imageKey: '/demo-images/event-1.jpg',
      eventDate: now + 5 * dayMs,
    },
    {
      id: 'evt_2',
      title: 'ورشة عمل: أساسيات التصميم التحريري الهادئ',
      desc: 'تطبيق مباشر على تصميم واجهات واضحة ومريحة للعين مع أ. سلمى الجوهري.',
      imageKey: '/demo-images/event-2.jpg',
      eventDate: now + 11 * dayMs,
    },
    {
      id: 'evt_3',
      title: 'أمسية البلاغة العربية وتذوق النصوص',
      desc: 'قراءة تحليلية في روائع الأدب العربي بإشراف د. طارق النجار.',
      imageKey: '/demo-images/event-3.jpg',
      eventDate: now + 18 * dayMs,
    },
    {
      id: 'evt_4',
      title: 'ندوة: كيف تبدأ مسارك في تحليل البيانات؟',
      desc: 'خارطة عملية لإتقان SQL و Python وبناء لوحات مؤشرات احترافية.',
      imageKey: '/demo-images/event-1.jpg',
      eventDate: now + 22 * dayMs,
    },
    {
      id: 'evt_5',
      title: 'مائدة مستديرة: إدارة المنتجات في الشركات الناشئة',
      desc: 'حوار تفاعلي مع د. وليد سليمان حول قياس الأثر وترتيب الأولويات.',
      imageKey: '/demo-images/event-2.jpg',
      eventDate: now + 26 * dayMs,
    },
    {
      id: 'evt_6',
      title: 'ملتقى الخريجين ومشاريع التخرج الشتوية',
      desc: 'استعراض أبرز مشاريع الطلاب المتميزة وتوزيع شهادات التقدير.',
      imageKey: '/demo-images/event-3.jpg',
      eventDate: now + 32 * dayMs,
    },
  ];

  pushBatchedInserts(
    statements,
    'events',
    ['id', 'title', 'description', 'image_key', 'event_date', 'created_at'],
    eventsData.map((ev) => [
      sqlStr(ev.id),
      sqlStr(ev.title),
      sqlStr(ev.desc),
      sqlStr(ev.imageKey),
      sqlNum(ev.eventDate),
      sqlNum(now - 10 * dayMs),
    ])
  );

  // ---------------------------------------------------------------------------
  // 12. AUDIT LOGS (65 Human-Readable Arabic Entries)
  // ---------------------------------------------------------------------------
  const auditTemplates: Array<{ actorId: string; actorName: string; summary: string; cat: string }> = [
    { actorId: 'usr_admin_1', actorName: 'أحمد المنصور', summary: 'حدّث أحمد المنصور إعدادات المنصة التشغيلية وصورة الواجهة الرئيسية', cat: 'system' },
    { actorId: 'usr_sup_1', actorName: 'سارة عبد الرحمن', summary: 'اعتمدت سارة عبد الرحمن دفع طالب في دفعة تطوير الويب — المسائية (450 ج.م)', cat: 'payment' },
    { actorId: 'usr_sup_2', actorName: 'محمود الشريف', summary: 'اعتمد محمود الشريف دفع طالب في المستوى التأسيسي في النحو (800 ج.م)', cat: 'payment' },
    { actorId: 'usr_teacher_2', actorName: 'م. كريم فؤاد', summary: 'أضاف م. كريم فؤاد محاضرة ومرفقاً جديداً في دفعة تطوير الويب', cat: 'content' },
    { actorId: 'usr_admin_1', actorName: 'أحمد المنصور', summary: 'منح أحمد المنصور اشتراكاً مجانياً ضمن مبادرة دعم الطلاب المتفوقين', cat: 'enrollment' },
    { actorId: 'usr_admin_1', actorName: 'أحمد المنصور', summary: 'قام أحمد المنصور بفك ارتباط جهاز طالب بعد تغيير الهاتف', cat: 'user' },
    { actorId: 'usr_admin_1', actorName: 'أحمد المنصور', summary: 'أصدر أحمد المنصور شهادة إتمام رسمية برمز تحقق موثق', cat: 'enrollment' },
    { actorId: 'usr_sup_1', actorName: 'سارة عبد الرحمن', summary: 'رفضت سارة عبد الرحمن إيصال تحويل لعدم وضوح الرقم المرجعي للعملية', cat: 'payment' },
    { actorId: 'usr_teacher_3', actorName: 'أ. سلمى الجوهري', summary: 'نشرت أ. سلمى الجوهري إعلاناً جديداً لطلاب استوديو تصميم تجربة المستخدم', cat: 'content' },
    { actorId: 'usr_sup_4', actorName: 'عمرو الدسوقي', summary: 'راجع عمرو الدسوقي وأغلق تذكرة دعم فني خاصة بتفعيل الاشتراك', cat: 'user' },
    { actorId: 'usr_admin_1', actorName: 'أحمد المنصور', summary: 'سجّل أحمد المنصور مصروفاً تشغيلياً جديداً في سجل المصروفات', cat: 'system' },
    { actorId: 'usr_sup_5', actorName: 'ياسمين الفقي', summary: 'اعتمدت ياسمين الفقي تحويلاً بنكياً عبر إنستاباي في مسار تحليل البيانات', cat: 'payment' },
  ];

  const auditRows: string[][] = [];
  for (let i = 1; i <= 65; i++) {
    const t = auditTemplates[(i - 1) % auditTemplates.length]!;
    auditRows.push([
      sqlStr(`aud_${i}`),
      sqlStr(t.actorId),
      sqlStr(t.actorName),
      sqlStr(t.summary),
      sqlStr(t.cat),
      sqlNum(now - randInt(0, 60) * dayMs - randInt(0, 23) * hourMs),
    ]);
  }

  pushBatchedInserts(
    statements,
    'audit_logs',
    ['id', 'actor_id', 'actor_name', 'summary', 'category', 'created_at'],
    auditRows
  );

  // ---------------------------------------------------------------------------
  // 13. SITE SETTINGS
  // ---------------------------------------------------------------------------
  const defaultSettings: Array<[string, unknown]> = [
    ['heroTitleAr', 'منصة تعليمية متكاملة لبناء المهارات وإتقان التخصص'],
    ['heroTitleEn', 'A focused learning academy for mastering real skills'],
    ['heroSubtitleAr', 'محاضرات مسجلة، اختبارات تحديد مستوى، ومتابعة دقيقة مع نخبة من المعلمين.'],
    ['heroSubtitleEn', 'Structured lectures, placement exams, and direct guidance from experienced teachers.'],
    ['heroImageKey', '/demo-images/hero-banner.jpg'],
    ['vodafoneCashNumber', '01000000000'],
    ['instapayAddress', 'academysource@instapay'],
    ['inactiveStudentDays', 14],
    ['idleGroupDays', 21],
    ['maintenanceMode', false],
  ];

  pushBatchedInserts(
    statements,
    'site_settings',
    ['key', 'value'],
    defaultSettings.map(([key, value]) => [sqlStr(key), sqlJson(value)])
  );

  mkdirSync(dirname(outSqlPath), { recursive: true });
  writeFileSync(outSqlPath, `${statements.join('\n')}\n`, 'utf8');

  execFileSync(
    'npx.cmd',
    ['wrangler', 'd1', 'execute', 'academy-source-db', '--local', '--yes', '--file', '.wrangler/seed-dev.sql'],
    {
      cwd: apiDir,
      stdio: 'inherit',
      shell: true,
    }
  );

  console.log('Local D1 seed completed successfully.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
