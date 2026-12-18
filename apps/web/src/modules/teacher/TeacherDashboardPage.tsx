import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  Users,
  Video,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Spinner,
} from '../../components/ui';
import {
  uploadFileToR2,
  type TeacherCourseOption,
  type TeacherDashboardSummary,
  type TeacherGroupSummaryItem,
} from './teacher.types';

function billingLabel(model: TeacherGroupSummaryItem['billingModel'], lang: 'ar' | 'en') {
  if (model === 'free') return lang === 'ar' ? 'مجاني' : 'Free';
  if (model === 'one_time') return lang === 'ar' ? 'دفعة واحدة' : 'One-time';
  return lang === 'ar' ? 'شهري' : 'Monthly';
}

export function TeacherDashboardPage() {
  const { lang } = useI18n();

  const [groups, setGroups] = useState<TeacherGroupSummaryItem[]>([]);
  const [courses, setCourses] = useState<TeacherCourseOption[]>([]);
  const [summary, setSummary] = useState<TeacherDashboardSummary>({
    activeGroupsCount: 0,
    pendingGroupsCount: 0,
    totalStudents: 0,
    averageAttendanceRate: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Request New Group Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [billingModel, setBillingModel] = useState<'monthly' | 'one_time' | 'free'>('monthly');
  const [capacity, setCapacity] = useState('');
  const [chatLink, setChatLink] = useState('');
  const [chatLinkType, setChatLinkType] = useState<'whatsapp' | 'telegram' | ''>('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiFetch<{
        groups: TeacherGroupSummaryItem[];
        courses: TeacherCourseOption[];
        summary: TeacherDashboardSummary;
      }>('/api/catalog/teacher/groups', { lang });
      setGroups(res.groups ?? []);
      setCourses(res.courses ?? []);
      setSummary(
        res.summary ?? {
          activeGroupsCount: 0,
          pendingGroupsCount: 0,
          totalStudents: 0,
          averageAttendanceRate: 0,
        }
      );
      if (res.courses?.length && !courseId) {
        setCourseId(res.courses[0].id);
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل بيانات المجموعات.'
            : 'Unable to load your groups.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [lang, courseId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleRequestGroup = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!courseId) {
      setFormError(lang === 'ar' ? 'يرجى اختيار الدورة.' : 'Please select a course.');
      return;
    }
    if (title.trim().length < 2) {
      setFormError(lang === 'ar' ? 'يرجى إدخال اسم المجموعة.' : 'Please enter a group name.');
      return;
    }

    setSubmitting(true);
    try {
      let imageKey: string | null = null;
      if (coverFile) {
        imageKey = await uploadFileToR2({
          groupId: 'group-requests',
          kind: 'thumbnail',
          file: coverFile,
          lang,
        });
      }

      await apiFetch('/api/catalog/teacher/groups', {
        method: 'POST',
        body: {
          courseId,
          title: title.trim(),
          billingModel,
          price: 0,
          capacity: capacity ? Number(capacity) : null,
          chatLink: chatLink.trim() || null,
          chatLinkType: chatLinkType || null,
          imageKey,
          sortOrder: groups.length,
        },
        lang,
      });

      setModalOpen(false);
      setTitle('');
      setCapacity('');
      setChatLink('');
      setChatLinkType('');
      setCoverFile(null);
      setRequestNotice(
        lang === 'ar'
          ? 'تم إرسال طلب المجموعة بنجاح، وهو الآن قيد مراجعة الإدارة.'
          : 'Your group request has been submitted and is pending review.'
      );
      await loadDashboard();
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'تعذر إرسال الطلب.'
              : 'Unable to submit request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'المجموعات' : 'Groups'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'إدارة المجموعات، المحاضرات، الطلاب، والامتحانات من مكان واحد.'
              : 'Manage your groups, lectures, students, and exams in one place.'}
          </p>
        </div>

        <Button
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          {lang === 'ar' ? 'طلب مجموعة جديدة' : 'Request New Group'}
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {requestNotice && (
        <div className="rounded-xl border border-line-hairline bg-accent-soft/40 px-4 py-3 text-sm text-ink-primary">
          {requestNotice}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'المجموعات النشطة' : 'Active Groups'}
            </span>
            <Layers className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {summary.activeGroupsCount}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'إجمالي الطلاب' : 'Total Students'}
            </span>
            <Users className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {summary.totalStudents}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'نسبة الحضور' : 'Attendance Rate'}
            </span>
            <CheckCircle2 className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {summary.averageAttendanceRate}%
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">
              {lang === 'ar' ? 'طلبات قيد المراجعة' : 'Pending Requests'}
            </span>
            <Clock className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-ink-primary">
            {summary.pendingGroupsCount}
          </p>
        </Card>
      </div>

      {/* Groups Grid */}
      {groups.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد مجموعات بعد' : 'No groups yet'}
          description={
            lang === 'ar'
              ? 'ابدأ بطلب مجموعة جديدة لرفع المحاضرات واستقبال الطلاب.'
              : 'Request a new group to start uploading lectures and welcoming students.'
          }
          action={
            <Button onClick={() => setModalOpen(true)} icon={<Plus className="h-4 w-4" />}>
              {lang === 'ar' ? 'طلب مجموعة جديدة' : 'Request New Group'}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <Link
              key={group.id}
              to={`/teacher/groups/${group.id}`}
              className="group block focus:outline-none"
            >
              <Card
                padded={false}
                className="h-full overflow-hidden transition-colors hover:border-accent/50"
              >
                <div className="aspect-[16/9] w-full bg-subtle overflow-hidden relative">
                  {group.imageUrl ? (
                    <img
                      src={group.imageUrl}
                      alt={group.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-ink-muted">
                      <Video className="h-8 w-8 opacity-50" />
                    </div>
                  )}
                  <div className="absolute top-3 start-3 flex flex-wrap gap-1.5">
                    <Badge variant={group.isApproved ? 'active' : 'pending'}>
                      {group.isApproved
                        ? lang === 'ar'
                          ? 'معتمدة'
                          : 'Approved'
                        : lang === 'ar'
                          ? 'قيد المراجعة'
                          : 'Pending'}
                    </Badge>
                    <Badge variant="neutral">
                      {billingLabel(group.billingModel, lang)}
                    </Badge>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div>
                    <p className="text-xs font-medium text-ink-muted">
                      {lang === 'ar' ? group.courseTitleAr : group.courseTitleEn}
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-ink-primary line-clamp-1">
                      {group.title}
                    </h2>
                  </div>

                  <div className="flex items-center justify-between border-t border-line-hairline pt-3 text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-ink-muted" />
                      {group.studentCount} {lang === 'ar' ? 'طالب' : 'students'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Video className="h-3.5 w-3.5 text-ink-muted" />
                      {group.lectureCount} {lang === 'ar' ? 'محاضرة' : 'lectures'}
                    </span>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Request New Group Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={lang === 'ar' ? 'طلب مجموعة جديدة' : 'Request New Group'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleRequestGroup(e)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          )}

          <Select
            label={lang === 'ar' ? 'الدورة' : 'Course'}
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            options={courses.map((c) => ({
              value: c.id,
              label: lang === 'ar' ? c.titleAr : c.titleEn,
            }))}
          />

          <Input
            label={lang === 'ar' ? 'اسم المجموعة' : 'Group Name'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lang === 'ar' ? 'مثال: المجموعة الصباحية - المستوى الأول' : 'e.g. Morning Cohort - Level 1'}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label={lang === 'ar' ? 'نظام الاشتراك' : 'Billing Model'}
              value={billingModel}
              onChange={(e) =>
                setBillingModel(e.target.value as 'monthly' | 'one_time' | 'free')
              }
              options={[
                { value: 'monthly', label: lang === 'ar' ? 'شهري' : 'Monthly' },
                { value: 'one_time', label: lang === 'ar' ? 'دفعة واحدة' : 'One-time' },
                { value: 'free', label: lang === 'ar' ? 'مجاني' : 'Free' },
              ]}
            />

            <Input
              label={lang === 'ar' ? 'السعة القصوى (اختياري)' : 'Max Capacity (optional)'}
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder={lang === 'ar' ? 'مثال: 30' : 'e.g. 30'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label={lang === 'ar' ? 'منصة التواصل (اختياري)' : 'Chat Platform (optional)'}
              value={chatLinkType}
              onChange={(e) =>
                setChatLinkType(e.target.value as 'whatsapp' | 'telegram' | '')
              }
              options={[
                { value: '', label: lang === 'ar' ? 'بدون رابط' : 'None' },
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'telegram', label: 'Telegram' },
              ]}
            />

            <Input
              label={lang === 'ar' ? 'رابط المجموعة (اختياري)' : 'Chat Link (optional)'}
              type="url"
              value={chatLink}
              onChange={(e) => setChatLink(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-primary">
              {lang === 'ar' ? 'صورة الغلاف (اختياري)' : 'Cover Image (optional)'}
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-ink-secondary file:me-3 file:rounded-lg file:border file:border-line-hairline file:bg-subtle file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink-primary hover:file:bg-accent-soft"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={submitting}>
              {lang === 'ar' ? 'إرسال الطلب' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
