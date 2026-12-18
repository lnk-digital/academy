import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  Download,
  FileText,
  Lock,
  Play,
  User as UserIcon,
} from 'lucide-react';
import { featuresConfig } from '@config/features.config';
import { platformConfig } from '@config/platform.config';
import { apiFetch, ApiError } from '../../core/api';
import { useAuth } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import {
  AppDownloadModal,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Spinner,
} from '../../components/ui';
import type { CourseDetailResponse } from './catalog.types';

function formatBillingLabel(
  billingModel: 'monthly' | 'one_time' | 'free',
  price: number,
  lang: 'ar' | 'en'
) {
  if (billingModel === 'free' || price === 0) {
    return lang === 'ar' ? 'مجاني' : 'Free';
  }
  if (billingModel === 'monthly') {
    return lang === 'ar' ? `${price} ج.م / شهرياً` : `${price} EGP / month`;
  }
  return lang === 'ar' ? `${price} ج.م / مرة واحدة` : `${price} EGP / one-time`;
}

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { lang, taxonomy } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<CourseDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [placementExamId, setPlacementExamId] = useState<string | null>(null);

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [launchPromptOpen, setLaunchPromptOpen] = useState(false);
  const [lastDeepLink, setLastDeepLink] = useState<string | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    setIsLoading(true);
    apiFetch<CourseDetailResponse>(`/api/catalog/courses/${courseId}`, {
      lang,
      skipAuth: true,
    })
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
                ? 'تعذر تحميل تفاصيل الكورس.'
                : 'Unable to load course details.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [courseId, lang]);

  useEffect(() => {
    if (!courseId || !user || !featuresConfig.placementTest) return;
    let active = true;
    apiFetch<{ exams: Array<{ id: string }> }>(
      `/api/assessments/exams?courseId=${encodeURIComponent(courseId)}&type=placement`,
      { lang }
    )
      .then((res) => {
        if (active && res.exams.length > 0) {
          setPlacementExamId(res.exams[0].id);
        }
      })
      .catch(() => {
        // Ignore if placement exam lookup is unavailable
      });

    return () => {
      active = false;
    };
  }, [courseId, user, lang]);

  const handleWatchFreeLecture = async (lectureId: string) => {
    setActionMessage(null);
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      const res = await apiFetch<{ deepLink: string }>('/api/player/launch', {
        method: 'POST',
        body: { lectureId },
        lang,
      });
      setLastDeepLink(res.deepLink);
      setLaunchPromptOpen(true);
      window.location.href = res.deepLink;
    } catch (err) {
      setActionMessage(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تشغيل المحاضرة.'
            : 'Unable to launch lecture.'
      );
    }
  };

  const handleDownloadAttachment = async (attachmentId: string) => {
    setActionMessage(null);
    try {
      const res = await apiFetch<{ downloadUrl: string }>(
        `/api/content/attachments/${attachmentId}/download`,
        { lang, skipAuth: !user }
      );
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setActionMessage(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل المرفق.'
            : 'Unable to download attachment.'
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={error ?? (lang === 'ar' ? 'الكورس غير موجود' : 'Course not found')}
          action={
            <Link to="/courses">
              <Button variant="secondary">
                {lang === 'ar' ? 'العودة إلى الكورسات' : 'Back to Courses'}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { course, groups } = data;
  const title = lang === 'ar' ? course.titleAr : course.titleEn;
  const description = lang === 'ar' ? course.descriptionAr : course.descriptionEn;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
      {/* Course Header */}
      <Card padded={false}>
        <div className="grid lg:grid-cols-12">
          <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-subtle border-b lg:border-b-0 lg:border-e border-line-hairline">
            {course.imageUrl ? (
              <img
                src={course.imageUrl}
                alt={title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[220px] items-center justify-center text-ink-muted">
                <BookOpen className="h-10 w-10" />
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{taxonomy('course', 'singular')}</Badge>
                {course.placementTestRequired && (
                  <Badge variant="pending">
                    {lang === 'ar' ? 'يتطلب اختبار تحديد مستوى' : 'Placement Test Available'}
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary">
                {title}
              </h1>
              {description && (
                <p className="text-sm sm:text-base text-ink-secondary leading-relaxed whitespace-pre-line">
                  {description}
                </p>
              )}
            </div>

            {featuresConfig.placementTest && (placementExamId || course.placementTestRequired) && (
              <div className="flex flex-wrap items-center gap-3 border-t border-line-hairline pt-4">
                {placementExamId ? (
                  <Link to={`/student/exams/${placementExamId}`}>
                    <Button
                      variant="secondary"
                      icon={<ClipboardCheck className="h-4 w-4 text-accent" />}
                    >
                      {lang === 'ar' ? 'ابدأ اختبار تحديد المستوى' : 'Take Placement Test'}
                    </Button>
                  </Link>
                ) : !user ? (
                  <Link to="/login">
                    <Button
                      variant="secondary"
                      icon={<ClipboardCheck className="h-4 w-4 text-accent" />}
                    >
                      {lang === 'ar'
                        ? 'سجّل الدخول لأداء اختبار تحديد المستوى'
                        : 'Sign in for Placement Test'}
                    </Button>
                  </Link>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </Card>

      {actionMessage && (
        <div className="rounded-xl border border-line-hairline bg-surface px-4 py-3 text-sm text-[var(--status-danger)]">
          {actionMessage}
        </div>
      )}

      {/* Groups & Full Syllabus */}
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {taxonomy('group', 'plural')} {lang === 'ar' ? 'والمحتوى الدراسي' : '& Syllabus'}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'استعرض المجموعات المتاحة والمنهج الكامل والمحاضرات المجانية قبل الاشتراك.'
              : 'Review available groups, full curriculum, and free preview lectures before enrolling.'}
          </p>
        </div>

        {groups.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title={
              lang === 'ar'
                ? `لا توجد ${taxonomy('group', 'plural')} متاحة حالياً`
                : `No ${taxonomy('group', 'plural').toLowerCase()} available right now`
            }
          />
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <Card key={group.id} className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-line-hairline pb-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-xl font-semibold text-ink-primary">{group.title}</h3>
                      <Badge variant={group.billingModel === 'free' ? 'free' : 'active'}>
                        {formatBillingLabel(group.billingModel, group.price, lang)}
                      </Badge>
                    </div>
                    {group.teacherName && (
                      <p className="inline-flex items-center gap-1.5 text-sm text-ink-secondary">
                        <UserIcon className="h-4 w-4 text-ink-muted" />
                        <span>{group.teacherName}</span>
                        {group.teacherProfile?.specialty && (
                          <span className="text-ink-muted">
                            — {group.teacherProfile.specialty}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={
                        user
                          ? `/student/checkout/${group.id}`
                          : '/login'
                      }
                    >
                      <Button>
                        {group.billingModel === 'free'
                          ? lang === 'ar'
                            ? 'انضم الآن'
                            : 'Join Now'
                          : lang === 'ar'
                            ? 'اشترك في المجموعة'
                            : 'Enroll in Group'}
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Syllabus: Lectures & Attachments */}
                {group.lectures.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    {lang === 'ar'
                      ? 'سيتم إضافة المحاضرات قريباً.'
                      : 'Lectures will be added soon.'}
                  </p>
                ) : (
                  <div className="divide-y divide-line-hairline">
                    {group.lectures.map((lecture, idx) => (
                      <div
                        key={lecture.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="space-y-2 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-ink-muted">
                              {idx + 1}.
                            </span>
                            <h4 className="text-sm sm:text-base font-medium text-ink-primary">
                              {lecture.title}
                            </h4>
                            {lecture.isFree ? (
                              <Badge variant="free">
                                {lang === 'ar' ? 'مجاني' : 'Free'}
                              </Badge>
                            ) : (
                              <Badge variant="neutral">
                                <Lock className="h-3 w-3 me-1" />
                                {lang === 'ar' ? 'للمشتركين' : 'Enrolled'}
                              </Badge>
                            )}
                          </div>

                          {lecture.description && (
                            <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                              {lecture.description}
                            </p>
                          )}

                          {lecture.attachments.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {lecture.attachments.map((att) => (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={() => void handleDownloadAttachment(att.id)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-ink-secondary hover:border-accent hover:text-ink-primary transition-colors"
                                >
                                  <FileText className="h-3.5 w-3.5 text-accent" />
                                  <span>{att.title}</span>
                                  {att.isFree && (
                                    <span className="text-[11px] text-accent">
                                      ({lang === 'ar' ? 'مجاني' : 'Free'})
                                    </span>
                                  )}
                                  <Download className="h-3 w-3 text-ink-muted" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {lecture.isFree && (
                          <div className="shrink-0">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void handleWatchFreeLecture(lecture.id)}
                              icon={<Play className="h-3.5 w-3.5 text-accent" />}
                            >
                              {lang === 'ar' ? 'مشاهدة مجانية' : 'Watch Free'}
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Secure Player Fallback Prompt */}
      <Modal
        open={launchPromptOpen}
        onClose={() => setLaunchPromptOpen(false)}
        title={
          lang === 'ar'
            ? `فتح ${platformConfig.lnkPlayer.appName}`
            : `Opening ${platformConfig.lnkPlayer.appName}`
        }
        description={
          lang === 'ar'
            ? 'إذا لم يفتح تطبيق المشاهدة تلقائياً، يمكنك إعادة المحاولة أو تحميل التطبيق أولاً.'
            : 'If the viewing app did not open automatically, you can retry or download the app first.'
        }
      >
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button
            variant="secondary"
            onClick={() => {
              setLaunchPromptOpen(false);
              setDownloadModalOpen(true);
            }}
          >
            {lang === 'ar' ? 'تحميل التطبيق' : 'Download App'}
          </Button>
          {lastDeepLink && (
            <Button
              onClick={() => {
                window.location.href = lastDeepLink;
              }}
            >
              {lang === 'ar' ? 'فتح التطبيق مرة أخرى' : 'Open App Again'}
            </Button>
          )}
        </div>
      </Modal>

      <AppDownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />
    </div>
  );
}
