import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Calculator,
  Check,
  DatabaseBackup,
  Download,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { API_BASE_URL, apiFetch, ApiError, getAuthToken, IS_STATIC_MODE } from '../../core/api';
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
} from '../../components/ui';
import type {
  AdminGroupRow,
  AdminUserRow,
  BackupRow,
  ExpenseRow,
  FinanceSummaryData,
  PayoutRow,
  PayoutRuleRow,
} from './admin.types';

type FinanceTab = 'summary' | 'payouts' | 'expenses' | 'backups';

export function AdminFinancePage() {
  const { lang } = useI18n();

  const [activeTab, setActiveTab] = useState<FinanceTab>('summary');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [summary, setSummary] = useState<FinanceSummaryData>({
    totalRevenue: 0,
    totalPayouts: 0,
    totalExpenses: 0,
    netProfit: 0,
    paymentsCount: 0,
  });
  const [rules, setRules] = useState<PayoutRuleRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [backups, setBackups] = useState<BackupRow[]>([]);
  const [teachers, setTeachers] = useState<AdminUserRow[]>([]);
  const [groups, setGroups] = useState<AdminGroupRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payout Rule Modal
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleTeacherId, setRuleTeacherId] = useState('');
  const [ruleGroupId, setRuleGroupId] = useState('');
  const [ruleType, setRuleType] = useState<'percentage' | 'per_student' | 'per_lecture'>(
    'percentage'
  );
  const [ruleValue, setRuleValue] = useState('50');

  // Calculate Payouts Modal
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcStart, setCalcStart] = useState('');
  const [calcEnd, setCalcEnd] = useState('');

  // Adjust Payout Modal
  const [adjustPayout, setAdjustPayout] = useState<PayoutRow | null>(null);
  const [manualAdj, setManualAdj] = useState('0');
  const [adjNote, setAdjNote] = useState('');

  // Expense Modal
  const [expOpen, setExpOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expNote, setExpNote] = useState('');

  // Interactive Scenario Calculator (client-side)
  const [simStudents, setSimStudents] = useState('50');
  const [simPrice, setSimPrice] = useState('300');
  const [simTeacherPct, setSimTeacherPct] = useState('50');
  const [simFixedCost, setSimFixedCost] = useState('2500');

  const [backupBusy, setBackupBusy] = useState(false);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('from', String(new Date(fromDate).getTime()));
      if (toDate) params.set('to', String(new Date(toDate).getTime()));
      const query = params.toString() ? `?${params.toString()}` : '';

      const [sumRes, ruleRes, payRes, expRes, bkpRes, teacherRes, grpRes] =
        await Promise.all([
          apiFetch<FinanceSummaryData>(`/api/finance/summary${query}`, { lang }),
          apiFetch<{ rules: PayoutRuleRow[] }>('/api/finance/payout-rules', { lang }),
          apiFetch<{ payouts: PayoutRow[] }>('/api/finance/payouts', { lang }),
          apiFetch<{ expenses: ExpenseRow[] }>('/api/finance/expenses', { lang }),
          apiFetch<{ backups: BackupRow[] }>('/api/finance/backups', { lang }),
          apiFetch<{ users: AdminUserRow[] }>('/api/admin/users?role=teacher', { lang }),
          apiFetch<{ groups: AdminGroupRow[] }>('/api/catalog/groups', { lang }),
        ]);

      setSummary(sumRes);
      setRules(ruleRes.rules ?? []);
      setPayouts(payRes.payouts ?? []);
      setExpenses(expRes.expenses ?? []);
      setBackups(bkpRes.backups ?? []);
      setTeachers(teacherRes.users ?? []);
      setGroups(grpRes.groups ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل البيانات المالية.'
            : 'Unable to load finance data.'
      );
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, lang]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleCreateRule = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/finance/payout-rules', {
      method: 'POST',
      body: {
        teacherId: ruleTeacherId,
        groupId: ruleGroupId || null,
        ruleType,
        value: Number(ruleValue) || 0,
      },
      lang,
    });
    setRuleOpen(false);
    await loadFinance();
  };

  const handleDeleteRule = async (id: string) => {
    await apiFetch(`/api/finance/payout-rules/${id}`, { method: 'DELETE', lang });
    await loadFinance();
  };

  const handleCalculatePayouts = async (e: FormEvent) => {
    e.preventDefault();
    if (!calcStart || !calcEnd) return;
    await apiFetch('/api/finance/payouts/calculate', {
      method: 'POST',
      body: {
        periodStart: new Date(calcStart).getTime(),
        periodEnd: new Date(calcEnd).getTime(),
      },
      lang,
    });
    setCalcOpen(false);
    await loadFinance();
  };

  const handleMarkPaid = async (payout: PayoutRow) => {
    await apiFetch(`/api/finance/payouts/${payout.id}`, {
      method: 'PATCH',
      body: { status: payout.status === 'paid' ? 'pending' : 'paid' },
      lang,
    });
    await loadFinance();
  };

  const handleSaveAdjustment = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustPayout) return;
    await apiFetch(`/api/finance/payouts/${adjustPayout.id}`, {
      method: 'PATCH',
      body: {
        manualAdjustment: Number(manualAdj) || 0,
        adjustmentNote: adjNote.trim() || null,
      },
      lang,
    });
    setAdjustPayout(null);
    await loadFinance();
  };

  const handleCreateExpense = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/finance/expenses', {
      method: 'POST',
      body: {
        title: expTitle.trim(),
        category: expCategory.trim() || (lang === 'ar' ? 'عام' : 'General'),
        amount: Number(expAmount) || 0,
        expenseDate: new Date(expDate).getTime(),
        note: expNote.trim() || null,
      },
      lang,
    });
    setExpTitle('');
    setExpAmount('');
    setExpNote('');
    setExpOpen(false);
    await loadFinance();
  };

  const handleDeleteExpense = async (id: string) => {
    await apiFetch(`/api/finance/expenses/${id}`, { method: 'DELETE', lang });
    await loadFinance();
  };

  const handleCsvExport = async (type: 'students' | 'payments' | 'expenses') => {
    let blob: Blob;
    if (IS_STATIC_MODE) {
      const { exportStaticCsv } = await import('../../core/mock-api');
      blob = new Blob([exportStaticCsv(type)], { type: 'text/csv;charset=utf-8;' });
    } else {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/api/finance/export/${type}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      blob = await res.blob();
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateBackup = async () => {
    setBackupBusy(true);
    try {
      await apiFetch('/api/finance/backups', { method: 'POST', body: {}, lang });
      await loadFinance();
    } finally {
      setBackupBusy(false);
    }
  };

  // Scenario Calculator derived values
  const grossSim = (Number(simStudents) || 0) * (Number(simPrice) || 0);
  const teacherSim = Math.round((grossSim * (Number(simTeacherPct) || 0)) / 100);
  const netSim = grossSim - teacherSim - (Number(simFixedCost) || 0);
  const marginSim = grossSim > 0 ? Math.round((netSim / grossSim) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'المالية' : 'Finance'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {lang === 'ar'
            ? 'ملخص الإيرادات، مستحقات المعلمين، المصروفات، التصدير، والنسخ الاحتياطي.'
            : 'Revenue summary, teacher payouts, expenses, CSV exports, and backups.'}
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-line-hairline">
        <nav className="flex gap-1 overflow-x-auto pb-px">
          {(
            [
              { id: 'summary', label: lang === 'ar' ? 'الملخص' : 'Summary' },
              {
                id: 'payouts',
                label: lang === 'ar' ? 'مستحقات المعلمين' : 'Teacher Payouts',
              },
              {
                id: 'expenses',
                label: lang === 'ar' ? 'المصروفات وحاسبة الأرباح' : 'Expenses & Planner',
              },
              {
                id: 'backups',
                label: lang === 'ar' ? 'التصدير والنسخ الاحتياطي' : 'Exports & Backups',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center border-b-2 px-4 py-2.5 text-sm font-medium ${
                activeTab === tab.id
                  ? 'border-accent text-accent'
                  : 'border-transparent text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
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
          {activeTab === 'summary' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end gap-3">
                <Input
                  label={lang === 'ar' ? 'من تاريخ' : 'From'}
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
                <Input
                  label={lang === 'ar' ? 'إلى تاريخ' : 'To'}
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-ink-primary">
                    {summary.totalRevenue} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </Card>
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'مستحقات المعلمين' : 'Teacher Payouts'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-ink-primary">
                    {summary.totalPayouts} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </Card>
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'المصروفات' : 'Expenses'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-ink-primary">
                    {summary.totalExpenses} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </Card>
                <Card>
                  <span className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'صافي الربح' : 'Net Profit'}
                  </span>
                  <p className="mt-2 text-2xl font-semibold text-accent">
                    {summary.netProfit} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'payouts' && (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setRuleTeacherId(teachers[0]?.id ?? '');
                    setRuleGroupId('');
                    setRuleOpen(true);
                  }}
                  icon={<Plus className="h-4 w-4" />}
                >
                  {lang === 'ar' ? 'قاعدة صرف جديدة' : 'New Payout Rule'}
                </Button>
                <Button
                  onClick={() => setCalcOpen(true)}
                  icon={<Wallet className="h-4 w-4" />}
                >
                  {lang === 'ar' ? 'احتساب المستحقات لفترة' : 'Calculate Payouts'}
                </Button>
              </div>

              {rules.length > 0 && (
                <Card className="space-y-3">
                  <h2 className="text-sm font-semibold text-ink-primary">
                    {lang === 'ar' ? 'قواعد الصرف المعتمدة' : 'Payout Rules'}
                  </h2>
                  <div className="space-y-2">
                    {rules.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-lg border border-line-hairline bg-subtle/40 px-3.5 py-2 text-sm"
                      >
                        <span>
                          {teachers.find((t) => t.id === r.teacherId)?.name || r.teacherId} —{' '}
                          {r.ruleType === 'percentage'
                            ? `${r.value}%`
                            : `${r.value} ${lang === 'ar' ? 'ج.م' : 'EGP'} (${r.ruleType})`}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteRule(r.id)}
                          className="text-ink-muted hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Table<PayoutRow>
                data={payouts}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: 'teacher',
                    header: lang === 'ar' ? 'المعلم' : 'Teacher',
                    render: (row) => (
                      <span className="font-medium">
                        {teachers.find((t) => t.id === row.teacherId)?.name || row.teacherId}
                      </span>
                    ),
                  },
                  {
                    key: 'amount',
                    header: lang === 'ar' ? 'الإجمالي المستحق' : 'Total Due',
                    render: (row) => (
                      <div>
                        <span className="font-semibold">
                          {row.calculatedAmount + row.manualAdjustment}{' '}
                          {lang === 'ar' ? 'ج.م' : 'EGP'}
                        </span>
                        {row.manualAdjustment !== 0 && (
                          <p className="text-xs text-ink-muted">
                            {lang === 'ar' ? 'تعديل:' : 'Adj:'} {row.manualAdjustment} (
                            {row.adjustmentNote || ''})
                          </p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: lang === 'ar' ? 'الحالة' : 'Status',
                    render: (row) => (
                      <Badge variant={row.status === 'paid' ? 'active' : 'pending'}>
                        {row.status === 'paid'
                          ? lang === 'ar'
                            ? 'تم الصرف'
                            : 'Paid'
                          : lang === 'ar'
                            ? 'معلق'
                            : 'Pending'}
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
                            setAdjustPayout(row);
                            setManualAdj(String(row.manualAdjustment));
                            setAdjNote(row.adjustmentNote ?? '');
                          }}
                        >
                          {lang === 'ar' ? 'تعديل يدوي' : 'Adjust'}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => void handleMarkPaid(row)}
                          icon={<Check className="h-3.5 w-3.5" />}
                        >
                          {row.status === 'paid'
                            ? lang === 'ar'
                              ? 'إلغاء الصرف'
                              : 'Unmark'
                            : lang === 'ar'
                              ? 'تأكيد الصرف'
                              : 'Mark Paid'}
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {lang === 'ar' ? 'سجل المصروفات' : 'Expenses'}
                  </h2>
                  <Button
                    size="sm"
                    onClick={() => setExpOpen(true)}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    {lang === 'ar' ? 'إضافة مصروف' : 'Add Expense'}
                  </Button>
                </div>

                <Table<ExpenseRow>
                  data={expenses}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: 'title',
                      header: lang === 'ar' ? 'البند' : 'Item',
                      render: (row) => (
                        <div>
                          <p className="font-medium text-ink-primary">{row.title}</p>
                          <p className="text-xs text-ink-muted">{row.category}</p>
                        </div>
                      ),
                    },
                    {
                      key: 'amount',
                      header: lang === 'ar' ? 'المبلغ' : 'Amount',
                      render: (row) => (
                        <span>
                          {row.amount} {lang === 'ar' ? 'ج.م' : 'EGP'}
                        </span>
                      ),
                    },
                    {
                      key: 'actions',
                      header: '',
                      className: 'text-end',
                      render: (row) => (
                        <button
                          type="button"
                          onClick={() => void handleDeleteExpense(row.id)}
                          className="text-ink-muted hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ),
                    },
                  ]}
                />
              </div>

              {/* Interactive Profit & Scenario Calculator */}
              <div className="lg:col-span-5">
                <Card className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Calculator className="h-4 w-4 text-accent" />
                    <h2 className="text-base font-semibold text-ink-primary">
                      {lang === 'ar' ? 'حاسبة الأرباح والتسعير' : 'Profit Scenario Calculator'}
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label={lang === 'ar' ? 'عدد الطلاب' : 'Students'}
                      type="number"
                      value={simStudents}
                      onChange={(e) => setSimStudents(e.target.value)}
                    />
                    <Input
                      label={lang === 'ar' ? 'سعر الاشتراك' : 'Price'}
                      type="number"
                      value={simPrice}
                      onChange={(e) => setSimPrice(e.target.value)}
                    />
                    <Input
                      label={lang === 'ar' ? 'نسبة المعلم (%)' : 'Teacher Share (%)'}
                      type="number"
                      value={simTeacherPct}
                      onChange={(e) => setSimTeacherPct(e.target.value)}
                    />
                    <Input
                      label={lang === 'ar' ? 'مصروفات ثابتة' : 'Fixed Costs'}
                      type="number"
                      value={simFixedCost}
                      onChange={(e) => setSimFixedCost(e.target.value)}
                    />
                  </div>

                  <div className="rounded-xl border border-line-hairline bg-subtle/40 p-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-ink-secondary">
                        {lang === 'ar' ? 'الإيراد المتوقع:' : 'Projected Revenue:'}
                      </span>
                      <span className="font-semibold">{grossSim}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-secondary">
                        {lang === 'ar' ? 'حصة المعلم:' : 'Teacher Share:'}
                      </span>
                      <span className="font-semibold">{teacherSim}</span>
                    </div>
                    <div className="flex justify-between border-t border-line-hairline pt-2">
                      <span className="font-medium text-ink-primary">
                        {lang === 'ar' ? 'صافي الربح المتوقع:' : 'Net Profit:'}
                      </span>
                      <span className="font-semibold text-accent">
                        {netSim} ({marginSim}%)
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'backups' && (
            <div className="space-y-6">
              <Card className="space-y-4">
                <h2 className="text-base font-semibold text-ink-primary">
                  {lang === 'ar' ? 'تصدير الجداول (Excel / CSV)' : 'Export Tables (CSV)'}
                </h2>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => void handleCsvExport('students')}
                    icon={<Download className="h-4 w-4" />}
                  >
                    {lang === 'ar' ? 'تصدير الطلاب' : 'Export Students'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void handleCsvExport('payments')}
                    icon={<Download className="h-4 w-4" />}
                  >
                    {lang === 'ar' ? 'تصدير المدفوعات' : 'Export Payments'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void handleCsvExport('expenses')}
                    icon={<Download className="h-4 w-4" />}
                  >
                    {lang === 'ar' ? 'تصدير المصروفات' : 'Export Expenses'}
                  </Button>
                </div>
              </Card>

              <Card className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {lang === 'ar' ? 'النسخ الاحتياطي' : 'Backups'}
                  </h2>
                  <Button
                    onClick={() => void handleCreateBackup()}
                    loading={backupBusy}
                    icon={<DatabaseBackup className="h-4 w-4" />}
                  >
                    {lang === 'ar' ? 'حفظ نسخة احتياطية' : 'Create Backup'}
                  </Button>
                </div>

                {backups.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'لا توجد نسخ احتياطية محفوظة بعد.' : 'No backups yet.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {backups.map((b) => (
                      <div
                        key={b.key}
                        className="flex items-center justify-between rounded-lg border border-line-hairline bg-subtle/40 px-3.5 py-2.5 text-sm"
                      >
                        <span className="font-medium text-ink-primary">{b.key}</span>
                        <span className="text-xs text-ink-muted">
                          {new Date(b.uploadedAt).toLocaleString(
                            lang === 'ar' ? 'ar-EG' : 'en-US'
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}

      {/* Payout Rule Modal */}
      <Modal
        open={ruleOpen}
        onClose={() => setRuleOpen(false)}
        title={lang === 'ar' ? 'قاعدة صرف جديدة' : 'New Payout Rule'}
      >
        <form onSubmit={(e) => void handleCreateRule(e)} className="space-y-4">
          <Select
            label={lang === 'ar' ? 'المعلم' : 'Teacher'}
            value={ruleTeacherId}
            onChange={(e) => setRuleTeacherId(e.target.value)}
            options={teachers.map((t) => ({ value: t.id, label: t.name }))}
          />
          <Select
            label={lang === 'ar' ? 'المجموعة (اختياري)' : 'Group (optional)'}
            value={ruleGroupId}
            onChange={(e) => setRuleGroupId(e.target.value)}
            options={[
              { value: '', label: lang === 'ar' ? 'جميع المجموعات' : 'All Groups' },
              ...groups.map((g) => ({ value: g.id, label: g.title })),
            ]}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label={lang === 'ar' ? 'نوع الحساب' : 'Rule Type'}
              value={ruleType}
              onChange={(e) =>
                setRuleType(
                  e.target.value as 'percentage' | 'per_student' | 'per_lecture'
                )
              }
              options={[
                { value: 'percentage', label: lang === 'ar' ? 'نسبة مئوية %' : 'Percentage %' },
                { value: 'per_student', label: lang === 'ar' ? 'لكل طالب' : 'Per Student' },
                { value: 'per_lecture', label: lang === 'ar' ? 'لكل محاضرة' : 'Per Lecture' },
              ]}
            />
            <Input
              label={lang === 'ar' ? 'القيمة' : 'Value'}
              type="number"
              min={0}
              value={ruleValue}
              onChange={(e) => setRuleValue(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRuleOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'حفظ' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      {/* Calculate Payouts Modal */}
      <Modal
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        title={lang === 'ar' ? 'احتساب مستحقات المعلمين' : 'Calculate Teacher Payouts'}
      >
        <form onSubmit={(e) => void handleCalculatePayouts(e)} className="space-y-4">
          <Input
            label={lang === 'ar' ? 'بداية الفترة' : 'Period Start'}
            type="date"
            value={calcStart}
            onChange={(e) => setCalcStart(e.target.value)}
            required
          />
          <Input
            label={lang === 'ar' ? 'نهاية الفترة' : 'Period End'}
            type="date"
            value={calcEnd}
            onChange={(e) => setCalcEnd(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCalcOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'احتساب' : 'Calculate'}</Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Payout Modal */}
      <Modal
        open={Boolean(adjustPayout)}
        onClose={() => setAdjustPayout(null)}
        title={lang === 'ar' ? 'تعديل يدوي للمستحق' : 'Manual Payout Adjustment'}
      >
        <form onSubmit={(e) => void handleSaveAdjustment(e)} className="space-y-4">
          <Input
            label={lang === 'ar' ? 'مبلغ التعديل (موجب أو سالب)' : 'Adjustment Amount'}
            type="number"
            value={manualAdj}
            onChange={(e) => setManualAdj(e.target.value)}
            required
          />
          <Input
            label={lang === 'ar' ? 'سبب التعديل' : 'Reason / Note'}
            value={adjNote}
            onChange={(e) => setAdjNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAdjustPayout(null)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'حفظ' : 'Save'}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Expense Modal */}
      <Modal
        open={expOpen}
        onClose={() => setExpOpen(false)}
        title={lang === 'ar' ? 'إضافة مصروف' : 'Add Expense'}
      >
        <form onSubmit={(e) => void handleCreateExpense(e)} className="space-y-4">
          <Input
            label={lang === 'ar' ? 'البند' : 'Title'}
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label={lang === 'ar' ? 'التصنيف' : 'Category'}
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              placeholder={lang === 'ar' ? 'تشغيل / تسويق' : 'Operations / Marketing'}
            />
            <Input
              label={lang === 'ar' ? 'المبلغ' : 'Amount'}
              type="number"
              min={0}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              required
            />
          </div>
          <Input
            label={lang === 'ar' ? 'التاريخ' : 'Date'}
            type="date"
            value={expDate}
            onChange={(e) => setExpDate(e.target.value)}
            required
          />
          <Input
            label={lang === 'ar' ? 'ملاحظة (اختياري)' : 'Note (optional)'}
            value={expNote}
            onChange={(e) => setExpNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExpOpen(false)}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit">{lang === 'ar' ? 'حفظ' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
