import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, HelpCircle, MessageSquare, Plus, Send, UserCheck } from 'lucide-react';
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
import type { SupportMessageRow, SupportTicketRow } from './admin.types';

type SupportTab = 'student_support' | 'internal_comm';

export function AdminSupportPage() {
  const { lang } = useI18n();

  const [activeTab, setActiveTab] = useState<SupportTab>('student_support');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'claimed' | 'closed'>(
    'open'
  );
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<SupportTicketRow | null>(null);
  const [messages, setMessages] = useState<SupportMessageRow[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Reply
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // New Internal Comm
  const [showNewInternal, setShowNewInternal] = useState(false);
  const [targetRole, setTargetRole] = useState<'admin' | 'supervisor'>('admin');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [creating, setCreating] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint =
        activeTab === 'internal_comm'
          ? '/api/support/internal'
          : `/api/support/tickets?channel=student_support${
              statusFilter === 'all' ? '' : `&status=${statusFilter}`
            }`;
      const res = await apiFetch<{ tickets: SupportTicketRow[] }>(endpoint, { lang });
      setTickets(res.tickets ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل التذاكر.'
            : 'Unable to load tickets.'
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab, statusFilter, lang]);

  useEffect(() => {
    setSelectedTicket(null);
    void loadTickets();
  }, [loadTickets]);

  const openTicket = async (ticket: SupportTicketRow) => {
    setSelectedTicket(ticket);
    setLoadingMessages(true);
    try {
      const res = await apiFetch<{
        ticket: SupportTicketRow;
        messages: SupportMessageRow[];
      }>(`/api/support/tickets/${ticket.id}`, { lang });
      setSelectedTicket(res.ticket);
      setMessages(res.messages ?? []);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleClaim = async (ticketId: string) => {
    await apiFetch(`/api/support/tickets/${ticketId}/claim`, {
      method: 'POST',
      body: {},
      lang,
    });
    await loadTickets();
    if (selectedTicket?.id === ticketId) {
      await openTicket(selectedTicket);
    }
  };

  const handleClose = async (ticketId: string) => {
    await apiFetch(`/api/support/tickets/${ticketId}/close`, {
      method: 'POST',
      body: {},
      lang,
    });
    await loadTickets();
    if (selectedTicket?.id === ticketId) {
      await openTicket(selectedTicket);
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
      await openTicket(selectedTicket);
    } finally {
      setSendingReply(false);
    }
  };

  const handleCreateInternal = async (e: FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || body.trim().length < 2) return;
    setCreating(true);
    try {
      const res = await apiFetch<{ ticket: SupportTicketRow }>('/api/support/internal', {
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
      setShowNewInternal(false);
      await loadTickets();
      await openTicket(res.ticket);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            {activeTab === 'student_support'
              ? lang === 'ar'
                ? 'الدعم الفني'
                : 'Support'
              : lang === 'ar'
                ? 'التواصل الداخلي'
                : 'Internal Comms'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {lang === 'ar'
              ? 'استلام تذاكر الطلاب والرد عليها، وإدارة المراسلات الداخلية مع المعلمين والمشرفين.'
              : 'Claim and reply to student tickets, and manage internal staff threads.'}
          </p>
        </div>

        {activeTab === 'internal_comm' && (
          <Button
            onClick={() => setShowNewInternal((prev) => !prev)}
            icon={<Plus className="h-4 w-4" />}
          >
            {lang === 'ar' ? 'رسالة داخلية جديدة' : 'New Internal Message'}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-line-hairline">
        <nav className="flex gap-1 pb-px">
          <button
            type="button"
            onClick={() => setActiveTab('student_support')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'student_support'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            <span>{lang === 'ar' ? 'تذاكر الطلاب' : 'Student Tickets'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('internal_comm')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium ${
              activeTab === 'internal_comm'
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>{lang === 'ar' ? 'التواصل الداخلي' : 'Internal Comms'}</span>
          </button>
        </nav>
      </div>

      {activeTab === 'student_support' && (
        <div className="flex flex-wrap gap-2">
          {(['open', 'claimed', 'closed', 'all'] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'secondary'}
              onClick={() => setStatusFilter(st)}
            >
              {st === 'open'
                ? lang === 'ar'
                  ? 'مفتوحة'
                  : 'Open'
                : st === 'claimed'
                  ? lang === 'ar'
                    ? 'قيد المتابعة'
                    : 'Claimed'
                  : st === 'closed'
                    ? lang === 'ar'
                      ? 'مغلقة'
                      : 'Closed'
                    : lang === 'ar'
                      ? 'الكل'
                      : 'All'}
            </Button>
          ))}
        </div>
      )}

      {showNewInternal && activeTab === 'internal_comm' && (
        <Card>
          <form onSubmit={(e) => void handleCreateInternal(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label={lang === 'ar' ? 'موجه إلى' : 'Target'}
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
              label={lang === 'ar' ? 'الرسالة' : 'Message'}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              required
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowNewInternal(false)}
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

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-6 w-6" />}
          title={lang === 'ar' ? 'لا توجد تذاكر حالياً' : 'No tickets found'}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            {tickets.map((t) => {
              const active = selectedTicket?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void openTicket(t)}
                  className="w-full text-start"
                >
                  <Card
                    className={`transition-colors ${
                      active ? 'border-accent bg-accent-soft/20' : 'hover:border-accent/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary line-clamp-1">
                        {t.subject}
                      </h3>
                      <Badge
                        variant={
                          t.status === 'open'
                            ? 'pending'
                            : t.status === 'claimed'
                              ? 'active'
                              : 'neutral'
                        }
                      >
                        {t.status === 'open'
                          ? lang === 'ar'
                            ? 'مفتوحة'
                            : 'Open'
                          : t.status === 'claimed'
                            ? lang === 'ar'
                              ? 'قيد المتابعة'
                              : 'Claimed'
                            : lang === 'ar'
                              ? 'مغلقة'
                              : 'Closed'}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {new Date(t.updatedAt).toLocaleString(
                        lang === 'ar' ? 'ar-EG' : 'en-US'
                      )}
                    </p>
                  </Card>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {!selectedTicket ? (
              <Card className="p-8 text-center text-sm text-ink-muted">
                {lang === 'ar'
                  ? 'اختر تذكرة لعرض المحادثة والرد عليها.'
                  : 'Select a ticket to view and reply.'}
              </Card>
            ) : (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-hairline pb-3">
                  <h2 className="text-base font-semibold text-ink-primary">
                    {selectedTicket.subject}
                  </h2>
                  <div className="flex items-center gap-2">
                    {selectedTicket.status === 'open' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleClaim(selectedTicket.id)}
                        icon={<UserCheck className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'استلام التذكرة' : 'Claim'}
                      </Button>
                    )}
                    {selectedTicket.status !== 'closed' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleClose(selectedTicket.id)}
                        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      >
                        {lang === 'ar' ? 'إغلاق' : 'Close'}
                      </Button>
                    )}
                  </div>
                </div>

                {loadingMessages ? (
                  <div className="flex justify-center py-8">
                    <Spinner />
                  </div>
                ) : (
                  <div className="max-h-80 space-y-3 overflow-y-auto pe-1">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-line-hairline bg-subtle/40 p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs text-ink-muted">
                          <span className="font-semibold text-ink-primary">
                            {m.senderName}
                          </span>
                          <span>
                            {new Date(m.createdAt).toLocaleString(
                              lang === 'ar' ? 'ar-EG' : 'en-US'
                            )}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-ink-primary whitespace-pre-wrap">
                          {m.body}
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
