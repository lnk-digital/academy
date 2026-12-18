import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Mic,
  Plus,
} from 'lucide-react';
import { apiFetch, ApiError } from '../../../core/api';
import { useI18n } from '../../../core/i18n';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Spinner,
  Textarea,
} from '../../../components/ui';
import {
  uploadFileToR2,
  type TeacherAssignment,
  type TeacherAssignmentSubmission,
} from '../teacher.types';

interface AssignmentsTabProps {
  groupId: string;
}

export function AssignmentsTab({ groupId }: AssignmentsTabProps) {
  const { lang } = useI18n();

  const [assignments, setAssignments] = useState<TeacherAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Assignment Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignmentFile, setAssignmentFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Submissions Drawer/Modal
  const [selectedAssignment, setSelectedAssignment] = useState<TeacherAssignment | null>(null);
  const [submissions, setSubmissions] = useState<TeacherAssignmentSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  // Grading State
  const [gradingSub, setGradingSub] = useState<TeacherAssignmentSubmission | null>(null);
  const [gradeValue, setGradeValue] = useState('100');
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackAudioFile, setFeedbackAudioFile] = useState<File | null>(null);
  const [gradingBusy, setGradingBusy] = useState(false);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ assignments: TeacherAssignment[] }>(
        `/api/assessments/groups/${groupId}/assignments`,
        { lang }
      );
      setAssignments(res.assignments ?? []);
    } finally {
      setLoading(false);
    }
  }, [groupId, lang]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (title.trim().length < 2) {
      setCreateError(lang === 'ar' ? 'يرجى إدخال عنوان المهمة.' : 'Please enter a title.');
      return;
    }

    setCreating(true);
    try {
      let fileKey: string | null = null;
      if (assignmentFile) {
        fileKey = await uploadFileToR2({
          groupId,
          kind: 'attachment',
          file: assignmentFile,
          lang,
        });
      }

      const dueAt = dueDate ? new Date(dueDate).getTime() : null;
      await apiFetch('/api/assessments/assignments', {
        method: 'POST',
        body: {
          groupId,
          title: title.trim(),
          description: description.trim() || null,
          fileKey,
          dueAt: dueAt && !Number.isNaN(dueAt) ? dueAt : null,
        },
        lang,
      });

      setTitle('');
      setDescription('');
      setDueDate('');
      setAssignmentFile(null);
      setCreateOpen(false);
      await loadAssignments();
    } catch (err) {
      setCreateError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر إنشاء المهمة.'
            : 'Unable to create assignment.'
      );
    } finally {
      setCreating(false);
    }
  };

  const openSubmissions = async (assignment: TeacherAssignment) => {
    setSelectedAssignment(assignment);
    setLoadingSubmissions(true);
    try {
      const res = await apiFetch<{ submissions: TeacherAssignmentSubmission[] }>(
        `/api/assessments/assignments/${assignment.id}/submissions`,
        { lang }
      );
      setSubmissions(res.submissions ?? []);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const openGrading = (sub: TeacherAssignmentSubmission) => {
    setGradingSub(sub);
    setGradeValue(sub.grade != null ? String(sub.grade) : '100');
    setFeedbackText(sub.feedbackText ?? '');
    setFeedbackAudioFile(null);
  };

  const handleGradeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!gradingSub || !selectedAssignment) return;

    setGradingBusy(true);
    try {
      let feedbackAudioKey: string | null = gradingSub.feedbackAudioKey ?? null;
      if (feedbackAudioFile) {
        feedbackAudioKey = await uploadFileToR2({
          groupId,
          kind: 'attachment',
          file: feedbackAudioFile,
          lang,
        });
      }

      await apiFetch(`/api/assessments/submissions/${gradingSub.id}/grade`, {
        method: 'POST',
        body: {
          grade: Math.max(0, Math.min(100, Number(gradeValue) || 0)),
          feedbackText: feedbackText.trim() || null,
          feedbackAudioKey,
        },
        lang,
      });

      setGradingSub(null);
      await openSubmissions(selectedAssignment);
    } finally {
      setGradingBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink-primary">
            {lang === 'ar' ? 'المهام' : 'Assignments'}
          </h2>
          <p className="text-xs text-ink-secondary">
            {lang === 'ar'
              ? 'إنشاء مهام للطلاب، مراجعة التسليمات، وإرسال التقييم والملاحظات الصوتية أو النصية.'
              : 'Create assignments, review student submissions, and send grades with text or audio feedback.'}
          </p>
        </div>

        <Button
          onClick={() => {
            setCreateError(null);
            setCreateOpen(true);
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          {lang === 'ar' ? 'إضافة مهمة جديدة' : 'New Assignment'}
        </Button>
      </div>

      {assignments.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد مهام بعد' : 'No assignments yet'}
          description={
            lang === 'ar'
              ? 'أنشئ أول مهمة لطلاب المجموعة.'
              : 'Create the first assignment for this group.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {assignments.map((item) => (
            <Card key={item.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-ink-primary">{item.title}</h3>
                {item.description && (
                  <p className="text-xs text-ink-secondary line-clamp-2">{item.description}</p>
                )}
                {item.dueAt && (
                  <p className="text-xs text-ink-muted">
                    {lang === 'ar' ? 'آخر موعد:' : 'Due:'}{' '}
                    {new Date(item.dueAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void openSubmissions(item)}
                >
                  {lang === 'ar' ? 'عرض التسليمات والتقييم' : 'View Submissions'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Assignment Modal */}
      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        title={lang === 'ar' ? 'إضافة مهمة جديدة' : 'New Assignment'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleCreateAssignment(e)} className="space-y-4">
          {createError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {createError}
            </div>
          )}

          <Input
            label={lang === 'ar' ? 'عنوان المهمة' : 'Assignment Title'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <Textarea
            label={lang === 'ar' ? 'التعليمات (اختياري)' : 'Instructions (optional)'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />

          <Input
            label={lang === 'ar' ? 'تاريخ التسليم (اختياري)' : 'Due Date (optional)'}
            type="datetime-local"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-primary">
              {lang === 'ar' ? 'ملف مرفق (اختياري)' : 'Attachment File (optional)'}
            </label>
            <input
              type="file"
              onChange={(e) => setAssignmentFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-ink-secondary file:me-3 file:rounded-lg file:border file:border-line-hairline file:bg-subtle file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={creating}>
              {lang === 'ar' ? 'إنشاء المهمة' : 'Create Assignment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submissions Modal */}
      <Modal
        open={Boolean(selectedAssignment)}
        onClose={() => {
          setSelectedAssignment(null);
          setGradingSub(null);
        }}
        title={
          selectedAssignment
            ? `${lang === 'ar' ? 'تسليمات:' : 'Submissions:'} ${selectedAssignment.title}`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {loadingSubmissions ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : submissions.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-muted">
            {lang === 'ar' ? 'لم يقم أي طالب بالتسليم بعد.' : 'No submissions yet.'}
          </p>
        ) : (
          <div className="space-y-4 max-h-[65vh] overflow-y-auto">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-line-hairline bg-subtle/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink-primary">
                      {sub.studentName}
                    </p>
                    <p className="text-xs text-ink-muted">{sub.studentEmail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {sub.grade != null ? (
                      <Badge variant="active">
                        <CheckCircle2 className="me-1 h-3 w-3" />
                        {sub.grade}/100
                      </Badge>
                    ) : (
                      <Badge variant="pending">
                        {lang === 'ar' ? 'بانتظار التقييم' : 'Pending Grade'}
                      </Badge>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => openGrading(sub)}>
                      {lang === 'ar' ? 'تقييم' : 'Grade'}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                  {sub.fileUrl && (
                    <a
                      href={sub.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-accent hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {lang === 'ar' ? 'ملف التسليم' : 'Submission File'}
                    </a>
                  )}
                  {sub.audioUrl && (
                    <audio controls src={sub.audioUrl} className="h-8 max-w-full" />
                  )}
                </div>

                {gradingSub?.id === sub.id && (
                  <form
                    onSubmit={(e) => void handleGradeSubmit(e)}
                    className="border-t border-line-hairline pt-3 space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        label={lang === 'ar' ? 'الدرجة (من 100)' : 'Grade (0-100)'}
                        type="number"
                        min={0}
                        max={100}
                        value={gradeValue}
                        onChange={(e) => setGradeValue(e.target.value)}
                        required
                      />
                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-primary">
                          <Mic className="h-3.5 w-3.5 text-accent" />
                          {lang === 'ar' ? 'ملاحظة صوتية (اختياري)' : 'Audio Feedback (optional)'}
                        </label>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={(e) => setFeedbackAudioFile(e.target.files?.[0] ?? null)}
                          className="block w-full text-xs text-ink-secondary file:me-2 file:rounded-lg file:border file:border-line-hairline file:bg-surface file:px-2.5 file:py-1 file:text-xs"
                        />
                      </div>
                    </div>

                    <Textarea
                      label={lang === 'ar' ? 'ملاحظات نصية' : 'Text Feedback'}
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      rows={2}
                    />

                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setGradingSub(null)}
                        disabled={gradingBusy}
                      >
                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                      </Button>
                      <Button type="submit" size="sm" loading={gradingBusy}>
                        {lang === 'ar' ? 'حفظ التقييم' : 'Save Grade'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
