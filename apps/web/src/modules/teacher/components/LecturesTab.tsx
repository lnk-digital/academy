import { useState, type FormEvent } from 'react';
import {
  Calendar,
  FileText,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  Users,
  Video,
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
  Textarea,
} from '../../../components/ui';
import {
  uploadFileToR2,
  type TeacherAttachmentItem,
  type TeacherLectureItem,
} from '../teacher.types';

interface LecturesTabProps {
  groupId: string;
  lectures: TeacherLectureItem[];
  onRefresh: () => Promise<void>;
}

export function LecturesTab({ groupId, lectures, onRefresh }: LecturesTabProps) {
  const { lang } = useI18n();

  // Upload Lecture Modal (YouTube Studio style)
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbProgress, setThumbProgress] = useState<number>(0);
  const [videoProgress, setVideoProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Attachment Modal per Lecture
  const [attLecture, setAttLecture] = useState<TeacherLectureItem | null>(null);
  const [attTitle, setAttTitle] = useState('');
  const [attFile, setAttFile] = useState<File | null>(null);
  const [attIsFree, setAttIsFree] = useState(false);
  const [attProgress, setAttProgress] = useState(0);
  const [attUploading, setAttUploading] = useState(false);
  const [attError, setAttError] = useState<string | null>(null);

  const resetLectureForm = () => {
    setTitle('');
    setDescription('');
    setIsFree(false);
    setScheduledDate('');
    setThumbnailFile(null);
    setVideoFile(null);
    setThumbProgress(0);
    setVideoProgress(0);
    setUploadError(null);
  };

  const handleCreateLecture = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (title.trim().length < 2) {
      setUploadError(lang === 'ar' ? 'يرجى إدخال عنوان المحاضرة.' : 'Please enter a lecture title.');
      return;
    }

    setUploading(true);
    try {
      let thumbnailKey: string | null = null;
      let videoKey: string | null = null;

      if (thumbnailFile) {
        thumbnailKey = await uploadFileToR2({
          groupId,
          kind: 'thumbnail',
          file: thumbnailFile,
          lang,
          onProgress: setThumbProgress,
        });
      }

      if (videoFile) {
        videoKey = await uploadFileToR2({
          groupId,
          kind: 'video',
          file: videoFile,
          lang,
          onProgress: setVideoProgress,
        });
      }

      const scheduledAt = scheduledDate ? new Date(scheduledDate).getTime() : null;

      await apiFetch('/api/content/lectures', {
        method: 'POST',
        body: {
          groupId,
          title: title.trim(),
          description: description.trim() || null,
          thumbnailKey,
          videoKey,
          isFree,
          scheduledAt: scheduledAt && !Number.isNaN(scheduledAt) ? scheduledAt : null,
          sortOrder: lectures.length,
        },
        lang,
      });

      resetLectureForm();
      setUploadOpen(false);
      await onRefresh();
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'تعذر رفع المحاضرة.'
              : 'Unable to upload lecture.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteLecture = async (lectureId: string) => {
    try {
      await apiFetch(`/api/content/lectures/${lectureId}`, {
        method: 'DELETE',
        lang,
      });
      await onRefresh();
    } catch {
      // Keep UI responsive
    }
  };

  const handleAddAttachment = async (e: FormEvent) => {
    e.preventDefault();
    if (!attLecture) return;
    setAttError(null);

    if (attTitle.trim().length < 2 || !attFile) {
      setAttError(
        lang === 'ar'
          ? 'يرجى كتابة عنوان الملف واختيار ملف PDF.'
          : 'Please enter a title and choose a PDF file.'
      );
      return;
    }

    setAttUploading(true);
    try {
      const fileKey = await uploadFileToR2({
        groupId,
        kind: 'attachment',
        file: attFile,
        lang,
        onProgress: setAttProgress,
      });

      await apiFetch('/api/content/attachments', {
        method: 'POST',
        body: {
          lectureId: attLecture.id,
          title: attTitle.trim(),
          fileKey,
          isFree: attIsFree,
        },
        lang,
      });

      setAttTitle('');
      setAttFile(null);
      setAttIsFree(false);
      setAttProgress(0);
      await onRefresh();
      setAttLecture(null);
    } catch (err) {
      setAttError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'تعذر رفع المرفق.'
              : 'Unable to upload attachment.'
      );
    } finally {
      setAttUploading(false);
    }
  };

  const handleToggleAttachmentFree = async (att: TeacherAttachmentItem) => {
    try {
      await apiFetch(`/api/content/attachments/${att.id}`, {
        method: 'PATCH',
        body: { isFree: !att.isFree },
        lang,
      });
      await onRefresh();
    } catch {
      // Ignore transient error
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      await apiFetch(`/api/content/attachments/${attachmentId}`, {
        method: 'DELETE',
        lang,
      });
      await onRefresh();
    } catch {
      // Ignore transient error
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink-primary">
            {lang === 'ar' ? 'المحاضرات والملفات' : 'Lectures & Files'}
          </h2>
          <p className="text-xs text-ink-secondary">
            {lang === 'ar'
              ? 'ارفع الفيديوهات والملفات المرفقة وتحكم في إتاحتها المجانية.'
              : 'Upload lecture videos, PDF attachments, and manage free previews.'}
          </p>
        </div>
        <Button
          onClick={() => {
            resetLectureForm();
            setUploadOpen(true);
          }}
          icon={<Upload className="h-4 w-4" />}
        >
          {lang === 'ar' ? 'رفع محاضرة جديدة' : 'Upload New Lecture'}
        </Button>
      </div>

      {lectures.length === 0 ? (
        <EmptyState
          icon={<Video className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد محاضرات بعد' : 'No lectures yet'}
          description={
            lang === 'ar'
              ? 'ابدأ برفع أول محاضرة لهذه المجموعة.'
              : 'Upload the first lecture for this group.'
          }
          action={
            <Button onClick={() => setUploadOpen(true)} icon={<Plus className="h-4 w-4" />}>
              {lang === 'ar' ? 'رفع محاضرة جديدة' : 'Upload New Lecture'}
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {lectures.map((lecture) => (
            <Card key={lecture.id} className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start">
                {/* Thumbnail */}
                <div className="aspect-video w-full md:w-52 shrink-0 overflow-hidden rounded-lg bg-subtle border border-line-hairline flex items-center justify-center">
                  {lecture.thumbnailUrl ? (
                    <img
                      src={lecture.thumbnailUrl}
                      alt={lecture.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Video className="h-7 w-7 text-ink-muted opacity-60" />
                  )}
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-ink-primary">
                          {lecture.title}
                        </h3>
                        <Badge variant={lecture.isFree ? 'active' : 'neutral'}>
                          {lecture.isFree
                            ? lang === 'ar'
                              ? 'محاضرة مجانية'
                              : 'Free Preview'
                            : lang === 'ar'
                              ? 'للمشتركين'
                              : 'Paid'}
                        </Badge>
                      </div>
                      {lecture.description && (
                        <p className="mt-1 text-xs text-ink-secondary line-clamp-2">
                          {lecture.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setAttError(null);
                          setAttTitle('');
                          setAttFile(null);
                          setAttIsFree(false);
                          setAttLecture(lecture);
                        }}
                        icon={<Paperclip className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'إضافة ملف PDF' : 'Add PDF'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteLecture(lecture.id)}
                        aria-label={lang === 'ar' ? 'حذف المحاضرة' : 'Delete lecture'}
                      >
                        <Trash2 className="h-4 w-4 text-danger" />
                      </Button>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      {lang === 'ar'
                        ? `الحضور: ${lecture.attendanceCount}`
                        : `Attendance: ${lecture.attendanceCount}`}
                    </span>
                    {lecture.scheduledAt && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(lecture.scheduledAt).toLocaleString(
                          lang === 'ar' ? 'ar-EG' : 'en-US'
                        )}
                      </span>
                    )}
                  </div>

                  {/* Attachments */}
                  {lecture.attachments.length > 0 && (
                    <div className="border-t border-line-hairline pt-3 space-y-2">
                      <p className="text-xs font-medium text-ink-secondary">
                        {lang === 'ar' ? 'الملفات المرفقة' : 'Attachments'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {lecture.attachments.map((att) => (
                          <div
                            key={att.id}
                            className="inline-flex items-center gap-2 rounded-lg border border-line-hairline bg-subtle/50 px-3 py-1.5 text-xs"
                          >
                            <FileText className="h-3.5 w-3.5 text-accent" />
                            <span className="font-medium text-ink-primary">{att.title}</span>
                            <button
                              type="button"
                              onClick={() => void handleToggleAttachmentFree(att)}
                              className="rounded px-1.5 py-0.5 text-[11px] border border-line-hairline bg-surface text-ink-secondary hover:text-ink-primary"
                            >
                              {att.isFree
                                ? lang === 'ar'
                                  ? 'مجاني'
                                  : 'Free'
                                : lang === 'ar'
                                  ? 'للمشتركين'
                                  : 'Paid'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAttachment(att.id)}
                              className="text-ink-muted hover:text-danger"
                              aria-label={lang === 'ar' ? 'حذف المرفق' : 'Delete attachment'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Lecture Modal (YouTube Studio Style) */}
      <Modal
        open={uploadOpen}
        onClose={() => !uploading && setUploadOpen(false)}
        title={lang === 'ar' ? 'رفع محاضرة جديدة' : 'Upload New Lecture'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleCreateLecture(e)} className="space-y-4">
          {uploadError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {uploadError}
            </div>
          )}

          <Input
            label={lang === 'ar' ? 'عنوان المحاضرة' : 'Lecture Title'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={lang === 'ar' ? 'مثال: الدرس الأول - مقدمة' : 'e.g. Lesson 1 - Introduction'}
            required
          />

          <Textarea
            label={lang === 'ar' ? 'وصف المحاضرة' : 'Description'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder={
              lang === 'ar'
                ? 'ملخص قصير لما سيتعلمه الطالب في هذه المحاضرة...'
                : 'Brief summary of what students will learn...'
            }
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Thumbnail Upload */}
            <div className="rounded-xl border border-line-hairline bg-subtle/40 p-3.5 space-y-2">
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'ar' ? 'صورة الغلاف' : 'Thumbnail Image'}
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setThumbnailFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-ink-secondary file:me-2 file:rounded-lg file:border file:border-line-hairline file:bg-surface file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-ink-primary"
              />
              {uploading && thumbnailFile && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full bg-accent transition-all"
                      style={{ width: `${thumbProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-ink-muted">{thumbProgress}%</p>
                </div>
              )}
            </div>

            {/* Video Upload */}
            <div className="rounded-xl border border-line-hairline bg-subtle/40 p-3.5 space-y-2">
              <label className="block text-xs font-semibold text-ink-primary">
                {lang === 'ar' ? 'ملف الفيديو' : 'Video File'}
              </label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-ink-secondary file:me-2 file:rounded-lg file:border file:border-line-hairline file:bg-surface file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-ink-primary"
              />
              {uploading && videoFile && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full bg-accent transition-all"
                      style={{ width: `${videoProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-ink-muted">{videoProgress}%</p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
            <Input
              label={lang === 'ar' ? 'موعد النشر (اختياري)' : 'Scheduled Date & Time (optional)'}
              type="datetime-local"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
            />

            <label className="flex items-center gap-2.5 rounded-xl border border-line-hairline bg-surface px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => setIsFree(e.target.checked)}
                className="h-4 w-4 accent-[#C25E2E]"
              />
              <span className="text-sm font-medium text-ink-primary">
                {lang === 'ar' ? 'محاضرة مجانية' : 'Free Lecture'}
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUploadOpen(false)}
              disabled={uploading}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={uploading}>
              {lang === 'ar' ? 'حفظ ونشر المحاضرة' : 'Save & Publish'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add PDF Attachment Modal */}
      <Modal
        open={Boolean(attLecture)}
        onClose={() => !attUploading && setAttLecture(null)}
        title={
          attLecture
            ? `${lang === 'ar' ? 'إضافة مرفق:' : 'Add Attachment:'} ${attLecture.title}`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleAddAttachment(e)} className="space-y-4">
          {attError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {attError}
            </div>
          )}

          <Input
            label={lang === 'ar' ? 'عنوان الملف' : 'Attachment Title'}
            value={attTitle}
            onChange={(e) => setAttTitle(e.target.value)}
            placeholder={lang === 'ar' ? 'مثال: ملخص المحاضرة PDF' : 'e.g. Lecture Summary PDF'}
            required
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-primary">
              {lang === 'ar' ? 'ملف PDF' : 'PDF File'}
            </label>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => setAttFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-ink-secondary file:me-3 file:rounded-lg file:border file:border-line-hairline file:bg-subtle file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink-primary"
              required
            />
            {attUploading && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${attProgress}%` }}
                />
              </div>
            )}
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={attIsFree}
              onChange={(e) => setAttIsFree(e.target.checked)}
              className="h-4 w-4 accent-[#C25E2E]"
            />
            <span className="text-sm text-ink-primary">
              {lang === 'ar' ? 'ملف مجاني متاح للجميع' : 'Free for all visitors'}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAttLecture(null)}
              disabled={attUploading}
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={attUploading}>
              {lang === 'ar' ? 'رفع المرفق' : 'Upload Attachment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
