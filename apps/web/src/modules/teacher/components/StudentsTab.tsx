import { useState, type FormEvent } from 'react';
import {
  Check,
  Lock,
  Minus,
  StickyNote,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../../core/api';
import { useI18n } from '../../../core/i18n';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Spinner,
  Table,
  Textarea,
  type TableColumn,
} from '../../../components/ui';
import type { TeacherGroupStudentRow, TeacherPrivateNote } from '../teacher.types';

interface StudentsTabProps {
  groupId: string;
  lectures: Array<{ id: string; title: string }>;
  students: TeacherGroupStudentRow[];
  onRefresh: () => Promise<void>;
}

export function StudentsTab({
  groupId,
  lectures,
  students,
  onRefresh,
}: StudentsTabProps) {
  const { lang } = useI18n();

  // Add Student Modal
  const [addOpen, setAddOpen] = useState(false);
  const [studentIdentifier, setStudentIdentifier] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  // Private Notes Modal
  const [notesStudent, setNotesStudent] = useState<TeacherGroupStudentRow | null>(null);
  const [notes, setNotes] = useState<TeacherPrivateNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const handleAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    setRosterError(null);
    if (!studentIdentifier.trim()) {
      setRosterError(
        lang === 'ar'
          ? 'يرجى إدخال البريد الإلكتروني أو معرف الطالب.'
          : 'Please enter the student email or ID.'
      );
      return;
    }

    setRosterBusy(true);
    try {
      await apiFetch(`/api/content/groups/${groupId}/students`, {
        method: 'POST',
        body: {
          studentId: studentIdentifier.trim(),
          action: 'add',
          durationDays: durationDays ? Number(durationDays) : null,
        },
        lang,
      });
      setStudentIdentifier('');
      setDurationDays('');
      setAddOpen(false);
      await onRefresh();
    } catch (err) {
      setRosterError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر إضافة الطالب.'
            : 'Unable to add student.'
      );
    } finally {
      setRosterBusy(false);
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    try {
      await apiFetch(`/api/content/groups/${groupId}/students`, {
        method: 'POST',
        body: { studentId, action: 'remove' },
        lang,
      });
      await onRefresh();
    } catch {
      // Ignore transient error
    }
  };

  const openPrivateNotes = async (student: TeacherGroupStudentRow) => {
    setNotesStudent(student);
    setNotesLoading(true);
    try {
      const res = await apiFetch<{ privateNotes: TeacherPrivateNote[] }>(
        `/api/content/groups/${groupId}/students/${student.studentId}/private-notes`,
        { lang }
      );
      setNotes(res.privateNotes ?? []);
    } catch {
      setNotes([]);
    } finally {
      setNotesLoading(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!notesStudent || !newNote.trim()) return;
    setSavingNote(true);
    try {
      await apiFetch(
        `/api/content/groups/${groupId}/students/${notesStudent.studentId}/private-notes`,
        {
          method: 'POST',
          body: { note: newNote.trim() },
          lang,
        }
      );
      setNewNote('');
      await openPrivateNotes(notesStudent);
      await onRefresh();
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!notesStudent) return;
    await apiFetch(`/api/content/private-notes/${noteId}`, {
      method: 'DELETE',
      lang,
    });
    await openPrivateNotes(notesStudent);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink-primary">
            {lang === 'ar' ? 'الطلاب والحضور' : 'Students & Attendance'}
          </h2>
          <p className="text-xs text-ink-secondary">
            {lang === 'ar'
              ? 'متابعة حضور الطلاب التلقائي وإضافة ملاحظات خاصة لكل طالب.'
              : 'Track automatic lecture attendance, progress, and private staff notes.'}
          </p>
        </div>

        <Button
          onClick={() => {
            setRosterError(null);
            setAddOpen(true);
          }}
          icon={<UserPlus className="h-4 w-4" />}
        >
          {lang === 'ar' ? 'إضافة طالب للمجموعة' : 'Add Student'}
        </Button>
      </div>

      {students.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا يوجد طلاب في المجموعة' : 'No students enrolled'}
          description={
            lang === 'ar'
              ? 'سيظهر هنا الطلاب المشتركون أو المضافون يدوياً مع سجل حضورهم.'
              : 'Enrolled or manually added students and their attendance will appear here.'
          }
        />
      ) : (
        <Table<TeacherGroupStudentRow>
          data={students}
          rowKey={(row) => row.studentId}
          columns={[
            {
              key: 'student',
              header: lang === 'ar' ? 'الطالب' : 'Student',
              render: (student) => (
                <div>
                  <p className="font-medium text-ink-primary">{student.name}</p>
                  <p className="text-xs text-ink-muted">{student.email}</p>
                </div>
              ),
            },
            {
              key: 'status',
              header: lang === 'ar' ? 'الحالة' : 'Status',
              render: (student) => (
                <Badge variant={student.status === 'active' ? 'active' : 'neutral'}>
                  {student.status === 'active'
                    ? lang === 'ar'
                      ? 'نشط'
                      : 'Active'
                    : student.status === 'expired'
                      ? lang === 'ar'
                        ? 'منتهي'
                        : 'Expired'
                      : lang === 'ar'
                        ? 'ملغي'
                        : 'Removed'}
                </Badge>
              ),
            },
            {
              key: 'progress',
              header: lang === 'ar' ? 'التقدم والحضور' : 'Progress',
              render: (student) => (
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${student.progressPercent}%` }}
                    />
                  </div>
                  <span className="text-xs text-ink-secondary">
                    {student.attendedCount}/{student.totalLectures} ({student.progressPercent}%)
                  </span>
                </div>
              ),
            },
            ...lectures.slice(0, 5).map(
              (lec, idx): TableColumn<TeacherGroupStudentRow> => ({
                key: `lec-${lec.id}`,
                header: lang === 'ar' ? `م${idx + 1}` : `L${idx + 1}`,
                className: 'text-center',
                render: (student) =>
                  student.attendedLectureIds.includes(lec.id) ? (
                    <Check className="mx-auto h-4 w-4 text-accent" />
                  ) : (
                    <Minus className="mx-auto h-4 w-4 text-ink-muted opacity-40" />
                  ),
              })
            ),
            {
              key: 'actions',
              header: lang === 'ar' ? 'الإجراءات' : 'Actions',
              className: 'text-end',
              render: (student) => (
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void openPrivateNotes(student)}
                    icon={<StickyNote className="h-3.5 w-3.5" />}
                  >
                    {lang === 'ar' ? 'ملاحظات خاصة' : 'Private Notes'}
                    {student.privateNotesCount > 0 ? ` (${student.privateNotesCount})` : ''}
                  </Button>
                  {student.status === 'active' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleRemoveStudent(student.studentId)}
                      aria-label={lang === 'ar' ? 'إزالة الطالب' : 'Remove student'}
                    >
                      <UserMinus className="h-4 w-4 text-danger" />
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Add Student Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={lang === 'ar' ? 'إضافة طالب للمجموعة' : 'Add Student to Group'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleAddStudent(e)} className="space-y-4">
          {rosterError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {rosterError}
            </div>
          )}

          <Input
            label={lang === 'ar' ? 'البريد الإلكتروني للطالب' : 'Student Email'}
            value={studentIdentifier}
            onChange={(e) => setStudentIdentifier(e.target.value)}
            placeholder="student@example.com"
            required
          />

          <Input
            label={lang === 'ar' ? 'مدة الاشتراك بالأيام (اختياري)' : 'Duration in Days (optional)'}
            type="number"
            min={1}
            value={durationDays}
            onChange={(e) => setDurationDays(e.target.value)}
            placeholder={lang === 'ar' ? 'مثال: 30' : 'e.g. 30'}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddOpen(false)}
              disabled={rosterBusy}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={rosterBusy}>
              {lang === 'ar' ? 'إضافة الطالب' : 'Add Student'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Private Notes Modal */}
      <Modal
        open={Boolean(notesStudent)}
        onClose={() => setNotesStudent(null)}
        title={
          notesStudent
            ? `${lang === 'ar' ? 'ملاحظات خاصة:' : 'Private Notes:'} ${notesStudent.name}`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-line-hairline bg-subtle/60 px-3 py-2 text-xs text-ink-secondary">
            <Lock className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span>
              {lang === 'ar'
                ? 'ملاحظات خاصة: يراها المعلم والإدارة فقط ولا تظهر للطالب.'
                : 'Private notes: visible only to the teacher and management, never to the student.'}
            </span>
          </div>

          <form onSubmit={(e) => void handleAddNote(e)} className="space-y-2">
            <Textarea
              label={lang === 'ar' ? 'إضافة ملاحظة جديدة' : 'Add a Note'}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              rows={3}
              placeholder={
                lang === 'ar'
                  ? 'اكتب ملاحظة حول مستوى الطالب أو التزامه...'
                  : 'Write a note about the student progress...'
              }
              required
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={savingNote}>
                {lang === 'ar' ? 'حفظ الملاحظة' : 'Save Note'}
              </Button>
            </div>
          </form>

          <div className="border-t border-line-hairline pt-3">
            {notesLoading ? (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            ) : notes.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">
                {lang === 'ar' ? 'لا توجد ملاحظات مسجلة لهذا الطالب.' : 'No notes recorded yet.'}
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-line-hairline bg-surface p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink-primary whitespace-pre-wrap">{n.note}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        {n.authorName} ·{' '}
                        {new Date(n.createdAt).toLocaleDateString(
                          lang === 'ar' ? 'ar-EG' : 'en-US'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNote(n.id)}
                      className="text-ink-muted hover:text-danger"
                      aria-label={lang === 'ar' ? 'حذف الملاحظة' : 'Delete note'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
