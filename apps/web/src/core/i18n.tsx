import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { platformConfig, type SupportedLanguage } from '@config/platform.config';
import { taxonomyConfig, type TaxonomyLevelKey } from '@config/taxonomy.config';
import { themeConfig } from '@config/theme.config';

const LANG_STORAGE_KEY = 'academy_lang';

const dictionary = {
  ar: {
    // Common
    'common.loading': 'جاري التحميل...',
    'common.save': 'حفظ',
    'common.cancel': 'إلغاء',
    'common.close': 'إغلاق',
    'common.submit': 'إرسال',
    'common.back': 'رجوع',
    'common.search': 'بحث',
    'common.noData': 'لا توجد بيانات متاحة حالياً',
    'common.or': 'أو',
    'common.required': 'مطلوب',
    'common.optional': 'اختياري',

    // Theme & Appearance
    'appearance.darkMode': 'الوضع الليلي',
    'appearance.lightMode': 'الوضع النهاري',
    'appearance.fontSize': 'حجم الخط',
    'appearance.language': 'اللغة',
    'appearance.switchLang': 'English',

    // Public Navbar & Landing
    'nav.courses': 'الدورات',
    'nav.login': 'تسجيل الدخول',
    'nav.register': 'إنشاء حساب',
    'nav.logout': 'تسجيل الخروج',
    'nav.dashboard': 'لوحة التحكم',
    'nav.home': 'الرئيسية',

    // Sidebar Navigation
    'sidebar.student.overview': 'الرئيسية',
    'sidebar.student.courses': 'دوراتي',
    'sidebar.student.catalog': 'تصفح الدورات',
    'sidebar.student.assignments': 'الواجبات والاختبارات',
    'sidebar.student.certificates': 'الشهادات',
    'sidebar.student.support': 'الدعم والمساعدة',

    'sidebar.teacher.overview': 'الرئيسية',
    'sidebar.teacher.courses': 'دوراتي',
    'sidebar.teacher.groups': 'المجموعات',
    'sidebar.teacher.assignments': 'الواجبات',
    'sidebar.teacher.students': 'الطلاب',
    'sidebar.teacher.comms': 'المراسلات',

    'sidebar.admin.overview': 'الرئيسية',
    'sidebar.admin.users': 'المستخدمون',
    'sidebar.admin.teachers': 'طلبات المعلمين',
    'sidebar.admin.courses': 'الدورات',
    'sidebar.admin.payments': 'المدفوعات',
    'sidebar.admin.finance': 'المالية',
    'sidebar.admin.support': 'الدعم الفني',
    'sidebar.admin.reports': 'التقارير',
    'sidebar.admin.settings': 'الإعدادات',

    // Roles
    'role.student': 'طالب',
    'role.teacher': 'معلم',
    'role.supervisor': 'مشرف',
    'role.admin': 'مدير النظام',

    // Notifications
    'notifications.title': 'الإشعارات',
    'notifications.empty': 'لا توجد إشعارات جديدة',
    'notifications.markRead': 'تحديد كمقروء',
    'notifications.unreadCount': 'إشعارات غير مقروءة',

    // App Download Modal (Student-facing only)
    'appDownload.button': 'تحميل التطبيق',
    'appDownload.title': 'تطبيق المشاهدة الآمنة',
    'appDownload.subtitle': 'متاح حالياً لأجهزة أندرويد فقط (ملف APK).',
    'appDownload.step1Title': '1. حمّل ملف التطبيق (APK)',
    'appDownload.step1Desc': 'حمّل ملف التثبيت على هاتفك الأندرويد ووافق على التثبيت.',
    'appDownload.step2Title': '2. افتح المحاضرة',
    'appDownload.step2Desc': 'عند الضغط على أي محاضرة من حسابك، سيفتح التطبيق تلقائياً لبدء المشاهدة.',
    'appDownload.step3Title': '3. حسابك مرتبط بجهازك',
    'appDownload.step3Desc': 'لأمان حسابك، يعمل التطبيق على جهازك الأندرويد المسجل.',
    'appDownload.androidApk': 'تحميل لأجهزة أندرويد (Android APK)',
    'appDownload.androidOnlyNote': 'يعمل التطبيق على هواتف وأجهزة أندرويد فقط عبر ملف APK مباشر.',
    'appDownload.version': 'الإصدار',

    // Auth Pages
    'auth.login.title': 'تسجيل الدخول',
    'auth.login.subtitle': 'أهلاً بعودتك، أدخل بياناتك للمتابعة.',
    'auth.login.email': 'البريد الإلكتروني',
    'auth.login.password': 'كلمة المرور',
    'auth.login.submit': 'دخول',
    'auth.login.forgot': 'نسيت كلمة المرور؟',
    'auth.login.noAccount': 'ليس لديك حساب؟',
    'auth.login.registerStudent': 'تسجيل كطالب',
    'auth.login.registerTeacher': 'انضمام كمعلم',

    'auth.registerStudent.title': 'إنشاء حساب طالب',
    'auth.registerStudent.subtitle': 'أنشئ حسابك للوصول إلى الدورات والمحاضرات.',
    'auth.registerStudent.name': 'الاسم الكامل',
    'auth.registerStudent.email': 'البريد الإلكتروني',
    'auth.registerStudent.password': 'كلمة المرور',
    'auth.registerStudent.phone': 'رقم الهاتف',
    'auth.registerStudent.whatsapp': 'رقم الواتساب',
    'auth.registerStudent.submit': 'إنشاء الحساب',
    'auth.registerStudent.hasAccount': 'لديك حساب بالفعل؟',

    'auth.registerTeacher.title': 'طلب انضمام معلم',
    'auth.registerTeacher.subtitle': 'أدخل بياناتك المهنية وسنقوم بمراجعة طلبك وتفعيل حسابك.',
    'auth.registerTeacher.job': 'المسمى الوظيفي',
    'auth.registerTeacher.specialty': 'التخصص',
    'auth.registerTeacher.subjects': 'المواد الدراسية',
    'auth.registerTeacher.subjectsHint': 'افصل بين المواد بفاصلة (مثال: الرياضيات، الفيزياء)',
    'auth.registerTeacher.bio': 'نبذة تعريفية',
    'auth.registerTeacher.submit': 'إرسال طلب الانضمام',
    'auth.registerTeacher.pendingTitle': 'تم استلام طلبك بنجاح',
    'auth.registerTeacher.pendingBody':
      'حسابك الآن قيد المراجعة من قبل الإدارة. سيتم إشعارك عبر البريد الإلكتروني فور تفعيل الحساب.',

    'auth.forgot.title': 'استعادة كلمة المرور',
    'auth.forgot.subtitle': 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.',
    'auth.forgot.submit': 'إرسال رابط الاستعادة',
    'auth.forgot.sentTitle': 'تحقق من بريدك الإلكتروني',
    'auth.forgot.sentBody':
      'إذا كان البريد الإلكتروني مسجلاً لدينا، فقد أرسلنا تعليمات إعادة تعيين كلمة المرور.',

    'auth.reset.title': 'تعيين كلمة مرور جديدة',
    'auth.reset.subtitle': 'أدخل كلمة المرور الجديدة لحسابك.',
    'auth.reset.newPassword': 'كلمة المرور الجديدة',
    'auth.reset.confirmPassword': 'تأكيد كلمة المرور',
    'auth.reset.submit': 'حفظ كلمة المرور',
    'auth.reset.mismatch': 'كلمتا المرور غير متطابقتين',
    'auth.reset.success': 'تم تحديث كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن.',
    'auth.reset.missingToken': 'رابط الاستعادة غير مكتمل أو منتهي الصلاحية.',

    // Status Badges
    'status.active': 'نشط',
    'status.pending': 'قيد المراجعة',
    'status.rejected': 'مرفوض',
    'status.free': 'مجاني',
    'status.suspended': 'موقوف',

    // Placeholders for Phases 6-8
    'placeholder.studentTitle': 'بوابة الطالب',
    'placeholder.studentDesc': 'ستظهر هنا دوراتك المسجلة، المحاضرات، والواجبات.',
    'placeholder.teacherTitle': 'بوابة المعلم',
    'placeholder.teacherDesc': 'ستظهر هنا دوراتك، المجموعات، ومتابعة الطلاب.',
    'placeholder.adminTitle': 'لوحة الإدارة',
    'placeholder.adminDesc': 'ستظهر هنا إدارة المستخدمين، المدفوعات، والتقارير.',
    'placeholder.catalogTitle': 'دليل الدورات',
    'placeholder.catalogDesc': 'تصفح الدورات المتاحة والأقسام التعليمية.',

    // Errors
    'error.network': 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
    'error.unauthorized': 'انتهت جلسة الدخول، يرجى تسجيل الدخول مرة أخرى.',
    'error.forbidden': 'عذراً، ليس لديك صلاحية للوصول إلى هذا القسم.',
    'error.generic': 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.',
  },
  en: {
    // Common
    'common.loading': 'Loading...',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.close': 'Close',
    'common.submit': 'Submit',
    'common.back': 'Back',
    'common.search': 'Search',
    'common.noData': 'No data available right now',
    'common.or': 'or',
    'common.required': 'Required',
    'common.optional': 'Optional',

    // Theme & Appearance
    'appearance.darkMode': 'Dark Mode',
    'appearance.lightMode': 'Light Mode',
    'appearance.fontSize': 'Font Size',
    'appearance.language': 'Language',
    'appearance.switchLang': 'العربية',

    // Public Navbar & Landing
    'nav.courses': 'Courses',
    'nav.login': 'Sign In',
    'nav.register': 'Create Account',
    'nav.logout': 'Sign Out',
    'nav.dashboard': 'Dashboard',
    'nav.home': 'Home',

    // Sidebar Navigation
    'sidebar.student.overview': 'Overview',
    'sidebar.student.courses': 'My Courses',
    'sidebar.student.catalog': 'Browse Courses',
    'sidebar.student.assignments': 'Assignments & Quizzes',
    'sidebar.student.certificates': 'Certificates',
    'sidebar.student.support': 'Support',

    'sidebar.teacher.overview': 'Overview',
    'sidebar.teacher.courses': 'My Courses',
    'sidebar.teacher.groups': 'Groups',
    'sidebar.teacher.assignments': 'Assignments',
    'sidebar.teacher.students': 'Students',
    'sidebar.teacher.comms': 'Messages',

    'sidebar.admin.overview': 'Overview',
    'sidebar.admin.users': 'Users',
    'sidebar.admin.teachers': 'Teacher Requests',
    'sidebar.admin.courses': 'Courses',
    'sidebar.admin.payments': 'Payments',
    'sidebar.admin.finance': 'Finance',
    'sidebar.admin.support': 'Support',
    'sidebar.admin.reports': 'Reports',
    'sidebar.admin.settings': 'Settings',

    // Roles
    'role.student': 'Student',
    'role.teacher': 'Teacher',
    'role.supervisor': 'Supervisor',
    'role.admin': 'Administrator',

    // Notifications
    'notifications.title': 'Notifications',
    'notifications.empty': 'No new notifications',
    'notifications.markRead': 'Mark as read',
    'notifications.unreadCount': 'Unread notifications',

    // App Download Modal
    'appDownload.button': 'Download App',
    'appDownload.title': 'Secure Viewing App',
    'appDownload.subtitle': 'Available exclusively for Android devices (APK).',
    'appDownload.step1Title': '1. Download the Android APK',
    'appDownload.step1Desc': 'Download and install the APK file on your Android device.',
    'appDownload.step2Title': '2. Open your lecture',
    'appDownload.step2Desc': 'When you select any lecture from your account, the app opens automatically.',
    'appDownload.step3Title': '3. Linked to your device',
    'appDownload.step3Desc': 'To protect your account, the app works on your registered Android device.',
    'appDownload.androidApk': 'Download for Android (APK)',
    'appDownload.androidOnlyNote': 'LNK Player is available as an Android APK only.',
    'appDownload.version': 'Version',

    // Auth Pages
    'auth.login.title': 'Sign In',
    'auth.login.subtitle': 'Welcome back. Enter your details to continue.',
    'auth.login.email': 'Email Address',
    'auth.login.password': 'Password',
    'auth.login.submit': 'Sign In',
    'auth.login.forgot': 'Forgot password?',
    'auth.login.noAccount': "Don't have an account?",
    'auth.login.registerStudent': 'Register as Student',
    'auth.login.registerTeacher': 'Apply as Teacher',

    'auth.registerStudent.title': 'Create Student Account',
    'auth.registerStudent.subtitle': 'Create your account to access courses and lectures.',
    'auth.registerStudent.name': 'Full Name',
    'auth.registerStudent.email': 'Email Address',
    'auth.registerStudent.password': 'Password',
    'auth.registerStudent.phone': 'Phone Number',
    'auth.registerStudent.whatsapp': 'WhatsApp Number',
    'auth.registerStudent.submit': 'Create Account',
    'auth.registerStudent.hasAccount': 'Already have an account?',

    'auth.registerTeacher.title': 'Teacher Application',
    'auth.registerTeacher.subtitle': 'Share your teaching profile and our team will review and activate your account.',
    'auth.registerTeacher.job': 'Job Title',
    'auth.registerTeacher.specialty': 'Specialty',
    'auth.registerTeacher.subjects': 'Subjects',
    'auth.registerTeacher.subjectsHint': 'Separate subjects with a comma (e.g. Math, Physics)',
    'auth.registerTeacher.bio': 'Short Bio',
    'auth.registerTeacher.submit': 'Submit Application',
    'auth.registerTeacher.pendingTitle': 'Application Received',
    'auth.registerTeacher.pendingBody':
      'Your account is currently under review by the administration. We will notify you by email once approved.',

    'auth.forgot.title': 'Reset Password',
    'auth.forgot.subtitle': 'Enter your email address and we will send you a link to reset your password.',
    'auth.forgot.submit': 'Send Reset Link',
    'auth.forgot.sentTitle': 'Check Your Email',
    'auth.forgot.sentBody':
      'If an account exists for that email, we have sent password reset instructions.',

    'auth.reset.title': 'Set New Password',
    'auth.reset.subtitle': 'Enter a new password for your account.',
    'auth.reset.newPassword': 'New Password',
    'auth.reset.confirmPassword': 'Confirm Password',
    'auth.reset.submit': 'Save Password',
    'auth.reset.mismatch': 'Passwords do not match',
    'auth.reset.success': 'Your password has been updated. You can now sign in.',
    'auth.reset.missingToken': 'The reset link is incomplete or has expired.',

    // Status Badges
    'status.active': 'Active',
    'status.pending': 'Pending Review',
    'status.rejected': 'Rejected',
    'status.free': 'Free',
    'status.suspended': 'Suspended',

    // Placeholders
    'placeholder.studentTitle': 'Student Portal',
    'placeholder.studentDesc': 'Your enrolled courses, lectures, and assignments will appear here.',
    'placeholder.teacherTitle': 'Teacher Portal',
    'placeholder.teacherDesc': 'Your courses, groups, and student progress will appear here.',
    'placeholder.adminTitle': 'Administration',
    'placeholder.adminDesc': 'User management, payments, and reports will appear here.',
    'placeholder.catalogTitle': 'Course Catalog',
    'placeholder.catalogDesc': 'Browse available courses and learning categories.',

    // Errors
    'error.network': 'Unable to reach the server. Please check your internet connection and try again.',
    'error.unauthorized': 'Your session has expired. Please sign in again.',
    'error.forbidden': 'Sorry, you do not have permission to view this section.',
    'error.generic': 'Something went wrong. Please try again.',
  },
} as const;

export type TranslationKey = keyof (typeof dictionary)['ar'];

interface I18nContextValue {
  lang: SupportedLanguage;
  dir: 'rtl' | 'ltr';
  setLang: (lang: SupportedLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
  taxonomy: (level: TaxonomyLevelKey, form?: 'singular' | 'plural') => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredLanguage(): SupportedLanguage {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === 'ar' || stored === 'en') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return platformConfig.defaultLanguage;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguage>(readStoredLanguage);
  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dir;
    document.body.style.fontFamily =
      lang === 'ar' ? themeConfig.typography.arabicFont : themeConfig.typography.latinFont;
  }, [lang, dir]);

  const setLang = useCallback((nextLang: SupportedLanguage) => {
    setLangState(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: SupportedLanguage = prev === 'ar' ? 'en' : 'ar';
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return dictionary[lang][key] ?? dictionary.ar[key] ?? key;
    },
    [lang]
  );

  const taxonomy = useCallback(
    (level: TaxonomyLevelKey, form: 'singular' | 'plural' = 'singular'): string => {
      return taxonomyConfig.labels[level][form][lang];
    },
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir,
      setLang,
      toggleLang,
      t,
      taxonomy,
    }),
    [lang, dir, setLang, toggleLang, t, taxonomy]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
