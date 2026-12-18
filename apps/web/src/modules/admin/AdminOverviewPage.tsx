import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  CreditCard,
  HelpCircle,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useAuth } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import { Badge, Card, EmptyState, Spinner } from '../../components/ui';
import type { AdminOverviewData } from './admin.types';

export function AdminOverviewPage() {
  const { user } = useAuth();
  const { lang } = useI18n();

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!user || (user.role !== 'admin' && user.role !== 'supervisor')) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview', { lang });
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل نظرة عامة.'
            : 'Unable to load overview.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang, user]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';
  const perms = user?.supervisorPermissions;

  const shortcuts = [
    ...(isAdmin || perms?.canApprovePayments
      ? [
          {
            to: '/admin/payments',
            label: lang === 'ar' ? 'مراجعة المدفوعات' : 'Review Payments',
            icon: CreditCard,
          },
        ]
      : []),
    ...(isAdmin || perms?.canManageUsers
      ? [
          {
            to: '/admin/users',
            label: lang === 'ar' ? 'إدارة المستخدمين' : 'Manage Users',
            icon: Users,
          },
        ]
      : []),
    ...(isAdmin || perms?.canManageContent
      ? [
          {
            to: '/admin/courses',
            label: lang === 'ar' ? 'المجموعات والمحتوى' : 'Courses & Groups',
            icon: BookOpen,
          },
        ]
      : []),
    ...(isAdmin || perms?.canHandleSupport
      ? [
          {
            to: '/admin/support',
            label: lang === 'ar' ? 'الدعم الفني' : 'Support',
            icon: HelpCircle,
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            to: '/admin/finance',
            label: lang === 'ar' ? 'المالية' : 'Finance',
            icon: Wallet,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'نظرة عامة' : 'Overview'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {lang === 'ar'
            ? 'ملخص حالة المنصة والطلبات المعلقة وآخر النشاطات.'
            : 'Summary of platform status, pending requests, and recent activity.'}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'الطلاب النشطون' : 'Active Students'}
            </span>
            <Users className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {data?.counts.activeStudents ?? 0}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'مدفوعات بانتظار المراجعة' : 'Pending Payments'}
            </span>
            <CreditCard className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {data?.counts.pendingPayments ?? 0}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'طلبات معلمين معلقة' : 'Pending Teachers'}
            </span>
            <UserCheck className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {data?.counts.pendingTeachers ?? 0}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'تذاكر دعم مفتوحة' : 'Open Support Tickets'}
            </span>
            <HelpCircle className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {data?.counts.openTickets ?? 0}
          </p>
        </Card>
      </div>

      {/* Quick Shortcuts */}
      {shortcuts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ink-primary">
            {lang === 'ar' ? 'اختصارات سريعة' : 'Quick Actions'}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to}>
                  <Card className="h-full transition-colors hover:border-accent/50">
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-accent" />
                      <span className="text-sm font-medium text-ink-primary">
                        {item.label}
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Activity Feed */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-ink-primary">
          {lang === 'ar' ? 'آخر النشاطات' : 'Recent Activity'}
        </h2>
        {!data?.recentLogs.length ? (
          <EmptyState
            icon={<Activity className="h-6 w-6" />}
            title={lang === 'ar' ? 'لا يوجد نشاط مسجل بعد' : 'No activity recorded yet'}
          />
        ) : (
          <Card padded={false}>
            <div className="divide-y divide-line-hairline">
              {data.recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink-primary">{log.summary}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {new Date(log.createdAt).toLocaleString(
                        lang === 'ar' ? 'ar-EG' : 'en-US'
                      )}
                    </p>
                  </div>
                  <Badge variant="neutral">{log.category}</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
