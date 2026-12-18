import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { ApiError, apiFetch } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Button, Card, Input } from '../../components/ui';

export function ForgotPasswordPage() {
  const { lang, t } = useI18n();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
        lang,
        skipAuth: true,
      });
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(t('error.generic'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
        <Card className="w-full text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold text-ink-primary">{t('auth.forgot.sentTitle')}</h1>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            {t('auth.forgot.sentBody')}
          </p>
          <div className="mt-6">
            <Link to="/login">
              <Button variant="secondary" className="w-full">
                {t('nav.login')}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <Card className="w-full">
        <div className="space-y-1.5 mb-6">
          <h1 className="text-xl font-semibold text-ink-primary">{t('auth.forgot.title')}</h1>
          <p className="text-sm text-ink-secondary">{t('auth.forgot.subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/5 px-3.5 py-2.5 text-sm text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <Input
            type="email"
            label={t('auth.login.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Button type="submit" loading={submitting} className="w-full">
            {t('auth.forgot.submit')}
          </Button>
        </form>

        <div className="mt-6 border-t border-line-hairline pt-5 text-center text-sm">
          <Link to="/login" className="font-medium text-accent hover:underline">
            {t('common.back')}
          </Link>
        </div>
      </Card>
    </div>
  );
}
