import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useAuth } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, EmptyState, Spinner } from '../../components/ui';
import type { AuditLogItem, OperationalReportData } from './admin.types';

export function AdminReportsPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isAdmin = user?.role === 'admin';

  const [period, setPeriod] = useState<'daily' | 'weekly'>('daily');
  const [report, setReport] = useState<OperationalReportData | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (!isAdmin) {
      setReport(null);
      setLogs([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const catParam = category ? `&category=${category}` : '';
      const [repRes, logRes] = await Promise.all([
        apiFetch<OperationalReportData>(`/api/admin/reports?period=${period}`, { lang }),
        apiFetch<{ logs: AuditLogItem[] }>(
          `/api/admin/audit-logs?page=${page}&limit=20${catParam}`,
          { lang }
        ),
      ]);
      setReport(repRes);
      setLogs(logRes.logs ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل التقارير.'
            : 'Unable to load reports.'
      );
    } finally {
      setLoading(false);
    }
  }, [category, isAdmin, lang, page, period]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'التقارير' : 'Reports'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'ملخص الأداء التشغيلي اليومي والأسبوعي وسجل النشاط الكامل.'
              : 'Daily/weekly operational summary and full activity log.'}
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={period === 'daily' ? 'primary' : 'secondary'}
            onClick={() => setPeriod('daily')}
          >
            {lang === 'ar' ? 'تقرير يومي' : 'Daily Report'}
          </Button>
          <Button
            size="sm"
            variant={period === 'weekly' ? 'primary' : 'secondary'}
            onClick={() => setPeriod('weekly')}
          >
            {lang === 'ar' ? 'تقرير أسبوعي' : 'Weekly Report'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {report && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'الطلاب الجدد' : 'New Students'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-ink-primary">
                    {report.newStudentsCount}
                  </p>
                </Card>
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'الإيرادات المعتمدة' : 'Approved Revenue'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-ink-primary">
                    {report.revenue} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </Card>
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'مدفوعات معلقة' : 'Pending Payments'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-accent">
                    {report.pendingPaymentsCount}
                  </p>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Inactive Students */}
                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-accent" />
                      <span>
                        {lang === 'ar'
                          ? `طلاب غير نشطين (${report.inactiveStudentDays} يوم)`
                          : `Inactive Students (${report.inactiveStudentDays}d)`}
                      </span>
                    </h2>
                    <Badge variant="neutral">{report.inactiveStudents.length}</Badge>
                  </div>
                  {report.inactiveStudents.length === 0 ? (
                    <p className="text-xs text-ink-muted">
                      {lang === 'ar' ? 'لا يوجد طلاب غير نشطين.' : 'No inactive students.'}
                    </p>
                  ) : (
                    <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                      {report.inactiveStudents.map((s) => (
                        <div
                          key={s.studentId}
                          className="flex justify-between rounded-lg bg-subtle/40 px-3 py-2"
                        >
                          <span className="font-medium text-ink-primary">{s.name}</span>
                          <span className="text-ink-muted">{s.email}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Idle Groups */}
                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-accent" />
                      <span>
                        {lang === 'ar'
                          ? `مجموعات بدون محاضرات حديثة (${report.idleGroupDays} يوم)`
                          : `Idle Groups (${report.idleGroupDays}d)`}
                      </span>
                    </h2>
                    <Badge variant="neutral">{report.idleGroups.length}</Badge>
                  </div>
                  {report.idleGroups.length === 0 ? (
                    <p className="text-xs text-ink-muted">
                      {lang === 'ar' ? 'جميع المجموعات نشطة.' : 'All groups are active.'}
                    </p>
                  ) : (
                    <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                      {report.idleGroups.map((g) => (
                        <div
                          key={g.id}
                          className="rounded-lg bg-subtle/40 px-3 py-2 font-medium text-ink-primary"
                        >
                          {g.title}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {/* Manual Roster Changes by Teachers */}
              {report.teacherRosterChanges.length > 0 && (
                <Card className="space-y-3">
                  <h2 className="text-sm font-semibold text-ink-primary">
                    {lang === 'ar'
                      ? 'تغييرات قوائم الطلاب بواسطة المعلمين'
                      : 'Teacher Roster Changes'}
                  </h2>
                  <div className="space-y-2 text-sm">
                    {report.teacherRosterChanges.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-subtle/40 px-3.5 py-2"
                      >
                        <span className="text-ink-primary">{item.summary}</span>
                        <span className="text-xs text-ink-muted">
                          {new Date(item.createdAt).toLocaleString(
                            lang === 'ar' ? 'ar-EG' : 'en-US'
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* Paginated Audit Logs */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-ink-primary">
                {lang === 'ar' ? 'سجل النشاط' : 'Activity Log'}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(['', 'enrollment', 'payment', 'user', 'content', 'system'] as const).map(
                  (cat) => (
                    <Button
                      key={cat || 'all'}
                      size="sm"
                      variant={category === cat ? 'primary' : 'secondary'}
                      onClick={() => {
                        setPage(1);
                        setCategory(cat);
                      }}
                    >
                      {cat === ''
                        ? lang === 'ar'
                          ? 'الكل'
                          : 'All'
                        : cat}
                    </Button>
                  )
                )}
              </div>
            </div>

            {logs.length === 0 ? (
              <EmptyState
                icon={<Activity className="h-6 w-6" />}
                title={lang === 'ar' ? 'لا توجد سجلات' : 'No logs found'}
              />
            ) : (
              <Card padded={false}>
                <div className="divide-y divide-line-hairline">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                    >
                      <div>
                        <p className="text-sm text-ink-primary">{log.summary}</p>
                        <p className="text-xs text-ink-muted">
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

            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                icon={
                  lang === 'ar' ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronLeft className="h-4 w-4" />
                  )
                }
              >
                {lang === 'ar' ? 'السابق' : 'Prev'}
              </Button>
              <span className="text-xs text-ink-muted">{page}</span>
              <Button
                size="sm"
                variant="secondary"
                disabled={logs.length < 20}
                onClick={() => setPage((p) => p + 1)}
              >
                {lang === 'ar' ? 'التالي' : 'Next'}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
