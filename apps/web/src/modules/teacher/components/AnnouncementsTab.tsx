import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Megaphone, Send, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '../../../core/api';
import { useI18n } from '../../../core/i18n';
import {
  Button,
  Card,
  EmptyState,
  Spinner,
  Textarea,
} from '../../../components/ui';
import type { TeacherAnnouncement } from '../teacher.types';

interface AnnouncementsTabProps {
  groupId: string;
}

export function AnnouncementsTab({ groupId }: AnnouncementsTabProps) {
  const { lang } = useI18n();

  const [announcements, setAnnouncements] = useState<TeacherAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ announcements: TeacherAnnouncement[] }>(
        `/api/content/groups/${groupId}/announcements`,
        { lang }
      );
      setAnnouncements(res.announcements ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل الإعلانات.'
            : 'Unable to load announcements.'
      );
    } finally {
      setLoading(false);
    }
  }, [groupId, lang]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (body.trim().length < 2) return;

    setPosting(true);
    setError(null);
    try {
      await apiFetch(`/api/content/groups/${groupId}/announcements`, {
        method: 'POST',
        body: { body: body.trim() },
        lang,
      });
      setBody('');
      await loadAnnouncements();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر نشر الإعلان.'
            : 'Unable to publish announcement.'
      );
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/content/announcements/${id}`, {
      method: 'DELETE',
      lang,
    });
    await loadAnnouncements();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-ink-primary">
          {lang === 'ar' ? 'الإعلانات' : 'Announcements'}
        </h2>
        <p className="text-xs text-ink-secondary">
          {lang === 'ar'
            ? 'أرسل تنبيهات أو تعليمات مباشرة لجميع طلاب المجموعة.'
            : 'Send updates and instructions directly to all students in this group.'}
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={(e) => void handlePublish(e)} className="space-y-3">
          {error && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <Textarea
            label={lang === 'ar' ? 'إعلان جديد للمجموعة' : 'New Group Announcement'}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder={
              lang === 'ar'
                ? 'اكتب الإعلان هنا...'
                : 'Write your announcement here...'
            }
            required
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              loading={posting}
              icon={<Send className="h-3.5 w-3.5" />}
            >
              {lang === 'ar' ? 'نشر الإعلان' : 'Publish Announcement'}
            </Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد إعلانات منشورة' : 'No announcements yet'}
          description={
            lang === 'ar'
              ? 'ستظهر هنا الإعلانات التي تنشرها لطلاب المجموعة.'
              : 'Announcements you publish for this group will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => (
            <Card key={item.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-sm text-ink-primary whitespace-pre-wrap">{item.body}</p>
                  <p className="text-xs text-ink-muted">
                    {item.authorName} ·{' '}
                    {new Date(item.createdAt).toLocaleString(
                      lang === 'ar' ? 'ar-EG' : 'en-US'
                    )}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleDelete(item.id)}
                  aria-label={lang === 'ar' ? 'حذف الإعلان' : 'Delete announcement'}
                >
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
