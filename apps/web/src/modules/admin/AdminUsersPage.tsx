import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Edit3,
  Plus,
  Search,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useAuth, type SupervisorPermissions, type UserRole, type UserStatus } from '../../core/auth';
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
import type { AdminUserRow } from './admin.types';

type UsersTab = 'students' | 'teachers' | 'supervisors';

const PERMISSION_LABELS: Array<{
  key: keyof SupervisorPermissions;
  ar: string;
  en: string;
}> = [
  { key: 'canApprovePayments', ar: 'مراجعة المدفوعات والاشتراكات', en: 'Payments & Subscriptions' },
  { key: 'canManageUsers', ar: 'إدارة الطلاب وفك ارتباط الأجهزة', en: 'Students & Devices' },
  { key: 'canManageContent', ar: 'المجموعات والمحتوى والفعاليات', en: 'Courses, Groups & Events' },
  { key: 'canHandleSupport', ar: 'الدعم الفني والمراسلات', en: 'Support Tickets' },
  { key: 'canViewFinance', ar: 'عرض التقارير التشغيلية', en: 'Operational Reports' },
];

export function AdminUsersPage({ defaultTab = 'students' }: { defaultTab?: UsersTab }) {
  const { user: currentUser } = useAuth();
  const { lang } = useI18n();
  const isAdmin = currentUser?.role === 'admin';

  const [activeTab, setActiveTab] = useState<UsersTab>(defaultTab);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Add/Edit User Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [status, setStatus] = useState<UserStatus>('active');
  const [perms, setPerms] = useState<SupervisorPermissions>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Teacher Profile Modal
  const [profileTeacher, setProfileTeacher] = useState<AdminUserRow | null>(null);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) {
      setUsers([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ users: AdminUserRow[] }>('/api/admin/users', { lang });
      setUsers(res.users ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل قائمة المستخدمين.'
            : 'Unable to load users.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin, lang]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const roleFilter: UserRole =
      activeTab === 'students'
        ? 'student'
        : activeTab === 'teachers'
          ? 'teacher'
          : 'supervisor';
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.toLowerCase().includes(q))
      );
    });
  }, [users, activeTab, search]);

  const openCreateModal = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setRole(
      activeTab === 'teachers'
        ? 'teacher'
        : activeTab === 'supervisors'
          ? 'supervisor'
          : 'student'
    );
    setStatus('active');
    setPerms({});
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (u: AdminUserRow) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setPhone(u.phone ?? '');
    setPassword('');
    setRole(u.role);
    setStatus(u.status);
    setPerms(u.supervisorPermissions ?? {});
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editingUser) {
        await apiFetch(`/api/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: {
            name: name.trim(),
            phone: phone.trim() || null,
            status,
          },
          lang,
        });
        if (editingUser.role === 'supervisor') {
          await apiFetch(`/api/admin/users/${editingUser.id}/permissions`, {
            method: 'PATCH',
            body: perms,
            lang,
          });
        }
      } else {
        if (password.length < 6) {
          setFormError(
            lang === 'ar'
              ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'
              : 'Password must be at least 6 characters.'
          );
          setSaving(false);
          return;
        }
        await apiFetch('/api/admin/users', {
          method: 'POST',
          body: {
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            password,
            role,
            status,
            supervisorPermissions: role === 'supervisor' ? perms : null,
          },
          lang,
        });
      }

      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ بيانات المستخدم.'
            : 'Unable to save user.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUnbindDevice = async (u: AdminUserRow) => {
    try {
      await apiFetch(`/api/admin/users/${u.id}/unbind-device`, {
        method: 'POST',
        body: {},
        lang,
      });
      setActionNotice(
        lang === 'ar'
          ? `تم فك ارتباط جهاز ${u.name} بنجاح.`
          : `Unbound device for ${u.name}.`
      );
      await loadUsers();
    } catch (err) {
      setActionNotice(err instanceof ApiError ? err.message : null);
    }
  };

  const handleTeacherApproval = async (
    teacherId: string,
    action: 'approve' | 'reject'
  ) => {
    await apiFetch(`/api/admin/users/${teacherId}/teacher-approval`, {
      method: 'POST',
      body: { action },
      lang,
    });
    setProfileTeacher(null);
    await loadUsers();
  };

  const handleDeleteUser = async (userId: string) => {
    await apiFetch(`/api/admin/users/${userId}`, {
      method: 'DELETE',
      lang,
    });
    await loadUsers();
  };

  const pendingTeachersCount = users.filter(
    (u) => u.role === 'teacher' && u.status === 'pending_approval'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'المستخدمون' : 'Users'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'إدارة حسابات الطلاب، طلبات المعلمين، وصلاحيات المشرفين.'
              : 'Manage students, teacher approvals, and supervisor permissions.'}
          </p>
        </div>

        {isAdmin && (
          <Button onClick={openCreateModal} icon={<Plus className="h-4 w-4" />}>
            {lang === 'ar' ? 'إضافة مستخدم' : 'Add User'}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-line-hairline">
        <nav className="flex gap-1 overflow-x-auto pb-px">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'students'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>{lang === 'ar' ? 'الطلاب' : 'Students'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('teachers')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'teachers'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            <span>{lang === 'ar' ? 'المعلمون' : 'Teachers'}</span>
            {pendingTeachersCount > 0 && (
              <Badge variant="pending">{pendingTeachersCount}</Badge>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('supervisors')}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
                activeTab === 'supervisors'
                  ? 'border-accent text-accent'
                  : 'border-transparent text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <span>{lang === 'ar' ? 'المشرفون' : 'Supervisors'}</span>
            </button>
          )}
        </nav>
      </div>

      {/* Search */}
      <div className="max-w-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'ar' ? 'بحث بالاسم أو البريد أو الهاتف...' : 'Search by name, email, phone...'
            }
            className="w-full rounded-lg border border-line-hairline bg-surface py-2 pe-3 ps-9 text-sm text-ink-primary focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {actionNotice && (
        <div className="rounded-xl border border-line-hairline bg-accent-soft/40 px-4 py-3 text-sm text-ink-primary">
          {actionNotice}
        </div>
      )}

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
        <Table<AdminUserRow>
          data={filteredUsers}
          rowKey={(row) => row.id}
          columns={[
            {
              key: 'name',
              header: lang === 'ar' ? 'الاسم' : 'Name',
              render: (row) => (
                <div>
                  <p className="font-medium text-ink-primary">{row.name}</p>
                  <p className="text-xs text-ink-muted">{row.email}</p>
                </div>
              ),
            },
            {
              key: 'phone',
              header: lang === 'ar' ? 'الهاتف' : 'Phone',
              render: (row) => (
                <span className="text-xs text-ink-secondary">{row.phone || '—'}</span>
              ),
            },
            {
              key: 'status',
              header: lang === 'ar' ? 'الحالة' : 'Status',
              render: (row) => (
                <Badge
                  variant={
                    row.status === 'active'
                      ? 'active'
                      : row.status === 'pending_approval'
                        ? 'pending'
                        : 'rejected'
                  }
                >
                  {row.status === 'active'
                    ? lang === 'ar'
                      ? 'نشط'
                      : 'Active'
                    : row.status === 'pending_approval'
                      ? lang === 'ar'
                        ? 'قيد المراجعة'
                        : 'Pending'
                      : lang === 'ar'
                        ? 'موقوف'
                        : 'Suspended'}
                </Badge>
              ),
            },
            {
              key: 'actions',
              header: lang === 'ar' ? 'الإجراءات' : 'Actions',
              className: 'text-end',
              render: (row) => (
                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                  {row.role === 'student' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleUnbindDevice(row)}
                      icon={<Smartphone className="h-3.5 w-3.5" />}
                    >
                      {lang === 'ar' ? 'فك ارتباط الجهاز' : 'Unbind Device'}
                    </Button>
                  )}

                  {row.role === 'teacher' && row.status === 'pending_approval' && (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setProfileTeacher(row)}
                      >
                        {lang === 'ar' ? 'عرض الطلب' : 'View Profile'}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => void handleTeacherApproval(row.id, 'approve')}
                        icon={<Check className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'قبول' : 'Approve'}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleTeacherApproval(row.id, 'reject')}
                        icon={<X className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'رفض' : 'Reject'}
                      </Button>
                    </>
                  )}

                  {isAdmin && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditModal(row)}
                        aria-label={lang === 'ar' ? 'تعديل' : 'Edit'}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteUser(row.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Create/Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingUser
            ? lang === 'ar'
              ? 'تعديل المستخدم'
              : 'Edit User'
            : lang === 'ar'
              ? 'إضافة مستخدم جديد'
              : 'Add New User'
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSaveUser(e)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          )}

          <Input
            label={lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          {!editingUser && (
            <>
              <Input
                label={lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label={lang === 'ar' ? 'كلمة المرور' : 'Password'}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label={lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <Select
              label={lang === 'ar' ? 'الحالة' : 'Status'}
              value={status}
              onChange={(e) => setStatus(e.target.value as UserStatus)}
              options={[
                { value: 'active', label: lang === 'ar' ? 'نشط' : 'Active' },
                {
                  value: 'pending_approval',
                  label: lang === 'ar' ? 'قيد المراجعة' : 'Pending',
                },
                { value: 'suspended', label: lang === 'ar' ? 'موقوف' : 'Suspended' },
              ]}
            />
          </div>

          {!editingUser && (
            <Select
              label={lang === 'ar' ? 'الدور' : 'Role'}
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              options={[
                { value: 'student', label: lang === 'ar' ? 'طالب' : 'Student' },
                { value: 'teacher', label: lang === 'ar' ? 'معلم' : 'Teacher' },
                { value: 'supervisor', label: lang === 'ar' ? 'مشرف' : 'Supervisor' },
              ]}
            />
          )}

          {(role === 'supervisor' || editingUser?.role === 'supervisor') && (
            <Card className="bg-subtle/40 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-ink-primary">
                {lang === 'ar' ? 'صلاحيات المشرف' : 'Supervisor Permissions'}
              </p>
              <div className="space-y-2">
                {PERMISSION_LABELS.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 text-sm text-ink-primary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(perms[item.key])}
                      onChange={(e) =>
                        setPerms((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[#C25E2E]"
                    />
                    <span>{lang === 'ar' ? item.ar : item.en}</span>
                  </label>
                ))}
              </div>
            </Card>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={saving}>
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Teacher Profile Modal */}
      <Modal
        open={Boolean(profileTeacher)}
        onClose={() => setProfileTeacher(null)}
        title={profileTeacher?.name ?? ''}
        maxWidthClass="max-w-md"
      >
        {profileTeacher && (
          <div className="space-y-4 text-sm">
            <div className="space-y-2 rounded-xl border border-line-hairline bg-subtle/40 p-4">
              <p>
                <span className="font-medium text-ink-secondary">
                  {lang === 'ar' ? 'المسمى الوظيفي:' : 'Job:'}{' '}
                </span>
                {profileTeacher.teacherProfile?.job || '—'}
              </p>
              <p>
                <span className="font-medium text-ink-secondary">
                  {lang === 'ar' ? 'التخصص:' : 'Specialty:'}{' '}
                </span>
                {profileTeacher.teacherProfile?.specialty || '—'}
              </p>
              <p>
                <span className="font-medium text-ink-secondary">
                  {lang === 'ar' ? 'المواد:' : 'Subjects:'}{' '}
                </span>
                {Array.isArray(profileTeacher.teacherProfile?.subjects)
                  ? profileTeacher.teacherProfile?.subjects.join('، ')
                  : profileTeacher.teacherProfile?.subjects || '—'}
              </p>
              <p className="whitespace-pre-wrap">
                <span className="font-medium text-ink-secondary">
                  {lang === 'ar' ? 'النبذة:' : 'Bio:'}{' '}
                </span>
                {profileTeacher.teacherProfile?.bio || '—'}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="danger"
                onClick={() => void handleTeacherApproval(profileTeacher.id, 'reject')}
              >
                {lang === 'ar' ? 'رفض الطلب' : 'Reject'}
              </Button>
              <Button
                onClick={() => void handleTeacherApproval(profileTeacher.id, 'approve')}
              >
                {lang === 'ar' ? 'قبول وتفعيل' : 'Approve'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
