import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CreditCard,
  FileText,
  PlayCircle,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, EmptyState, Spinner } from '../../components/ui';
import type {
  GroupProgressResponse,
  MyEnrollmentsResponse,
  StudentSubscription,
} from './student.types';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

function isExpiringSoon(sub: StudentSubscription): boolean {
  if (sub.status !== 'active' || !sub.expiresAt) return false;
  const expiresMs = new Date(sub.expiresAt).getTime();
  const diff = expiresMs - Date.now();
  return diff > 0 && diff <= THREE_DAYS_MS;
}

export function StudentDashboardPage() {
  const { lang, dir } = useI18n();
  const [data, setData] = useState<MyEnrollmentsResponse | null>(null);
  const [progressByGroup, setProgressByGroup] = useState<Record<string, GroupProgressResponse>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);

    apiFetch<MyEnrollmentsResponse>('/api/enrollments/my', { lang })
      .then(async (res) => {
        if (!active) return;
        setData(res);
        setError(null);

        const activeSubs = res.subscriptions.filter((s) => s.status === 'active');
        const entries = await Promise.all(
          activeSubs.map(async (sub) => {
            try {
              const prog = await apiFetch<GroupProgressResponse>(
                `/api/assessments/groups/${sub.groupId}/progress`,
                { lang }
              );
              return [sub.groupId, prog] as const;
            } catch {
              return null;
            }
          })
        );

        if (active) {
          const map: Record<string, GroupProgressResponse> = {};
          for (const entry of entries) {
            if (entry) map[entry[0]] = entry[1];
          }
          setProgressByGroup(map);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : lang === 'ar'
                ? 'تعذر تحميل بيانات الطالب.'
                : 'Unable to load student dashboard.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lang]);

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title={error ?? (lang === 'ar' ? 'تعذر التحميل' : 'Failed to load')}
      />
    );
  }

  const activeSubs = data.subscriptions.filter((s) => s.status === 'active');
  const expiringSubs = activeSubs.filter(isExpiringSoon);
  const pendingPaymentsCount = data.payments.filter((p) => p.status === 'pending').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'اشتراكاتي النشطة' : 'My Active Courses'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'تابع محاضراتك، اختباراتك، ونسبة تقدمك في كل مجموعة.'
              : 'Continue your lectures, exams, and progress across your groups.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/student/subscriptions">
            <Button variant="secondary" size="sm" icon={<CreditCard className="h-4 w-4" />}>
              {lang === 'ar' ? 'سجل المدفوعات' : 'Payments'}
            </Button>
          </Link>
          <Link to="/courses">
            <Button size="sm">{lang === 'ar' ? 'تصفح الكورسات' : 'Browse Courses'}</Button>
          </Link>
        </div>
      </div>

      {/* Expiring Subscription Alert (within 3 days) */}
      {expiringSubs.length > 0 && (
        <Card className="border-accent/40 bg-accent-soft/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-accent mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink-primary">
                  {lang === 'ar'
                    ? 'تنبيه: لديك اشتراك قارب على الانتهاء'
                    : 'Notice: Subscription expiring soon'}
                </p>
                <p className="text-xs text-ink-secondary">
                  {expiringSubs
                    .map((s) => {
                      const d = s.expiresAt
                        ? new Date(s.expiresAt).toLocaleDateString(
                            lang === 'ar' ? 'ar-EG' : 'en-US'
                          )
                        : '';
                      return `${s.groupTitle} (${d})`;
                    })
                    .join(' — ')}
                </p>
              </div>
            </div>
            <Link to={`/student/checkout/${expiringSubs[0].groupId}`}>
              <Button size="sm">
                {lang === 'ar' ? 'تجديد الاشتراك' : 'Renew Now'}
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {pendingPaymentsCount > 0 && (
        <Card className="bg-subtle/60">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-secondary">
              {lang === 'ar'
                ? `لديك ${pendingPaymentsCount} طلب دفع قيد المراجعة حالياً.`
                : `You have ${pendingPaymentsCount} payment(s) currently under review.`}
            </p>
            <Link
              to="/student/subscriptions"
              className="text-sm font-medium text-accent hover:underline"
            >
              {lang === 'ar' ? 'عرض التفاصيل' : 'View details'}
            </Link>
          </div>
        </Card>
      )}

      {/* Active Groups */}
      {activeSubs.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={lang === 'ar' ? 'لا توجد اشتراكات نشطة حالياً' : 'No active enrollments yet'}
          description={
            lang === 'ar'
              ? 'استكشف الكورسات المتاحة واشترك في المجموعة المناسبة لك.'
              : 'Explore available courses and enroll in a study group.'
          }
          action={
            <Link to="/courses">
              <Button>{lang === 'ar' ? 'استكشاف الكورسات' : 'Explore Courses'}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {activeSubs.map((sub) => {
            const prog = progressByGroup[sub.groupId];
            const pct = prog?.completionPercentage ?? 0;
            const courseTitle = lang === 'ar' ? sub.courseTitleAr : sub.courseTitleEn;

            return (
              <Card key={sub.id} className="flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-medium text-ink-muted truncate">{courseTitle}</p>
                      <h2 className="text-lg font-semibold text-ink-primary truncate">
                        {sub.groupTitle}
                      </h2>
                    </div>
                    <Badge variant="active">
                      {lang === 'ar' ? 'نشط' : 'Active'}
                    </Badge>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs text-ink-secondary">
                      <span>{lang === 'ar' ? 'نسبة الإنجاز' : 'Progress'}</span>
                      <span className="font-medium text-ink-primary">
                        {prog
                          ? `${prog.watchedCount}/${prog.totalLectures} (${pct}%)`
                          : `${pct}%`}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>

                  {sub.expiresAt && (
                    <p className="text-xs text-ink-muted">
                      {lang === 'ar' ? 'تاريخ الانتهاء:' : 'Expires:'}{' '}
                      {new Date(sub.expiresAt).toLocaleDateString(
                        lang === 'ar' ? 'ar-EG' : 'en-US',
                        { year: 'numeric', month: 'short', day: 'numeric' }
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-hairline pt-4">
                  <Link to={`/student/groups/${sub.groupId}`}>
                    <Button size="sm" icon={<PlayCircle className="h-4 w-4" />}>
                      {lang === 'ar' ? 'المحاضرات والاختبارات' : 'Lectures & Exams'}
                    </Button>
                  </Link>
                  <Link
                    to={`/student/groups/${sub.groupId}#exams`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-accent"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'الاختبارات' : 'Exams'}</span>
                    <ArrowIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
