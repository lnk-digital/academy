import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Plus,
  Trash2,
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
  Select,
  Spinner,
} from '../../../components/ui';
import type {
  TeacherExamItem,
  TeacherExamQuestion,
  TeacherGroupSummaryItem,
  TeacherPlacementRule,
} from '../teacher.types';

interface ExamsTabProps {
  groupId: string;
  courseId: string;
}

function examTypeLabel(type: TeacherExamItem['type'], lang: 'ar' | 'en') {
  if (type === 'placement') return lang === 'ar' ? 'تحديد مستوى' : 'Placement';
  if (type === 'final') return lang === 'ar' ? 'نهائي' : 'Final';
  return lang === 'ar' ? 'اختبار دوري' : 'Regular';
}

export function ExamsTab({ groupId, courseId }: ExamsTabProps) {
  const { lang } = useI18n();

  const [exams, setExams] = useState<TeacherExamItem[]>([]);
  const [teacherGroups, setTeacherGroups] = useState<TeacherGroupSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExam, setSelectedExam] = useState<TeacherExamItem | null>(null);
  const [questions, setQuestions] = useState<TeacherExamQuestion[]>([]);
  const [rules, setRules] = useState<TeacherPlacementRule[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Create/Edit Exam Modal
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examType, setExamType] = useState<'placement' | 'regular' | 'final'>('regular');
  const [passingScore, setPassingScore] = useState('60');
  const [scheduledDate, setScheduledDate] = useState('');
  const [savingExam, setSavingExam] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);

  // MCQ Question Builder
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState<string | null>(null);

  // Placement Rule Builder
  const [minScore, setMinScore] = useState('0');
  const [maxScore, setMaxScore] = useState('100');
  const [targetGroupId, setTargetGroupId] = useState(groupId);
  const [recommendationText, setRecommendationText] = useState('');
  const [savingRule, setSavingRule] = useState(false);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const [examsRes, groupsRes] = await Promise.all([
        apiFetch<{ exams: TeacherExamItem[] }>(
          `/api/assessments/exams?groupId=${encodeURIComponent(groupId)}`,
          { lang }
        ),
        apiFetch<{ groups: TeacherGroupSummaryItem[] }>('/api/catalog/teacher/groups', { lang }),
      ]);
      setExams(examsRes.exams ?? []);
      setTeacherGroups(groupsRes.groups ?? []);
    } finally {
      setLoading(false);
    }
  }, [groupId, lang]);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const openExamBuilder = async (exam: TeacherExamItem) => {
    setSelectedExam(exam);
    setLoadingDetails(true);
    try {
      const res = await apiFetch<{
        exam: TeacherExamItem;
        questions: TeacherExamQuestion[];
        placementRules: TeacherPlacementRule[];
      }>(`/api/assessments/exams/${exam.id}/manage`, { lang });
      setSelectedExam(res.exam);
      setQuestions(res.questions ?? []);
      setRules(res.placementRules ?? []);
    } finally {
      setLoadingDetails(false);
    }
  };

  const openCreateModal = () => {
    setEditingExamId(null);
    setExamTitle('');
    setExamType('regular');
    setPassingScore('60');
    setScheduledDate('');
    setExamError(null);
    setExamModalOpen(true);
  };

  const openEditModal = (exam: TeacherExamItem) => {
    setEditingExamId(exam.id);
    setExamTitle(exam.title);
    setExamType(exam.type);
    setPassingScore(String(exam.passingScore));
    setScheduledDate(
      exam.scheduledAt ? new Date(exam.scheduledAt).toISOString().slice(0, 16) : ''
    );
    setExamError(null);
    setExamModalOpen(true);
  };

  const handleSaveExam = async (e: FormEvent) => {
    e.preventDefault();
    setExamError(null);
    if (examTitle.trim().length < 2) {
      setExamError(lang === 'ar' ? 'يرجى إدخال عنوان الاختبار.' : 'Please enter an exam title.');
      return;
    }

    setSavingExam(true);
    try {
      const scheduledAt = scheduledDate ? new Date(scheduledDate).getTime() : null;
      const payload = {
        courseId,
        groupId,
        title: examTitle.trim(),
        type: examType,
        passingScore: Number(passingScore) || 60,
        scheduledAt: scheduledAt && !Number.isNaN(scheduledAt) ? scheduledAt : null,
      };

      if (editingExamId) {
        const res = await apiFetch<{ exam: TeacherExamItem }>(
          `/api/assessments/exams/${editingExamId}`,
          { method: 'PATCH', body: payload, lang }
        );
        if (selectedExam?.id === editingExamId) {
          setSelectedExam(res.exam);
        }
      } else {
        const res = await apiFetch<{ exam: TeacherExamItem }>('/api/assessments/exams', {
          method: 'POST',
          body: payload,
          lang,
        });
        await openExamBuilder(res.exam);
      }

      setExamModalOpen(false);
      await loadExams();
    } catch (err) {
      setExamError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ الاختبار.'
            : 'Unable to save exam.'
      );
    } finally {
      setSavingExam(false);
    }
  };

  const handleDeleteExam = async (examId: string) => {
    await apiFetch(`/api/assessments/exams/${examId}`, { method: 'DELETE', lang });
    if (selectedExam?.id === examId) {
      setSelectedExam(null);
    }
    await loadExams();
  };

  const handleAddQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedExam) return;
    setQuestionError(null);

    const cleanedOptions = options.map((o) => o.trim()).filter(Boolean);
    if (questionText.trim().length < 2 || cleanedOptions.length < 2) {
      setQuestionError(
        lang === 'ar'
          ? 'يرجى كتابة نص السؤال وإضافة خيارين على الأقل.'
          : 'Please enter a question and at least two options.'
      );
      return;
    }

    const safeCorrectIndex = Math.min(correctIndex, cleanedOptions.length - 1);
    setSavingQuestion(true);
    try {
      await apiFetch(`/api/assessments/exams/${selectedExam.id}/questions`, {
        method: 'POST',
        body: {
          question: questionText.trim(),
          options: cleanedOptions,
          correctOptionIndex: safeCorrectIndex,
          sortOrder: questions.length,
        },
        lang,
      });
      setQuestionText('');
      setOptions(['', '']);
      setCorrectIndex(0);
      await openExamBuilder(selectedExam);
    } catch (err) {
      setQuestionError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر إضافة السؤال.'
            : 'Unable to add question.'
      );
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!selectedExam) return;
    await apiFetch(`/api/assessments/questions/${questionId}`, { method: 'DELETE', lang });
    await openExamBuilder(selectedExam);
  };

  const handleAddRule = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !recommendationText.trim()) return;
    setSavingRule(true);
    try {
      await apiFetch(`/api/assessments/exams/${selectedExam.id}/placement-rules`, {
        method: 'POST',
        body: {
          minScore: Number(minScore) || 0,
          maxScore: Number(maxScore) || 100,
          targetGroupId,
          recommendationText: recommendationText.trim(),
        },
        lang,
      });
      setRecommendationText('');
      await openExamBuilder(selectedExam);
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (!selectedExam) return;
    await apiFetch(`/api/assessments/placement-rules/${ruleId}`, {
      method: 'DELETE',
      lang,
    });
    await openExamBuilder(selectedExam);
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
            {lang === 'ar' ? 'الامتحانات (اختيار من متعدد)' : 'Exams (MCQ)'}
          </h2>
          <p className="text-xs text-ink-secondary">
            {lang === 'ar'
              ? 'أنشئ اختبارات تحديد المستوى، الاختبارات الدورية، أو الاختبار النهائي.'
              : 'Create placement, regular, or final MCQ exams.'}
          </p>
        </div>

        <Button onClick={openCreateModal} icon={<Plus className="h-4 w-4" />}>
          {lang === 'ar' ? 'إنشاء امتحان جديد' : 'Create Exam'}
        </Button>
      </div>

      {exams.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد امتحانات بعد' : 'No exams yet'}
          description={
            lang === 'ar'
              ? 'أنشئ أول امتحان وأضف أسئلة الاختيار من متعدد.'
              : 'Create your first exam and add multiple-choice questions.'
          }
          action={
            <Button onClick={openCreateModal} icon={<Plus className="h-4 w-4" />}>
              {lang === 'ar' ? 'إنشاء امتحان جديد' : 'Create Exam'}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Exam List */}
          <div className="lg:col-span-5 space-y-3">
            {exams.map((exam) => {
              const active = selectedExam?.id === exam.id;
              return (
                <Card
                  key={exam.id}
                  className={`p-4 cursor-pointer transition-colors ${
                    active ? 'border-accent bg-accent-soft/20' : 'hover:border-accent/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void openExamBuilder(exam)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink-primary">
                          {exam.title}
                        </h3>
                        <Badge variant="neutral">{examTypeLabel(exam.type, lang)}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        {lang === 'ar'
                          ? `درجة النجاح: ${exam.passingScore}%`
                          : `Passing score: ${exam.passingScore}%`}
                      </p>
                    </button>

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditModal(exam)}
                        aria-label={lang === 'ar' ? 'تعديل' : 'Edit'}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteExam(exam.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Selected Exam Question & Placement Builder */}
          <div className="lg:col-span-7">
            {!selectedExam ? (
              <Card className="p-8 text-center text-sm text-ink-muted">
                {lang === 'ar'
                  ? 'اختر امتحاناً من القائمة لإضافة الأسئلة وتعديلها.'
                  : 'Select an exam from the list to manage its questions.'}
              </Card>
            ) : loadingDetails ? (
              <Card className="flex justify-center p-10">
                <Spinner />
              </Card>
            ) : (
              <div className="space-y-6">
                {/* MCQ Builder */}
                <Card className="p-5 space-y-4">
                  <h3 className="text-base font-semibold text-ink-primary">
                    {lang === 'ar' ? 'إضافة سؤال اختيار من متعدد' : 'Add MCQ Question'}
                  </h3>

                  <form onSubmit={(e) => void handleAddQuestion(e)} className="space-y-3">
                    {questionError && (
                      <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                        {questionError}
                      </div>
                    )}

                    <Input
                      label={lang === 'ar' ? 'نص السؤال' : 'Question Text'}
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      required
                    />

                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-ink-secondary">
                        {lang === 'ar'
                          ? 'الخيارات (حدد الإجابة الصحيحة)'
                          : 'Options (select the correct answer)'}
                      </label>
                      {options.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="correctOption"
                            checked={correctIndex === idx}
                            onChange={() => setCorrectIndex(idx)}
                            className="h-4 w-4 accent-[#C25E2E]"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const next = [...options];
                              next[idx] = e.target.value;
                              setOptions(next);
                            }}
                            placeholder={`${lang === 'ar' ? 'خيار' : 'Option'} ${idx + 1}`}
                            className="flex-1 rounded-lg border border-line-hairline bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none"
                          />
                          {options.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = options.filter((_, i) => i !== idx);
                                setOptions(next);
                                if (correctIndex >= next.length) {
                                  setCorrectIndex(0);
                                }
                              }}
                              className="text-ink-muted hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setOptions([...options, ''])}
                        icon={<Plus className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'إضافة خيار' : 'Add Option'}
                      </Button>
                    </div>

                    <div className="flex justify-end">
                      <Button type="submit" size="sm" loading={savingQuestion}>
                        {lang === 'ar' ? 'إضافة السؤال' : 'Add Question'}
                      </Button>
                    </div>
                  </form>

                  {/* Questions List */}
                  <div className="border-t border-line-hairline pt-4 space-y-3">
                    <p className="text-xs font-semibold text-ink-muted">
                      {lang === 'ar'
                        ? `الأسئلة المضافة (${questions.length})`
                        : `Questions (${questions.length})`}
                    </p>
                    {questions.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-line-hairline bg-subtle/40 p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-ink-primary">
                            {qIdx + 1}. {q.question}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleDeleteQuestion(q.id)}
                            className="text-ink-muted hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <ul className="space-y-1 text-xs">
                          {q.options.map((opt, oIdx) => (
                            <li
                              key={oIdx}
                              className={`flex items-center gap-1.5 ${
                                oIdx === q.correctOptionIndex
                                  ? 'font-semibold text-accent'
                                  : 'text-ink-secondary'
                              }`}
                            >
                              {oIdx === q.correctOptionIndex && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span>{opt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Placement Rules (Only for placement exams) */}
                {selectedExam.type === 'placement' && (
                  <Card className="p-5 space-y-4">
                    <h3 className="text-base font-semibold text-ink-primary">
                      {lang === 'ar' ? 'قواعد التوجيه (تحديد المستوى)' : 'Placement Rules'}
                    </h3>

                    <form onSubmit={(e) => void handleAddRule(e)} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label={lang === 'ar' ? 'أقل درجة (%)' : 'Min Score (%)'}
                          type="number"
                          min={0}
                          max={100}
                          value={minScore}
                          onChange={(e) => setMinScore(e.target.value)}
                        />
                        <Input
                          label={lang === 'ar' ? 'أعلى درجة (%)' : 'Max Score (%)'}
                          type="number"
                          min={0}
                          max={100}
                          value={maxScore}
                          onChange={(e) => setMaxScore(e.target.value)}
                        />
                      </div>

                      <Select
                        label={lang === 'ar' ? 'المجموعة المقترحة' : 'Target Group'}
                        value={targetGroupId}
                        onChange={(e) => setTargetGroupId(e.target.value)}
                        options={teacherGroups.map((g) => ({
                          value: g.id,
                          label: g.title,
                        }))}
                      />

                      <Input
                        label={lang === 'ar' ? 'نص التوصية للطالب' : 'Recommendation Text'}
                        value={recommendationText}
                        onChange={(e) => setRecommendationText(e.target.value)}
                        placeholder={
                          lang === 'ar'
                            ? 'مثال: نوصي بالانضمام إلى المستوى المتوسط.'
                            : 'e.g. Recommended for Intermediate Group.'
                        }
                        required
                      />

                      <div className="flex justify-end">
                        <Button type="submit" size="sm" loading={savingRule}>
                          {lang === 'ar' ? 'إضافة القاعدة' : 'Add Rule'}
                        </Button>
                      </div>
                    </form>

                    {rules.length > 0 && (
                      <div className="border-t border-line-hairline pt-3 space-y-2">
                        {rules.map((rule) => (
                          <div
                            key={rule.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-line-hairline bg-subtle/40 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-ink-primary">
                                {rule.minScore}% – {rule.maxScore}%
                              </span>
                              <p className="text-ink-secondary">{rule.recommendationText}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteRule(rule.id)}
                              className="text-ink-muted hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create/Edit Exam Modal */}
      <Modal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title={
          editingExamId
            ? lang === 'ar'
              ? 'تعديل الامتحان'
              : 'Edit Exam'
            : lang === 'ar'
              ? 'إنشاء امتحان جديد'
              : 'Create New Exam'
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSaveExam(e)} className="space-y-4">
          {examError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {examError}
            </div>
          )}

          <Input
            label={lang === 'ar' ? 'عنوان الامتحان' : 'Exam Title'}
            value={examTitle}
            onChange={(e) => setExamTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label={lang === 'ar' ? 'نوع الامتحان' : 'Exam Type'}
              value={examType}
              onChange={(e) =>
                setExamType(e.target.value as 'placement' | 'regular' | 'final')
              }
              options={[
                { value: 'regular', label: lang === 'ar' ? 'اختبار دوري' : 'Regular' },
                { value: 'placement', label: lang === 'ar' ? 'تحديد مستوى' : 'Placement' },
                { value: 'final', label: lang === 'ar' ? 'امتحان نهائي' : 'Final' },
              ]}
            />

            <Input
              label={lang === 'ar' ? 'درجة النجاح (%)' : 'Passing Score (%)'}
              type="number"
              min={0}
              max={100}
              value={passingScore}
              onChange={(e) => setPassingScore(e.target.value)}
            />
          </div>

          <Input
            label={lang === 'ar' ? 'الموعد (اختياري)' : 'Scheduled Date (optional)'}
            type="datetime-local"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExamModalOpen(false)}
              disabled={savingExam}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={savingExam}>
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
