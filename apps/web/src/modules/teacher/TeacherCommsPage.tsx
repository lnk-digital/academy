import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, Plus, Send } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Spinner,
  Textarea,
} from '../../components/ui';
import type { InternalCommMessage, InternalCommTicket } from './teacher.types';

function statusVariant(status: InternalCommTicket['status']) {
  if (status === 'open') return 'pending' as const;
  if (status === 'claimed') return 'active' as const;
  return 'neutral' as const;
}

function statusLabel(status: InternalCommTicket['status'], lang: 'ar' | 'en') {
  if (status === 'open') return lang === 'ar' ? 'مفتوحة' : 'Open';
  if (status === 'claimed') return lang === 'ar' ? 'قيد المتابعة' : 'In Progress';
  return lang === 'ar' ? 'مغلقة' : 'Closed';
}

export function TeacherCommsPage() {
  const { lang } = useI18n();

  const [tickets, setTickets] = useState<InternalCommTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<InternalCommTicket | null>(null);
  const [messages, setMessages] = useState<InternalCommMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // New Thread Form
  const [showNewForm, setShowNewForm] = useState(false);
  const [targetRole, setTargetRole] = useState<'admin' | 'supervisor'>('admin');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Reply Form
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ tickets: InternalCommTicket[] }>('/api/support/internal', {
        lang,
      });
      setTickets(res.tickets ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل المراسلات.'
            : 'Unable to load messages.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const openThread = async (ticket: InternalCommTicket) => {
    setSelectedTicket(ticket);
    setLoadingMessages(true);
    try {
      const res = await apiFetch<{
        ticket: InternalCommTicket;
        messages: InternalCommMessage[];
      }>(`/api/support/tickets/${ticket.id}`, { lang });
      setSelectedTicket(res.ticket);
      setMessages(res.messages ?? []);
    } catch {
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleCreateThread = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (subject.trim().length < 3 || body.trim().length < 2) {
      setCreateError(
        lang === 'ar'
          ? 'يرجى كتابة الموضوع ونص الرسالة.'
          : 'Please enter a subject and message.'
      );
      return;
    }

    setCreating(true);
    try {
      const res = await apiFetch<{ ticket: InternalCommTicket }>('/api/support/internal', {
        method: 'POST',
        body: {
          targetRole,
          subject: subject.trim(),
          body: body.trim(),
        },
        lang,
      });
      setSubject('');
      setBody('');
      setShowNewForm(false);
      await loadThreads();
      await openThread(res.ticket);
    } catch (err) {
      setCreateError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر إرسال الرسالة.'
            : 'Unable to send message.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleReply = async (e: FormEvent) => {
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
      await openThread(selectedTicket);
    } finally {
      setSendingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {lang === 'ar' ? 'التواصل مع الإدارة' : 'Management Messages'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'افتح محادثة مباشرة مع الإدارة أو المشرفين وتابع الردود.'
              : 'Open a direct thread with Admins or Supervisors and follow up on replies.'}
          </p>
        </div>

        <Button
          onClick={() => setShowNewForm((prev) => !prev)}
          icon={<Plus className="h-4 w-4" />}
        >
          {lang === 'ar' ? 'رسالة جديدة' : 'New Message'}
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {showNewForm && (
        <Card className="p-5">
          <form onSubmit={(e) => void handleCreateThread(e)} className="space-y-4">
            {createError && (
              <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label={lang === 'ar' ? 'الجهة المستلمة' : 'Recipient'}
                value={targetRole}
                onChange={(e) =>
                  setTargetRole(e.target.value as 'admin' | 'supervisor')
                }
                options={[
                  { value: 'admin', label: lang === 'ar' ? 'الإدارة' : 'Admin' },
                  { value: 'supervisor', label: lang === 'ar' ? 'المشرفين' : 'Supervisor' },
                ]}
              />
              <Input
                label={lang === 'ar' ? 'الموضوع' : 'Subject'}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>

            <Textarea
              label={lang === 'ar' ? 'نص الرسالة' : 'Message'}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              required
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowNewForm(false)}
                disabled={creating}
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button type="submit" loading={creating}>
                {lang === 'ar' ? 'إرسال' : 'Send'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tickets.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد محادثات بعد' : 'No threads yet'}
          description={
            lang === 'ar'
              ? 'ابدأ محادثة جديدة للتواصل مع الإدارة أو المشرفين.'
              : 'Start a new thread to contact Admins or Supervisors.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Thread List */}
          <div className="lg:col-span-5 space-y-3">
            {tickets.map((ticket) => {
              const active = selectedTicket?.id === ticket.id;
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => void openThread(ticket)}
                  className="w-full text-start"
                >
                  <Card
                    className={`p-4 transition-colors ${
                      active ? 'border-accent bg-accent-soft/20' : 'hover:border-accent/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary line-clamp-1">
                        {ticket.subject}
                      </h3>
                      <Badge variant={statusVariant(ticket.status)}>
                        {statusLabel(ticket.status, lang)}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {ticket.targetRole === 'admin'
                        ? lang === 'ar'
                          ? 'إلى: الإدارة'
                          : 'To: Admin'
                        : lang === 'ar'
                          ? 'إلى: المشرفين'
                          : 'To: Supervisor'}{' '}
                      ·{' '}
                      {new Date(ticket.updatedAt).toLocaleDateString(
                        lang === 'ar' ? 'ar-EG' : 'en-US'
                      )}
                    </p>
                  </Card>
                </button>
              );
            })}
          </div>

          {/* Messages Panel */}
          <div className="lg:col-span-7">
            {!selectedTicket ? (
              <Card className="p-8 text-center text-sm text-ink-muted">
                {lang === 'ar'
                  ? 'اختر محادثة لعرض الرسائل والرد عليها.'
                  : 'Select a thread to view messages and reply.'}
              </Card>
            ) : (
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-line-hairline pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-ink-primary">
                      {selectedTicket.subject}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {selectedTicket.targetRole === 'admin'
                        ? lang === 'ar'
                          ? 'الإدارة'
                          : 'Admin'
                        : lang === 'ar'
                          ? 'المشرفين'
                          : 'Supervisor'}
                    </p>
                  </div>
                  <Badge variant={statusVariant(selectedTicket.status)}>
                    {statusLabel(selectedTicket.status, lang)}
                  </Badge>
                </div>

                {loadingMessages ? (
                  <div className="flex justify-center py-8">
                    <Spinner />
                  </div>
                ) : (
                  <div className="max-h-80 space-y-3 overflow-y-auto pe-1">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl border border-line-hairline bg-subtle/40 p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs text-ink-muted">
                          <span className="font-semibold text-ink-primary">
                            {msg.senderName}
                          </span>
                          <span>
                            {new Date(msg.createdAt).toLocaleString(
                              lang === 'ar' ? 'ar-EG' : 'en-US'
                            )}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-ink-primary whitespace-pre-wrap">
                          {msg.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedTicket.status !== 'closed' && (
                  <form
                    onSubmit={(e) => void handleReply(e)}
                    className="border-t border-line-hairline pt-3 space-y-2"
                  >
                    <Textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={2}
                      placeholder={
                        lang === 'ar' ? 'اكتب ردك هنا...' : 'Write your reply...'
                      }
                      required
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
