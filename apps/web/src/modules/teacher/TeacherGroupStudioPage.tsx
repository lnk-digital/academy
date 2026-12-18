import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  FileText,
  Megaphone,
  Users,
  Video,
} from 'lucide-react';
import { featuresConfig } from '@config/features.config';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Spinner } from '../../components/ui';
import { AnnouncementsTab } from './components/AnnouncementsTab';
import { AssignmentsTab } from './components/AssignmentsTab';
import { ExamsTab } from './components/ExamsTab';
import { LecturesTab } from './components/LecturesTab';
import { StudentsTab } from './components/StudentsTab';
import type {
  TeacherGroupMeta,
  TeacherGroupStudentRow,
  TeacherLectureItem,
} from './teacher.types';

type StudioTab = 'lectures' | 'students' | 'exams' | 'announcements' | 'assignments';

export function TeacherGroupStudioPage() {
  const { groupId = '' } = useParams();
  const { lang } = useI18n();

  const [activeTab, setActiveTab] = useState<StudioTab>('lectures');
  const [group, setGroup] = useState<TeacherGroupMeta | null>(null);
  const [lectures, setLectures] = useState<TeacherLectureItem[]>([]);
  const [students, setStudents] = useState<TeacherGroupStudentRow[]>([]);
  const [studentLecturesSummary, setStudentLecturesSummary] = useState<
    Array<{ id: string; title: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGroupStudio = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    try {
      const [lecRes, stuRes] = await Promise.all([
        apiFetch<{ group: TeacherGroupMeta; lectures: TeacherLectureItem[] }>(
          `/api/content/groups/${groupId}/lectures`,
          { lang }
        ),
        apiFetch<{
          lectures: Array<{ id: string; title: string }>;
          students: TeacherGroupStudentRow[];
        }>(`/api/content/groups/${groupId}/students`, { lang }),
      ]);
      setGroup(lecRes.group);
      setLectures(lecRes.lectures ?? []);
      setStudentLecturesSummary(stuRes.lectures ?? []);
      setStudents(stuRes.students ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل بيانات المجموعة.'
            : 'Unable to load group studio.'
      );
    } finally {
      setLoading(false);
    }
  }, [groupId, lang]);

  useEffect(() => {
    void loadGroupStudio();
  }, [loadGroupStudio]);

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !group) {
    return (
      <div className="space-y-4">
        <Link
          to="/teacher"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          {lang === 'ar' ? (
            <ArrowRight className="h-4 w-4" />
          ) : (
            <ArrowLeft className="h-4 w-4" />
          )}
          <span>{lang === 'ar' ? 'العودة إلى المجموعات' : 'Back to Groups'}</span>
        </Link>
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error || (lang === 'ar' ? 'المجموعة غير موجودة.' : 'Group not found.')}
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof Video }> = [
    {
      id: 'lectures',
      label: lang === 'ar' ? 'المحاضرات والملفات' : 'Lectures & Files',
      icon: Video,
    },
    {
      id: 'students',
      label: lang === 'ar' ? 'الطلاب والحضور' : 'Students & Attendance',
      icon: Users,
    },
    {
      id: 'exams',
      label: lang === 'ar' ? 'الامتحانات' : 'Exams',
      icon: ClipboardCheck,
    },
    {
      id: 'announcements',
      label: lang === 'ar' ? 'الإعلانات' : 'Announcements',
      icon: Megaphone,
    },
  ];

  if (featuresConfig.assignments) {
    tabs.push({
      id: 'assignments',
      label: lang === 'ar' ? 'المهام' : 'Assignments',
      icon: FileText,
    });
  }

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="space-y-3">
        <Link
          to="/teacher"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent"
        >
          {lang === 'ar' ? (
            <ArrowRight className="h-3.5 w-3.5" />
          ) : (
            <ArrowLeft className="h-3.5 w-3.5" />
          )}
          <span>{lang === 'ar' ? 'العودة إلى المجموعات' : 'Back to Groups'}</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              {group.title}
            </h1>
            <Badge variant={group.isApproved ? 'active' : 'pending'}>
              {group.isApproved
                ? lang === 'ar'
                  ? 'معتمدة'
                  : 'Approved'
                : lang === 'ar'
                  ? 'قيد المراجعة'
                  : 'Pending'}
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-xs text-ink-muted">
            <span>
              {students.filter((s) => s.status === 'active').length}{' '}
              {lang === 'ar' ? 'طالب نشط' : 'active students'}
            </span>
            <span>
              {lectures.length} {lang === 'ar' ? 'محاضرة' : 'lectures'}
            </span>
          </div>
        </div>
      </div>

      {/* Studio Tabs */}
      <div className="border-b border-line-hairline">
        <nav className="flex gap-1 overflow-x-auto pb-px">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-accent text-accent'
                    : 'border-transparent text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'lectures' && (
          <LecturesTab
            groupId={group.id}
            lectures={lectures}
            onRefresh={loadGroupStudio}
          />
        )}

        {activeTab === 'students' && (
          <StudentsTab
            groupId={group.id}
            lectures={studentLecturesSummary}
            students={students}
            onRefresh={loadGroupStudio}
          />
        )}

        {activeTab === 'exams' && (
          <ExamsTab groupId={group.id} courseId={group.courseId} />
        )}

        {activeTab === 'announcements' && <AnnouncementsTab groupId={group.id} />}

        {activeTab === 'assignments' && featuresConfig.assignments && (
          <AssignmentsTab groupId={group.id} />
        )}
      </div>
    </div>
  );
}
