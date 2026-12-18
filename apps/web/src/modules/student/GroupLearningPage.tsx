import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Megaphone,
  MessageCircle,
  Play,
  Printer,
  StickyNote,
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
  Textarea,
} from '../../components/ui';
import type {
  CourseDetailGroup,
  CourseDetailResponse,
  LandingDataResponse,
} from '../catalog/catalog.types';
import type {
  GroupAnnouncement,
  GroupExamSummary,
  GroupProgressResponse,
  IssuedCertificate,
  MyEnrollmentsResponse,
  StudentSubscription,
} from './student.types';

export function GroupLearningPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { lang } = useI18n();
  const { user } = useAuth();

  const [group, setGroup] = useState<CourseDetailGroup | null>(null);
  const [courseTitle, setCourseTitle] = useState<string>('');
  const [subscription, setSubscription] = useState<StudentSubscription | null>(null);
  const [progress, setProgress] = useState<GroupProgressResponse | null>(null);
  const [announcements, setAnnouncements] = useState<GroupAnnouncement[]>([]);
  const [exams, setExams] = useState<GroupExamSummary[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Player launch fallback
  const [launchPromptOpen, setLaunchPromptOpen] = useState(false);
  const [lastDeepLink, setLastDeepLink] = useState<string | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  // Lecture personal note modal
  const [noteLectureId, setNoteLectureId] = useState<string | null>(null);
  const [noteLectureTitle, setNoteLectureTitle] = useState<string>('');
  const [noteText, setNoteText] = useState('');
  const [loadingNote, setLoadingNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  // One-time chat link reveal
  const [revealedChatLink, setRevealedChatLink] = useState<string | null>(null);
  const [revealingChat, setRevealingChat] = useState(false);

  // Certificate
  const [certificate, setCertificate] = useState<IssuedCertificate | null>(null);
  const [issuingCert, setIssuingCert] = useState(false);
  const [certModalOpen, setCertModalOpen] = useState(false);

  const loadGroupWorkspace = useCallback(async () => {
    if (!groupId) return;
    setIsLoading(true);
    setError(null);

    try {
      const [landingRes, enrollmentsRes] = await Promise.all([
        apiFetch<LandingDataResponse>('/api/catalog/landing', { lang, skipAuth: true }),
        apiFetch<MyEnrollmentsResponse>('/api/enrollments/my', { lang }),
      ]);

      const groupSummary = landingRes.groups.find((g) => g.id === groupId);
      const mySub = enrollmentsRes.subscriptions.find(
        (s) => s.groupId === groupId && s.status === 'active'
      );

      const courseId = groupSummary?.courseId ?? mySub?.courseId;
      if (!courseId) {
        setError(lang === 'ar' ? 'المجموعة غير موجودة.' : 'Group not found.');
        return;
      }

      setSubscription(mySub ?? null);

      const courseDetail = await apiFetch<CourseDetailResponse>(
        `/api/catalog/courses/${courseId}`,
        { lang, skipAuth: true }
      );
      const foundGroup = courseDetail.groups.find((g) => g.id === groupId) ?? null;
      setGroup(foundGroup);
      setCourseTitle(
        lang === 'ar' ? courseDetail.course.titleAr : courseDetail.course.titleEn
      );

      const [progRes, annRes, examsRes] = await Promise.allSettled([
        apiFetch<GroupProgressResponse>(`/api/assessments/groups/${groupId}/progress`, { lang }),
        apiFetch<{ announcements: GroupAnnouncement[] }>(
          `/api/content/groups/${groupId}/announcements`,
          { lang }
        ),
        apiFetch<{ exams: GroupExamSummary[] }>(
          `/api/assessments/exams?groupId=${encodeURIComponent(groupId)}`,
          { lang }
        ),
      ]);

      if (progRes.status === 'fulfilled') setProgress(progRes.value);
      if (annRes.status === 'fulfilled') setAnnouncements(annRes.value.announcements);
      if (examsRes.status === 'fulfilled') setExams(examsRes.value.exams);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل محتوى المجموعة.'
            : 'Unable to load group content.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [groupId, lang]);

  useEffect(() => {
    void loadGroupWorkspace();
  }, [loadGroupWorkspace]);

  const handleWatchLecture = async (lectureId: string) => {
    setActionError(null);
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
      setActionError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تشغيل المحاضرة.'
            : 'Unable to launch lecture.'
      );
    }
  };

  const handleDownloadAttachment = async (attachmentId: string) => {
    setActionError(null);
    try {
      const res = await apiFetch<{ downloadUrl: string }>(
        `/api/content/attachments/${attachmentId}/download`,
        { lang }
      );
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل المرفق.'
            : 'Unable to download attachment.'
      );
    }
  };

  const handleOpenNote = async (lectureId: string, title: string) => {
    setNoteLectureId(lectureId);
    setNoteLectureTitle(title);
    setLoadingNote(true);
    try {
      const res = await apiFetch<{ note: { note: string } | null }>(
        `/api/content/lectures/${lectureId}/my-note`,
        { lang }
      );
      setNoteText(res.note?.note ?? '');
    } catch {
      setNoteText('');
    } finally {
      setLoadingNote(false);
    }
  };

  const handleSaveNote = async () => {
    if (!noteLectureId) return;
    setSavingNote(true);
    try {
      await apiFetch(`/api/content/lectures/${noteLectureId}/my-note`, {
        method: 'PUT',
        body: { note: noteText },
        lang,
      });
      setNoteLectureId(null);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ الملاحظة.'
            : 'Unable to save note.'
      );
    } finally {
      setSavingNote(false);
    }
  };

  const handleRevealChatLink = async () => {
    if (!subscription) return;
    setRevealingChat(true);
    setActionError(null);
    try {
      const res = await apiFetch<{ chatLink: string }>(
        `/api/enrollments/subscriptions/${subscription.id}/chat-link`,
        { method: 'POST', lang }
      );
      setRevealedChatLink(res.chatLink);
      setSubscription((prev) => (prev ? { ...prev, chatLinkViewed: true } : prev));
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر عرض رابط المجموعة.'
            : 'Unable to open group chat link.'
      );
    } finally {
      setRevealingChat(false);
    }
  };

  const handleIssueCertificate = async () => {
    if (!groupId) return;
    setIssuingCert(true);
    setActionError(null);
    try {
      const res = await apiFetch<{ certificate: IssuedCertificate }>(
        `/api/assessments/groups/${groupId}/certificate`,
        { method: 'POST', lang }
      );
      setCertificate(res.certificate);
      setCertModalOpen(true);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر استخراج الشهادة حالياً.'
            : 'Unable to issue certificate.'
      );
    } finally {
      setIssuingCert(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !group) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title={error ?? (lang === 'ar' ? 'المجموعة غير موجودة' : 'Group not found')}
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

  const isSubscribed = Boolean(subscription);
  const watchedSet = new Set(progress?.watchedLectures.map((l) => l.id) ?? []);
  const pct = progress?.completionPercentage ?? 0;

  return (
    <div className="space-y-8">
      {/* Header & Progress */}
      <Card className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-muted">{courseTitle}</p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              {group.title}
            </h1>
            {group.teacherName && (
              <p className="text-sm text-ink-secondary">{group.teacherName}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSubscribed && (
              <Link to={`/student/checkout/${group.id}`}>
                <Button>
                  {lang === 'ar' ? 'اشترك في المجموعة' : 'Subscribe to Group'}
                </Button>
              </Link>
            )}

            {/* One-time WhatsApp/Telegram Link (hidden completely if unconfigured or already viewed) */}
            {featuresConfig.whatsappOrTelegramLink &&
              subscription &&
              subscription.hasChatLink &&
              !subscription.chatLinkViewed &&
              !revealedChatLink && (
                <Button
                  variant="secondary"
                  loading={revealingChat}
                  onClick={() => void handleRevealChatLink()}
                  icon={<MessageCircle className="h-4 w-4 text-accent" />}
                >
                  {subscription.chatLinkType === 'telegram'
                    ? lang === 'ar'
                      ? 'رابط جروب التليجرام (مرة واحدة)'
                      : 'Telegram Group (One-Time)'
                    : lang === 'ar'
                      ? 'رابط جروب الواتساب (مرة واحدة)'
                      : 'WhatsApp Group (One-Time)'}
                </Button>
              )}

            {featuresConfig.certificates && isSubscribed && (
              <Button
                variant="secondary"
                loading={issuingCert}
                onClick={() => void handleIssueCertificate()}
                icon={<Award className="h-4 w-4 text-accent" />}
              >
                {lang === 'ar' ? 'استخراج الشهادة' : 'Get Certificate'}
              </Button>
            )}
          </div>
        </div>

        {revealedChatLink && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/40 bg-accent-soft/30 px-4 py-3">
            <p className="text-sm text-ink-primary">
              {lang === 'ar'
                ? 'تم فتح رابط المجموعة (يُعرض هذه المرة فقط):'
                : 'Group chat link unlocked (shown once):'}
            </p>
            <a
              href={revealedChatLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
            >
              <span>{lang === 'ar' ? 'انضم الآن' : 'Join Now'}</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        )}

        {isSubscribed && progress && (
          <div className="space-y-1.5 border-t border-line-hairline pt-4">
            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>{lang === 'ar' ? 'تقدمك في المجموعة' : 'Group Progress'}</span>
              <span className="font-semibold text-ink-primary">
                {progress.watchedCount} / {progress.totalLectures} ({pct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        )}
      </Card>

      {actionError && (
        <div className="rounded-xl border border-line-hairline bg-surface px-4 py-3 text-sm text-[var(--status-danger)]">
          {actionError}
        </div>
      )}

      {/* Lectures List */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-ink-primary">
          {lang === 'ar' ? 'المحاضرات' : 'Lectures'}
        </h2>

        {group.lectures.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title={lang === 'ar' ? 'لا توجد محاضرات مضافة بعد' : 'No lectures added yet'}
          />
        ) : (
          <div className="space-y-4">
            {group.lectures.map((lecture, idx) => {
              const canWatch = isSubscribed || lecture.isFree;
              const isWatched = watchedSet.has(lecture.id);

              return (
                <Card key={lecture.id} className="space-y-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-4 min-w-0 flex-1">
                      {lecture.thumbnailUrl ? (
                        <img
                          src={lecture.thumbnailUrl}
                          alt={lecture.title}
                          className="h-20 w-32 shrink-0 rounded-lg border border-line-hairline object-cover bg-subtle"
                        />
                      ) : (
                        <div className="hidden sm:flex h-20 w-32 shrink-0 items-center justify-center rounded-lg border border-line-hairline bg-subtle text-ink-muted">
                          <Play className="h-6 w-6" />
                        </div>
                      )}

                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-ink-muted">
                            {idx + 1}.
                          </span>
                          <h3 className="text-base font-semibold text-ink-primary">
                            {lecture.title}
                          </h3>
                          {lecture.isFree ? (
                            <Badge variant="free">
                              {lang === 'ar' ? 'مجاني' : 'Free'}
                            </Badge>
                          ) : (
                            <Badge variant="neutral">
                              {lang === 'ar' ? 'مدفوع' : 'Paid'}
                            </Badge>
                          )}
                          {isWatched && (
                            <Badge variant="active">
                              <CheckCircle2 className="h-3 w-3 me-1" />
                              {lang === 'ar' ? 'تمت المشاهدة' : 'Watched'}
                            </Badge>
                          )}
                        </div>

                        {lecture.description && (
                          <p className="text-sm text-ink-secondary leading-relaxed">
                            {lecture.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canWatch ? (
                        <Button
                          size="sm"
                          onClick={() => void handleWatchLecture(lecture.id)}
                          icon={<Play className="h-3.5 w-3.5" />}
                        >
                          {lang === 'ar' ? 'مشاهدة المحاضرة' : 'Watch Lecture'}
                        </Button>
                      ) : (
                        <Link to={`/student/checkout/${group.id}`}>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Lock className="h-3.5 w-3.5" />}
                          >
                            {lang === 'ar' ? 'اشترك للمشاهدة' : 'Subscribe to Watch'}
                          </Button>
                        </Link>
                      )}

                      {isSubscribed && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleOpenNote(lecture.id, lecture.title)}
                          icon={<StickyNote className="h-3.5 w-3.5" />}
                        >
                          {lang === 'ar' ? 'ملاحظاتي' : 'My Note'}
                        </Button>
                      )}
                    </div>
                  </div>

                  {lecture.attachments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-line-hairline pt-3">
                      {lecture.attachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => void handleDownloadAttachment(att.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-accent hover:text-ink-primary transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5 text-accent" />
                          <span>{att.title}</span>
                          <Download className="h-3 w-3 text-ink-muted" />
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Group Exams */}
      <section id="exams" className="space-y-4">
        <h2 className="text-xl font-semibold text-ink-primary">
          {lang === 'ar' ? 'الاختبارات' : 'Exams'}
        </h2>
        {exams.length === 0 ? (
          <Card className="text-sm text-ink-muted">
            {lang === 'ar' ? 'لا توجد اختبارات متاحة حالياً.' : 'No exams available right now.'}
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {exams.map((exam) => (
              <Card key={exam.id} className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <Badge variant="neutral">
                    {exam.type === 'final'
                      ? lang === 'ar'
                        ? 'اختبار نهائي'
                        : 'Final Exam'
                      : lang === 'ar'
                        ? 'اختبار دوري'
                        : 'Quiz'}
                  </Badge>
                  <h3 className="text-base font-semibold text-ink-primary">{exam.title}</h3>
                  <p className="text-xs text-ink-muted">
                    {lang === 'ar'
                      ? `درجة النجاح: ${exam.passingScore}%`
                      : `Passing score: ${exam.passingScore}%`}
                  </p>
                </div>
                <Link to={`/student/exams/${exam.id}`}>
                  <Button size="sm" icon={<ClipboardCheck className="h-4 w-4" />}>
                    {lang === 'ar' ? 'بدء الاختبار' : 'Take Exam'}
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Announcements Feed */}
      {isSubscribed && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-ink-primary">
            {lang === 'ar' ? 'إعلانات المجموعة' : 'Group Announcements'}
          </h2>
          {announcements.length === 0 ? (
            <Card className="text-sm text-ink-muted">
              {lang === 'ar' ? 'لا توجد إعلانات جديدة.' : 'No announcements yet.'}
            </Card>
          ) : (
            <div className="space-y-3">
              {announcements.map((ann) => (
                <Card key={ann.id} className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink-primary">
                      <Megaphone className="h-3.5 w-3.5 text-accent" />
                      {ann.authorName}
                    </span>
                    <span>
                      {new Date(ann.createdAt).toLocaleDateString(
                        lang === 'ar' ? 'ar-EG' : 'en-US'
                      )}
                    </span>
                  </div>
                  <p className="text-sm text-ink-secondary whitespace-pre-line">{ann.body}</p>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Personal Note Modal */}
      <Modal
        open={Boolean(noteLectureId)}
        onClose={() => setNoteLectureId(null)}
        title={lang === 'ar' ? 'ملاحظاتي الشخصية' : 'Personal Lecture Note'}
        description={noteLectureTitle}
      >
        {loadingNote ? (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        ) : (
          <div className="space-y-4">
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={5}
              placeholder={
                lang === 'ar'
                  ? 'اكتب ملاحظاتك الخاصة حول هذه المحاضرة...'
                  : 'Write your personal notes for this lecture...'
              }
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setNoteLectureId(null)}>
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button loading={savingNote} onClick={() => void handleSaveNote()}>
                {lang === 'ar' ? 'حفظ الملاحظة' : 'Save Note'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Player Launch Fallback Modal */}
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

      {/* Printable Certificate Modal */}
      <Modal
        open={certModalOpen && Boolean(certificate)}
        onClose={() => setCertModalOpen(false)}
        title={lang === 'ar' ? 'شهادة إتمام الدورة' : 'Completion Certificate'}
        maxWidthClass="max-w-2xl"
      >
        {certificate && (
          <div className="space-y-6">
            <div className="rounded-xl border-2 border-accent/40 bg-canvas p-8 text-center space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                {platformConfig.academyName[lang]}
              </p>
              <h3 className="text-2xl font-bold text-ink-primary">
                {lang === 'ar' ? 'شهادة إتمام' : 'Certificate of Completion'}
              </h3>
              <p className="text-sm text-ink-secondary">
                {lang === 'ar' ? 'تُمنح هذه الشهادة للطالب/ة' : 'This certificate is awarded to'}
              </p>
              <p className="text-xl font-semibold text-ink-primary">{user?.name}</p>
              <p className="text-sm text-ink-secondary">
                {lang === 'ar'
                  ? `لإتمامه بنجاح متطلبات مجموعة "${group.title}" — ${courseTitle}`
                  : `For successfully completing "${group.title}" — ${courseTitle}`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs text-ink-muted border-t border-line-hairline">
                <span>
                  {lang === 'ar' ? 'تاريخ الإصدار:' : 'Issued:'}{' '}
                  {new Date(certificate.issuedAt).toLocaleDateString(
                    lang === 'ar' ? 'ar-EG' : 'en-US'
                  )}
                </span>
                <span dir="ltr">
                  {lang === 'ar' ? 'رمز التحقق:' : 'Code:'} {certificate.verificationCode}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to={`/verify/${certificate.verificationCode}`}
                className="text-sm font-medium text-accent hover:underline"
              >
                {lang === 'ar' ? 'صفحة التحقق العامة' : 'Public Verification Page'}
              </Link>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setCertModalOpen(false)}>
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </Button>
                <Button
                  onClick={() => window.print()}
                  icon={<Printer className="h-4 w-4" />}
                >
                  {lang === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
