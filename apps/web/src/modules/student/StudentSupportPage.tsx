import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { HelpCircle, MessageSquare, Plus, Send } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Spinner,
  Textarea,
} from '../../components/ui';
import type { SupportTicket, TicketMessage } from './student.types';

function getTicketStatusVariant(status: SupportTicket['status']) {
  if (status === 'open') return 'pending' as const;
  if (status === 'claimed') return 'active' as const;
  return 'neutral' as const;
}

export function StudentSupportPage() {
  const { lang } = useI18n();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // New Ticket Form
  const [showNewForm, setShowNewForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [lectureId, setLectureId] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Reply Form
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiFetch<{ tickets: SupportTicket[] }>(
        '/api/support/tickets?channel=student_support',
        { lang }
      );
      setTickets(res.tickets);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل تذاكر الدعم.'
            : 'Unable to load support tickets.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const openTicket = async (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setLoadingMessages(true);
    try {
      const res = await apiFetch<{ ticket: SupportTicket; messages: TicketMessage[] }>(
        `/api/support/tickets/${ticket.id}`,
        { lang }
      );
      setSelectedTicket(res.ticket);
      setMessages(res.messages);
    } catch {
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!subject.trim() || !body.trim()) {
      setCreateError(
        lang === 'ar'
          ? 'يرجى كتابة عنوان التذكرة وتفاصيل المشكلة.'
          : 'Please enter a subject and message.'
      );
      return;
    }

    setCreating(true);
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>('/api/support/tickets', {
        method: 'POST',
        body: {
          subject: subject.trim(),
          body: body.trim(),
          ...(lectureId.trim() ? { lectureId: lectureId.trim() } : {}),
        },
        lang,
      });
      setSubject('');
      setBody('');
      setLectureId('');
      setShowNewForm(false);
      await loadTickets();
      await openTicket(res.ticket);
    } catch (err) {
      setCreateError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر إنشاء التذكرة.'
            : 'Unable to create ticket.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyBody.trim()) return;

    setSendingReply(true);
    try {
      await apiFetch(`/api/support/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        body: { body: replyBody.trim() },
        lang,
      });
      setReplyBody('');
      await openTicket(selectedTicket);
    } catch {
      // Keep reply text if failed
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'الدعم الفني' : 'Support'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'أرسل استفسارك أو مشكلتك وسيتابع معك فريق الدعم.'
              : 'Send your question or issue and our support team will assist you.'}
          </p>
        </div>

        <Button
          onClick={() => setShowNewForm((prev) => !prev)}
          icon={<Plus className="h-4 w-4" />}
        >
          {lang === 'ar' ? 'تذكرة جديدة' : 'New Ticket'}
        </Button>
      </div>

      {showNewForm && (
        <Card>
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <h2 className="text-base font-semibold text-ink-primary">
              {lang === 'ar' ? 'إنشاء تذكرة دعم' : 'Create Support Ticket'}
            </h2>
            <Input
              label={lang === 'ar' ? 'الموضوع' : 'Subject'}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: استفسار حول تفعيل الاشتراك'
                  : 'e.g. Question about subscription activation'
              }
              required
            />
            <Input
              label={
                lang === 'ar'
                  ? 'رقم المحاضرة المرتبطة (اختياري)'
                  : 'Related Lecture ID (Optional)'
              }
              value={lectureId}
              onChange={(e) => setLectureId(e.target.value)}
              dir="ltr"
            />
            <Textarea
              label={lang === 'ar' ? 'التفاصيل' : 'Details'}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              placeholder={
                lang === 'ar'
                  ? 'اشرح استفسارك أو المشكلة بوضوح...'
                  : 'Describe your question or issue clearly...'
              }
              required
            />
            {createError && (
              <p className="text-sm text-[var(--status-danger)]">{createError}</p>
            )}
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowNewForm(false)}
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button type="submit" loading={creating}>
                {lang === 'ar' ? 'إرسال التذكرة' : 'Submit Ticket'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <EmptyState icon={<HelpCircle className="h-5 w-5" />} title={error} />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" />}
          title={lang === 'ar' ? 'لا توجد تذاكر دعم حالياً' : 'No support tickets yet'}
          description={
            lang === 'ar'
              ? 'يمكنك إنشاء تذكرة جديدة للتواصل مع فريق الدعم.'
              : 'You can create a new ticket to contact our support team.'
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Tickets List */}
          <div className="lg:col-span-5 space-y-3">
            {tickets.map((t) => {
              const active = selectedTicket?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void openTicket(t)}
                  className={`w-full text-start rounded-xl border p-4 transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft/30'
                      : 'border-line-hairline bg-surface hover:bg-subtle/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink-primary line-clamp-1">
                      {t.subject}
                    </h3>
                    <Badge variant={getTicketStatusVariant(t.status)}>
                      {t.status === 'open'
                        ? lang === 'ar'
                          ? 'مفتوحة'
                          : 'Open'
                        : t.status === 'claimed'
                          ? lang === 'ar'
                            ? 'قيد المتابعة'
                            : 'In Progress'
                          : lang === 'ar'
                            ? 'مغلقة'
                            : 'Closed'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-xs text-ink-muted">
                    {new Date(t.updatedAt).toLocaleDateString(
                      lang === 'ar' ? 'ar-EG' : 'en-US'
                    )}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Ticket Conversation */}
          <div className="lg:col-span-7">
            {!selectedTicket ? (
              <Card className="py-12 text-center text-sm text-ink-muted">
                {lang === 'ar'
                  ? 'اختر تذكرة لعرض المحادثة.'
                  : 'Select a ticket to view messages.'}
              </Card>
            ) : (
              <Card className="space-y-5">
                <div className="flex items-center justify-between border-b border-line-hairline pb-4">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {selectedTicket.subject}
                  </h2>
                  <Badge variant={getTicketStatusVariant(selectedTicket.status)}>
                    {selectedTicket.status === 'open'
                      ? lang === 'ar'
                        ? 'مفتوحة'
                        : 'Open'
                      : selectedTicket.status === 'claimed'
                        ? lang === 'ar'
                          ? 'قيد المتابعة'
                          : 'In Progress'
                        : lang === 'ar'
                          ? 'مغلقة'
                          : 'Closed'}
                  </Badge>
                </div>

                {loadingMessages ? (
                  <div className="flex justify-center py-6">
                    <Spinner />
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-lg border border-line-hairline bg-canvas p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-ink-primary">
                            {msg.senderName}
                          </span>
                          <span className="text-ink-muted">
                            {new Date(msg.createdAt).toLocaleString(
                              lang === 'ar' ? 'ar-EG' : 'en-US',
                              { dateStyle: 'short', timeStyle: 'short' }
                            )}
                          </span>
                        </div>
                        <p className="text-sm text-ink-secondary whitespace-pre-line">
                          {msg.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedTicket.status !== 'closed' && (
                  <form
                    onSubmit={handleSendReply}
                    className="flex flex-col gap-3 border-t border-line-hairline pt-4"
                  >
                    <Textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={3}
                      placeholder={lang === 'ar' ? 'اكتب ردك هنا...' : 'Write your reply...'}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        loading={sendingReply}
                        icon={<Send className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'إرسال الرد' : 'Send Reply'}
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
