import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, EmptyState, Spinner } from '../../components/ui';
import type { ExamSubmitResponse, ExamTakeResponse } from './student.types';

export function ExamTakePage() {
  const { examId } = useParams<{ examId: string }>();
  const { lang } = useI18n();

  const [data, setData] = useState<ExamTakeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<ExamSubmitResponse | null>(null);

  useEffect(() => {
    if (!examId) return;
    let active = true;
    setIsLoading(true);

    apiFetch<ExamTakeResponse>(`/api/assessments/exams/${examId}/take`, { lang })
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
                ? 'تعذر تحميل الاختبار.'
                : 'Unable to load exam.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [examId, lang]);

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!examId || !data) return;

    setSubmitError(null);
    if (Object.keys(answers).length < data.questions.length) {
      setSubmitError(
        lang === 'ar'
          ? 'يرجى الإجابة على جميع الأسئلة قبل تسليم الاختبار.'
          : 'Please answer all questions before submitting.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch<ExamSubmitResponse>(
        `/api/assessments/exams/${examId}/submit`,
        {
          method: 'POST',
          body: { answers },
          lang,
        }
      );
      setResult(res);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تسليم الاختبار.'
            : 'Unable to submit exam.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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
        icon={<ClipboardCheck className="h-5 w-5" />}
        title={error ?? (lang === 'ar' ? 'الاختبار غير متاح' : 'Exam unavailable')}
        action={
          <Link to="/student">
            <Button variant="secondary">
              {lang === 'ar' ? 'العودة للرئيسية' : 'Back to Dashboard'}
            </Button>
          </Link>
        }
      />
    );
  }

  const { exam, questions } = data;
  const examTypeLabel =
    exam.type === 'placement'
      ? lang === 'ar'
        ? 'اختبار تحديد مستوى'
        : 'Placement Test'
      : exam.type === 'final'
        ? lang === 'ar'
          ? 'اختبار نهائي'
          : 'Final Exam'
        : lang === 'ar'
          ? 'اختبار دوري'
          : 'Quiz';

  if (result) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-4">
        <Card className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
            {result.passed ? (
              <CheckCircle2 className="h-7 w-7" />
            ) : (
              <XCircle className="h-7 w-7 text-[var(--status-danger)]" />
            )}
          </div>

          <div className="space-y-2">
            <Badge variant={result.passed ? 'active' : 'rejected'}>
              {result.passed
                ? lang === 'ar'
                  ? 'ناجح'
                  : 'Passed'
                : lang === 'ar'
                  ? 'لم يجتز'
                  : 'Not Passed'}
            </Badge>
            <h1 className="text-2xl font-semibold text-ink-primary">{exam.title}</h1>
            <p className="text-3xl font-bold text-accent">{result.score}%</p>
            <p className="text-sm text-ink-secondary">
              {lang === 'ar'
                ? `الإجابات الصحيحة: ${result.correctCount} من ${result.totalQuestions}`
                : `Correct answers: ${result.correctCount} of ${result.totalQuestions}`}
            </p>
          </div>

          {exam.type === 'placement' &&
            result.recommendations &&
            result.recommendations.length > 0 && (
              <div className="space-y-3 border-t border-line-hairline pt-6 text-start">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-accent" />
                  <h2 className="text-base font-semibold text-ink-primary">
                    {lang === 'ar' ? 'المجموعة المرشحة لمستواك' : 'Recommended Group(s)'}
                  </h2>
                </div>
                {result.recommendations.map((rec) => (
                  <div
                    key={rec.targetGroupId}
                    className="flex flex-col gap-3 rounded-xl border border-line-hairline bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-ink-primary">{rec.groupTitle}</p>
                      <p className="text-xs text-ink-secondary">{rec.recommendationText}</p>
                    </div>
                    <Link to={`/student/checkout/${rec.targetGroupId}`}>
                      <Button size="sm">
                        {lang === 'ar' ? 'اشترك الآن' : 'Enroll Now'}
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {exam.groupId ? (
              <Link to={`/student/groups/${exam.groupId}`}>
                <Button variant="secondary">
                  {lang === 'ar' ? 'العودة إلى المجموعة' : 'Back to Group'}
                </Button>
              </Link>
            ) : (
              <Link to="/courses">
                <Button variant="secondary">
                  {lang === 'ar' ? 'تصفح الكورسات' : 'Browse Courses'}
                </Button>
              </Link>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Badge variant="neutral">{examTypeLabel}</Badge>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">{exam.title}</h1>
        <p className="text-sm text-ink-secondary">
          {lang === 'ar'
            ? `درجة النجاح المطلوبة: ${exam.passingScore}% — عدد الأسئلة: ${questions.length}`
            : `Passing score: ${exam.passingScore}% — Questions: ${questions.length}`}
        </p>
      </div>

      {questions.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" />}
          title={lang === 'ar' ? 'لا توجد أسئلة مضافة بعد' : 'No questions added yet'}
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {questions.map((q, qIdx) => (
            <Card key={q.id} className="space-y-4">
              <p className="text-base font-medium text-ink-primary">
                <span className="text-accent me-2">{qIdx + 1}.</span>
                {q.question}
              </p>

              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const selected = answers[q.id] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                        selected
                          ? 'border-accent bg-accent-soft/50 text-ink-primary font-medium'
                          : 'border-line-hairline bg-canvas text-ink-secondary hover:bg-subtle'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${q.id}`}
                        checked={selected}
                        onChange={() => handleSelectOption(q.id, optIdx)}
                        className="accent-[var(--accent)]"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </Card>
          ))}

          {submitError && (
            <p className="text-sm text-[var(--status-danger)]">{submitError}</p>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="lg" loading={isSubmitting}>
              {lang === 'ar' ? 'تسليم الإجابات' : 'Submit Answers'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
