import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  CalendarPlus,
  Check,
  CreditCard,
  Gift,
  Plus,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useAuth } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Spinner,
  Table,
  Textarea,
} from '../../components/ui';
import type {
  AdminCouponRow,
  AdminGrantRow,
  AdminGroupRow,
  AdminPaymentRow,
  AdminSubscriptionRow,
  AdminUserRow,
} from './admin.types';

type PaymentsTab = 'payments' | 'subscriptions' | 'coupons';

export function AdminPaymentsPage() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const isAdmin = user?.role === 'admin';
  const canReviewPayments =
    isAdmin || Boolean(user?.supervisorPermissions?.canApprovePayments);

  const [activeTab, setActiveTab] = useState<PaymentsTab>('payments');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>(
    'pending'
  );
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscriptionRow[]>([]);
  const [coupons, setCoupons] = useState<AdminCouponRow[]>([]);
  const [grants, setGrants] = useState<AdminGrantRow[]>([]);
  const [groups, setGroups] = useState<AdminGroupRow[]>([]);
  const [students, setStudents] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payment Preview & Reject Modal
  const [previewPayment, setPreviewPayment] = useState<AdminPaymentRow | null>(null);
  const [rejectPayment, setRejectPayment] = useState<AdminPaymentRow | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Move Subscription Modal
  const [movingSub, setMovingSub] = useState<AdminSubscriptionRow | null>(null);
  const [targetGroupId, setTargetGroupId] = useState('');

  // Bulk Extend Modal
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendGroupId, setExtendGroupId] = useState('');
  const [extendDays, setExtendDays] = useState('7');

  // Coupon Modal
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponValue, setCouponValue] = useState('10');
  const [couponMaxUses, setCouponMaxUses] = useState('');

  // Grant Modal
  const [grantOpen, setGrantOpen] = useState(false);
  const [grantStudentId, setGrantStudentId] = useState('');
  const [grantGroupId, setGrantGroupId] = useState('');
  const [grantDays, setGrantDays] = useState('');
  const [grantNote, setGrantNote] = useState('');

  const loadData = useCallback(async () => {
    if (!canReviewPayments) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const paymentQuery =
        statusFilter === 'all' ? '/api/enrollments/payments' : `/api/enrollments/payments?status=${statusFilter}`;

      const [payRes, subRes, coupRes, grantRes, grpRes, stuRes] = await Promise.all([
        apiFetch<{ payments: AdminPaymentRow[] }>(paymentQuery, { lang }),
        apiFetch<{ subscriptions: AdminSubscriptionRow[] }>('/api/enrollments/subscriptions', {
          lang,
        }),
        apiFetch<{ coupons: AdminCouponRow[] }>('/api/enrollments/coupons', { lang }),
        apiFetch<{ grants: AdminGrantRow[] }>('/api/enrollments/grants', { lang }),
        apiFetch<{ groups: AdminGroupRow[] }>('/api/catalog/groups', { lang }).catch(() => ({
          groups: [],
        })),
        isAdmin
          ? apiFetch<{ users: AdminUserRow[] }>('/api/admin/users?role=student', { lang }).catch(
              () => ({ users: [] })
            )
          : Promise.resolve({ users: [] as AdminUserRow[] }),
      ]);

      setPayments(payRes.payments ?? []);
      setSubscriptions(subRes.subscriptions ?? []);
      setCoupons(coupRes.coupons ?? []);
      setGrants(grantRes.grants ?? []);
      setGroups(grpRes.groups ?? []);
      setStudents(stuRes.users ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل بيانات المدفوعات.'
            : 'Unable to load payments data.'
      );
    } finally {
      setLoading(false);
    }
  }, [canReviewPayments, isAdmin, lang, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApprovePayment = async (paymentId: string) => {
    setReviewBusy(true);
    try {
      await apiFetch(`/api/enrollments/payments/${paymentId}/review`, {
        method: 'POST',
        body: { action: 'approve' },
        lang,
      });
      setPreviewPayment(null);
      await loadData();
    } finally {
      setReviewBusy(false);
    }
  };

  const handleRejectPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectPayment || rejectionReason.trim().length < 2) return;
    setReviewBusy(true);
    try {
      await apiFetch(`/api/enrollments/payments/${rejectPayment.id}/review`, {
        method: 'POST',
        body: {
          action: 'reject',
          rejectionReason: rejectionReason.trim(),
        },
        lang,
      });
      setRejectPayment(null);
      setRejectionReason('');
      await loadData();
    } finally {
      setReviewBusy(false);
    }
  };

  const handleToggleSubscription = async (sub: AdminSubscriptionRow) => {
    const nextStatus = sub.status === 'active' ? 'cancelled' : 'active';
    await apiFetch(`/api/enrollments/subscriptions/${sub.id}/status`, {
      method: 'PATCH',
      body: { status: nextStatus },
      lang,
    });
    await loadData();
  };

  const handleMoveSubscription = async (e: FormEvent) => {
    e.preventDefault();
    if (!movingSub || !targetGroupId) return;
    await apiFetch(`/api/enrollments/subscriptions/${movingSub.id}/move`, {
      method: 'POST',
      body: { targetGroupId },
      lang,
    });
    setMovingSub(null);
    await loadData();
  };

  const handleBulkExtend = async (e: FormEvent) => {
    e.preventDefault();
    if (!extendGroupId) return;
    await apiFetch(`/api/enrollments/groups/${extendGroupId}/extend`, {
      method: 'POST',
      body: { days: Number(extendDays) || 7 },
      lang,
    });
    setExtendOpen(false);
    await loadData();
  };

  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/enrollments/coupons', {
      method: 'POST',
      body: {
        code: couponCode.trim().toUpperCase(),
        discountType: couponType,
        discountValue: Number(couponValue) || 10,
        maxUses: couponMaxUses ? Number(couponMaxUses) : null,
        isActive: true,
      },
      lang,
    });
    setCouponCode('');
    setCouponOpen(false);
    await loadData();
  };

  const handleDeleteCoupon = async (id: string) => {
    await apiFetch(`/api/enrollments/coupons/${id}`, { method: 'DELETE', lang });
    await loadData();
  };

  const handleCreateGrant = async (e: FormEvent) => {
    e.preventDefault();
    if (!grantStudentId || !grantGroupId) return;
    await apiFetch('/api/enrollments/grants', {
      method: 'POST',
      body: {
        studentId: grantStudentId,
        groupId: grantGroupId,
        durationDays: grantDays ? Number(grantDays) : null,
        note: grantNote.trim() || null,
      },
      lang,
    });
    setGrantOpen(false);
    setGrantNote('');
    await loadData();
  };

  const handleDeleteGrant = async (id: string) => {
    await apiFetch(`/api/enrollments/grants/${id}`, { method: 'DELETE', lang });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'المدفوعات' : 'Payments'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {lang === 'ar'
            ? 'مراجعة إيصالات الدفع، إدارة الاشتراكات، كوبونات الخصم، والمنح المجانية.'
            : 'Review payment receipts, manage subscriptions, discount coupons, and grants.'}
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-line-hairline">
        <nav className="flex gap-1 overflow-x-auto pb-px">
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'payments'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>{lang === 'ar' ? 'مراجعة المدفوعات' : 'Payments'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('subscriptions')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'subscriptions'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>{lang === 'ar' ? 'الاشتراكات' : 'Subscriptions'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coupons')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'coupons'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Ticket className="h-4 w-4" />
            <span>{lang === 'ar' ? 'الكوبونات والمنح' : 'Coupons & Grants'}</span>
          </button>
        </nav>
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
          {activeTab === 'payments' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={statusFilter === st ? 'primary' : 'secondary'}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st === 'pending'
                      ? lang === 'ar'
                        ? 'بانتظار المراجعة'
                        : 'Pending'
                      : st === 'approved'
                        ? lang === 'ar'
                          ? 'مقبولة'
                          : 'Approved'
                        : st === 'rejected'
                          ? lang === 'ar'
                            ? 'مرفوضة'
                            : 'Rejected'
                          : lang === 'ar'
                            ? 'الكل'
                            : 'All'}
                  </Button>
                ))}
              </div>

              <Table<AdminPaymentRow>
                data={payments}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: 'student',
                    header: lang === 'ar' ? 'الطالب' : 'Student',
                    render: (row) => (
                      <div className="space-y-0.5">
                        <p className="font-medium text-ink-primary">{row.studentName}</p>
                        <p className="text-xs text-ink-muted">{row.studentEmail}</p>
                        <p className="text-xs text-ink-secondary">
                          {lang === 'ar' ? 'الهاتف' : 'Phone'}: {row.studentPhone || '—'} ·{' '}
                          {lang === 'ar' ? 'واتساب' : 'WhatsApp'}: {row.studentWhatsapp || '—'}
                        </p>
                        <p className="text-[11px] text-ink-muted font-mono">
                          {lang === 'ar' ? 'معرّف الطالب' : 'ID'}: {row.studentId}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'group',
                    header: lang === 'ar' ? 'المجموعة والمبلغ' : 'Group & Amount',
                    render: (row) => (
                      <div>
                        <p className="text-sm text-ink-primary">{row.groupTitle}</p>
                        <p className="text-xs text-ink-muted">
                          {row.amount} {lang === 'ar' ? 'ج.م' : 'EGP'} ·{' '}
                          {row.method === 'vodafone_cash' ? 'Vodafone Cash' : 'InstaPay'} (
                          {row.senderNumber})
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: lang === 'ar' ? 'الحالة' : 'Status',
                    render: (row) => (
                      <div>
                        <Badge
                          variant={
                            row.status === 'approved'
                              ? 'active'
                              : row.status === 'rejected'
                                ? 'rejected'
                                : 'pending'
                          }
                        >
                          {row.status === 'approved'
                            ? lang === 'ar'
                              ? 'مقبول'
                              : 'Approved'
                            : row.status === 'rejected'
                              ? lang === 'ar'
                                ? 'مرفوض'
                                : 'Rejected'
                              : lang === 'ar'
                                ? 'قيد المراجعة'
                                : 'Pending'}
                        </Badge>
                        {row.rejectionReason && (
                          <p className="mt-1 text-xs text-danger">{row.rejectionReason}</p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'actions',
                    header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                    className: 'text-end',
                    render: (row) => (
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setPreviewPayment(row)}
                        >
                          {lang === 'ar' ? 'عرض الإيصال' : 'Receipt'}
                        </Button>
                        {row.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => void handleApprovePayment(row.id)}
                              disabled={reviewBusy}
                              icon={<Check className="h-3.5 w-3.5" />}
                            >
                              {lang === 'ar' ? 'قبول' : 'Approve'}
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setRejectionReason('');
                                setRejectPayment(row);
                              }}
                              icon={<X className="h-3.5 w-3.5" />}
                            >
                              {lang === 'ar' ? 'رفض' : 'Reject'}
                            </Button>
                          </>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          )}

          {activeTab === 'subscriptions' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setExtendGroupId(groups[0]?.id ?? '');
                    setExtendOpen(true);
                  }}
                  icon={<CalendarPlus className="h-4 w-4" />}
                >
                  {lang === 'ar' ? 'تمديد جماعي لمجموعة' : 'Bulk Extend Group'}
                </Button>
              </div>

              <Table<AdminSubscriptionRow>
                data={subscriptions}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: 'student',
                    header: lang === 'ar' ? 'الطالب' : 'Student',
                    render: (row) => (
                      <div>
                        <p className="font-medium text-ink-primary">{row.studentName}</p>
                        <p className="text-xs text-ink-muted">{row.studentEmail}</p>
                      </div>
                    ),
                  },
                  {
                    key: 'group',
                    header: lang === 'ar' ? 'المجموعة' : 'Group',
                    render: (row) => (
                      <span className="text-sm text-ink-primary">{row.groupTitle}</span>
                    ),
                  },
                  {
                    key: 'status',
                    header: lang === 'ar' ? 'الحالة' : 'Status',
                    render: (row) => (
                      <Badge variant={row.status === 'active' ? 'active' : 'neutral'}>
                        {row.status === 'active'
                          ? lang === 'ar'
                            ? 'نشط'
                            : 'Active'
                          : row.status === 'expired'
                            ? lang === 'ar'
                              ? 'منتهي'
                              : 'Expired'
                            : lang === 'ar'
                              ? 'ملغي'
                              : 'Cancelled'}
                      </Badge>
                    ),
                  },
                  {
                    key: 'actions',
                    header: lang === 'ar' ? 'الإجراءات' : 'Actions',
                    className: 'text-end',
                    render: (row) => (
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setMovingSub(row);
                            setTargetGroupId(groups[0]?.id ?? row.groupId);
                          }}
                          icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
                        >
                          {lang === 'ar' ? 'نقل لمجموعة' : 'Move'}
                        </Button>
                        <Button
                          size="sm"
                          variant={row.status === 'active' ? 'danger' : 'primary'}
                          onClick={() => void handleToggleSubscription(row)}
                        >
                          {row.status === 'active'
                            ? lang === 'ar'
                              ? 'إلغاء'
                              : 'Cancel'
                            : lang === 'ar'
                              ? 'تفعيل'
                              : 'Reactivate'}
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          )}

          {activeTab === 'coupons' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Coupons */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {lang === 'ar' ? 'كوبونات الخصم' : 'Discount Coupons'}
                  </h2>
                  <Button
                    size="sm"
                    onClick={() => setCouponOpen(true)}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    {lang === 'ar' ? 'كوبون جديد' : 'New Coupon'}
                  </Button>
                </div>

                <div className="space-y-2">
                  {coupons.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border border-line-hairline bg-subtle/40 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-ink-primary">{c.code}</span>
                        <p className="text-xs text-ink-muted">
                          {c.discountType === 'percentage'
                            ? `${c.discountValue}%`
                            : `${c.discountValue} ${lang === 'ar' ? 'ج.م' : 'EGP'}`}{' '}
                          · {lang === 'ar' ? 'الاستخدام:' : 'Used:'} {c.usedCount}
                          {c.maxUses ? `/${c.maxUses}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCoupon(c.id)}
                        className="text-ink-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Grants */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {lang === 'ar' ? 'المنح المجانية' : 'Free Grants'}
                  </h2>
                  <Button
                    size="sm"
                    onClick={() => {
                      setGrantStudentId(students[0]?.id ?? '');
                      setGrantGroupId(groups[0]?.id ?? '');
                      setGrantOpen(true);
                    }}
                    icon={<Gift className="h-3.5 w-3.5" />}
                  >
                    {lang === 'ar' ? 'منح اشتراك مجاني' : 'Grant Access'}
                  </Button>
                </div>

                <div className="space-y-2">
                  {grants.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-lg border border-line-hairline bg-subtle/40 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink-primary">
                          {students.find((s) => s.id === g.studentId)?.name || g.studentId}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {groups.find((grp) => grp.id === g.groupId)?.title || g.groupId}
                          {g.note ? ` · ${g.note}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteGrant(g.id)}
                        className="text-ink-muted hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </>
      )}

      {/* Receipt Preview Modal */}
      <Modal
        open={Boolean(previewPayment)}
        onClose={() => setPreviewPayment(null)}
        title={lang === 'ar' ? 'تفاصيل الإيصال ومراجعة الدفع' : 'Payment Receipt & Review'}
        maxWidthClass="max-w-lg"
      >
        {previewPayment && (
          <div className="space-y-4">
            <div className="rounded-xl border border-line-hairline bg-subtle/40 p-3.5 text-sm space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink-primary">{previewPayment.studentName}</p>
                  <p className="text-xs text-ink-muted">{previewPayment.studentEmail}</p>
                </div>
                <Badge
                  variant={
                    previewPayment.status === 'approved'
                      ? 'active'
                      : previewPayment.status === 'rejected'
                        ? 'rejected'
                        : 'pending'
                  }
                >
                  {previewPayment.status === 'approved'
                    ? lang === 'ar'
                      ? 'مقبول'
                      : 'Approved'
                    : previewPayment.status === 'rejected'
                      ? lang === 'ar'
                        ? 'مرفوض'
                        : 'Rejected'
                      : lang === 'ar'
                        ? 'قيد المراجعة'
                        : 'Pending'}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-ink-secondary pt-1 border-t border-line-hairline">
                <p>
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'معرّف الطالب: ' : 'Student ID: '}
                  </span>
                  <span className="font-mono text-ink-primary">{previewPayment.studentId}</span>
                </p>
                <p>
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'الهاتف: ' : 'Phone: '}
                  </span>
                  <span className="text-ink-primary">{previewPayment.studentPhone || '—'}</span>
                </p>
                <p>
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'واتساب: ' : 'WhatsApp: '}
                  </span>
                  <span className="text-ink-primary">{previewPayment.studentWhatsapp || '—'}</span>
                </p>
                <p>
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'المجموعة: ' : 'Group: '}
                  </span>
                  <span className="text-ink-primary">{previewPayment.groupTitle}</span>
                </p>
                <p>
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'المبلغ: ' : 'Amount: '}
                  </span>
                  <span className="text-ink-primary">
                    {previewPayment.amount} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </span>
                </p>
                <p>
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'الطريقة: ' : 'Method: '}
                  </span>
                  <span className="text-ink-primary">
                    {previewPayment.method === 'vodafone_cash' ? 'Vodafone Cash' : 'InstaPay'}
                  </span>
                </p>
                <p className="sm:col-span-2">
                  <span className="text-ink-muted">
                    {lang === 'ar' ? 'رقم المحوّل: ' : 'Sender Number: '}
                  </span>
                  <span className="text-ink-primary">{previewPayment.senderNumber}</span>
                </p>
              </div>
              {previewPayment.rejectionReason && (
                <p className="text-xs text-danger pt-1 border-t border-line-hairline">
                  {lang === 'ar' ? 'سبب الرفض: ' : 'Rejection Reason: '}
                  {previewPayment.rejectionReason}
                </p>
              )}
            </div>
            {previewPayment.receiptUrl ? (
              <img
                src={previewPayment.receiptUrl}
                alt="Receipt"
                className="max-h-96 w-full rounded-xl border border-line-hairline object-contain bg-subtle"
              />
            ) : (
              <p className="text-center text-xs text-ink-muted py-8">
                {lang === 'ar' ? 'صورة الإيصال غير متاحة.' : 'Receipt image unavailable.'}
              </p>
            )}
            {previewPayment.status === 'pending' && (
              <div className="flex justify-end gap-2 pt-2 border-t border-line-hairline">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    const target = previewPayment;
                    setPreviewPayment(null);
                    setRejectionReason('');
                    setRejectPayment(target);
                  }}
                  icon={<X className="h-3.5 w-3.5" />}
                >
                  {lang === 'ar' ? 'رفض' : 'Reject'}
                </Button>
                <Button
                  size="sm"
                  onClick={() => void handleApprovePayment(previewPayment.id)}
                  loading={reviewBusy}
                  icon={<Check className="h-3.5 w-3.5" />}
                >
                  {lang === 'ar' ? 'قبول' : 'Approve'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reject Payment Modal */}
      <Modal
        open={Boolean(rejectPayment)}
        onClose={() => setRejectPayment(null)}
        title={lang === 'ar' ? 'رفض الدفع' : 'Reject Payment'}
      >
        <form onSubmit={(e) => void handleRejectPayment(e)} className="space-y-4">
          <Textarea
            label={lang === 'ar' ? 'سبب الرفض (سيظهر للطالب)' : 'Rejection Reason'}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows={3}
            placeholder={
              lang === 'ar'
                ? 'مثال: صورة الإيصال غير واضحة أو المبلغ غير مكتمل...'
                : 'e.g. Receipt image is unclear or amount does not match...'
            }
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRejectPayment(null)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" variant="danger" loading={reviewBusy}>
              {lang === 'ar' ? 'تأكيد الرفض' : 'Confirm Reject'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Move Subscription Modal */}
      <Modal
        open={Boolean(movingSub)}
        onClose={() => setMovingSub(null)}
        title={lang === 'ar' ? 'نقل الطالب إلى مجموعة أخرى' : 'Move Student to Group'}
      >
        <form onSubmit={(e) => void handleMoveSubscription(e)} className="space-y-4">
          <Select
            label={lang === 'ar' ? 'المجموعة الجديدة' : 'Target Group'}
            value={targetGroupId}
            onChange={(e) => setTargetGroupId(e.target.value)}
            options={groups.map((g) => ({ value: g.id, label: g.title }))}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMovingSub(null)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'نقل' : 'Move'}</Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Extend Modal */}
      <Modal
        open={extendOpen}
        onClose={() => setExtendOpen(false)}
        title={lang === 'ar' ? 'تمديد اشتراكات مجموعة' : 'Bulk Extend Group'}
      >
        <form onSubmit={(e) => void handleBulkExtend(e)} className="space-y-4">
          <Select
            label={lang === 'ar' ? 'المجموعة' : 'Group'}
            value={extendGroupId}
            onChange={(e) => setExtendGroupId(e.target.value)}
            options={groups.map((g) => ({ value: g.id, label: g.title }))}
          />
          <Input
            label={lang === 'ar' ? 'عدد الأيام الإضافية' : 'Extra Days'}
            type="number"
            min={1}
            value={extendDays}
            onChange={(e) => setExtendDays(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExtendOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'تمديد' : 'Extend'}</Button>
          </div>
        </form>
      </Modal>

      {/* Create Coupon Modal */}
      <Modal
        open={couponOpen}
        onClose={() => setCouponOpen(false)}
        title={lang === 'ar' ? 'كوبون خصم جديد' : 'New Discount Coupon'}
      >
        <form onSubmit={(e) => void handleCreateCoupon(e)} className="space-y-4">
          <Input
            label={lang === 'ar' ? 'كود الخصم' : 'Coupon Code'}
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            placeholder="WELCOME20"
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label={lang === 'ar' ? 'نوع الخصم' : 'Type'}
              value={couponType}
              onChange={(e) =>
                setCouponType(e.target.value as 'percentage' | 'fixed')
              }
              options={[
                { value: 'percentage', label: lang === 'ar' ? 'نسبة مئوية %' : 'Percentage %' },
                { value: 'fixed', label: lang === 'ar' ? 'مبلغ ثابت' : 'Fixed Amount' },
              ]}
            />
            <Input
              label={lang === 'ar' ? 'القيمة' : 'Value'}
              type="number"
              min={1}
              value={couponValue}
              onChange={(e) => setCouponValue(e.target.value)}
              required
            />
          </div>
          <Input
            label={lang === 'ar' ? 'الحد الأقصى للاستخدام (اختياري)' : 'Max Uses (optional)'}
            type="number"
            min={1}
            value={couponMaxUses}
            onChange={(e) => setCouponMaxUses(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCouponOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'حفظ' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      {/* Create Grant Modal */}
      <Modal
        open={grantOpen}
        onClose={() => setGrantOpen(false)}
        title={lang === 'ar' ? 'منح اشتراك مجاني' : 'Grant Free Access'}
      >
        <form onSubmit={(e) => void handleCreateGrant(e)} className="space-y-4">
          <Select
            label={lang === 'ar' ? 'الطالب' : 'Student'}
            value={grantStudentId}
            onChange={(e) => setGrantStudentId(e.target.value)}
            options={students.map((s) => ({
              value: s.id,
              label: `${s.name} (${s.email})`,
            }))}
          />
          <Select
            label={lang === 'ar' ? 'المجموعة' : 'Group'}
            value={grantGroupId}
            onChange={(e) => setGrantGroupId(e.target.value)}
            options={groups.map((g) => ({ value: g.id, label: g.title }))}
          />
          <Input
            label={lang === 'ar' ? 'المدة بالأيام (اختياري)' : 'Duration in Days (optional)'}
            type="number"
            min={1}
            value={grantDays}
            onChange={(e) => setGrantDays(e.target.value)}
          />
          <Input
            label={lang === 'ar' ? 'ملاحظة (اختياري)' : 'Note (optional)'}
            value={grantNote}
            onChange={(e) => setGrantNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setGrantOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'منح الاشتراك' : 'Grant'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
