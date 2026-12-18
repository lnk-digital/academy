import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CreditCard, HelpCircle, RefreshCw } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, EmptyState, Spinner } from '../../components/ui';
import type { MyEnrollmentsResponse, StudentPayment, StudentSubscription } from './student.types';

function getSubBadgeVariant(status: StudentSubscription['status']) {
  if (status === 'active') return 'active' as const;
  if (status === 'expired') return 'pending' as const;
  return 'rejected' as const;
}

function getPaymentBadgeVariant(status: StudentPayment['status']) {
  if (status === 'approved') return 'active' as const;
  if (status === 'pending') return 'pending' as const;
  return 'rejected' as const;
}

export function MySubscriptionsPage() {
  const { lang } = useI18n();
  const [data, setData] = useState<MyEnrollmentsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    apiFetch<MyEnrollmentsResponse>('/api/enrollments/my', { lang })
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : lang === 'ar'
                ? 'تعذر تحميل الاشتراكات.'
                : 'Unable to load subscriptions.'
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
        icon={<CreditCard className="h-5 w-5" />}
        title={error ?? (lang === 'ar' ? 'تعذر التحميل' : 'Failed to load')}
      />
    );
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'اشتراكاتي والمدفوعات' : 'My Subscriptions & Payments'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {lang === 'ar'
            ? 'عرض حالة اشتراكاتك وسجل إيصالات الدفع المرسلة.'
            : 'View your subscription statuses and submitted payment receipts.'}
        </p>
      </div>

      {/* Subscriptions Section */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink-primary">
          {lang === 'ar' ? 'الاشتراكات' : 'Subscriptions'}
        </h2>
        {data.subscriptions.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title={lang === 'ar' ? 'لا توجد اشتراكات مسجلة' : 'No subscriptions found'}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.subscriptions.map((sub) => (
              <Card key={sub.id} className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-muted">
                      {lang === 'ar' ? sub.courseTitleAr : sub.courseTitleEn}
                    </p>
                    <h3 className="text-base font-semibold text-ink-primary">{sub.groupTitle}</h3>
                  </div>
                  <Badge variant={getSubBadgeVariant(sub.status)}>
                    {sub.status === 'active'
                      ? lang === 'ar'
                        ? 'نشط'
                        : 'Active'
                      : sub.status === 'expired'
                        ? lang === 'ar'
                          ? 'منتهي'
                          : 'Expired'
                        : lang === 'ar'
                          ? 'ملغي'
                          : 'Cancelled'}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary border-t border-line-hairline pt-3">
                  <span>
                    {sub.expiresAt
                      ? `${lang === 'ar' ? 'ينتهي في' : 'Expires'}: ${new Date(
                          sub.expiresAt
                        ).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}`
                      : lang === 'ar'
                        ? 'اشتراك مفتوح المدة'
                        : 'Lifetime access'}
                  </span>
                  {sub.status === 'active' ? (
                    <Link
                      to={`/student/groups/${sub.groupId}`}
                      className="font-medium text-accent hover:underline"
                    >
                      {lang === 'ar' ? 'دخول المجموعة' : 'Open Group'}
                    </Link>
                  ) : (
                    <Link
                      to={`/student/checkout/${sub.groupId}`}
                      className="font-medium text-accent hover:underline"
                    >
                      {lang === 'ar' ? 'تجديد الاشتراك' : 'Renew'}
                    </Link>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Payments History Section */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink-primary">
          {lang === 'ar' ? 'سجل المدفوعات' : 'Payment History'}
        </h2>
        {data.payments.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-5 w-5" />}
            title={lang === 'ar' ? 'لا توجد مدفوعات مسجلة' : 'No payments submitted'}
          />
        ) : (
          <div className="space-y-4">
            {data.payments.map((payment) => (
              <Card key={payment.id} className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-ink-primary">
                      {payment.groupTitle}
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {payment.amount} {lang === 'ar' ? 'ج.م' : 'EGP'} —{' '}
                      {payment.method === 'vodafone_cash'
                        ? lang === 'ar'
                          ? 'فودافون كاش'
                          : 'Vodafone Cash'
                        : lang === 'ar'
                          ? 'إنستا باي'
                          : 'InstaPay'}{' '}
                      ({payment.senderNumber})
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-ink-muted">
                      {new Date(payment.createdAt).toLocaleDateString(
                        lang === 'ar' ? 'ar-EG' : 'en-US'
                      )}
                    </span>
                    <Badge variant={getPaymentBadgeVariant(payment.status)}>
                      {payment.status === 'approved'
                        ? lang === 'ar'
                          ? 'مقبول'
                          : 'Approved'
                        : payment.status === 'pending'
                          ? lang === 'ar'
                            ? 'قيد المراجعة'
                            : 'Pending Review'
                          : lang === 'ar'
                            ? 'مرفوض'
                            : 'Rejected'}
                    </Badge>
                  </div>
                </div>

                {payment.status === 'rejected' && (
                  <div className="rounded-lg border border-line-hairline bg-subtle/60 p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[var(--status-danger)] mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-ink-primary">
                          {lang === 'ar' ? 'سبب الرفض:' : 'Rejection Reason:'}
                        </p>
                        <p className="text-sm text-ink-secondary">
                          {payment.rejectionReason ||
                            (lang === 'ar'
                              ? 'يرجى مراجعة بيانات الإيصال وإعادة الإرسال.'
                              : 'Please verify your receipt details and resubmit.')}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link to={`/student/checkout/${payment.groupId}`}>
                        <Button size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />}>
                          {lang === 'ar' ? 'إعادة رفع الإيصال' : 'Re-upload Receipt'}
                        </Button>
                      </Link>
                      <Link to="/student/support">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<HelpCircle className="h-3.5 w-3.5" />}
                        >
                          {lang === 'ar' ? 'تواصل مع الدعم' : 'Contact Support'}
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
