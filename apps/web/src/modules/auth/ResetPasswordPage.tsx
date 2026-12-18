import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { ApiError, apiFetch } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Button, Card, Input } from '../../components/ui';

export function ResetPasswordPage() {
  const { lang, t } = useI18n();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError(t('auth.reset.missingToken'));
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t('auth.reset.mismatch'));
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
        lang,
        skipAuth: true,
      });
      setSuccess(true);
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

  if (success) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
        <Card className="w-full text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold text-ink-primary">{t('auth.reset.title')}</h1>
          <p className="mt-2 text-sm text-ink-secondary">{t('auth.reset.success')}</p>
          <div className="mt-6">
            <Link to="/login">
              <Button className="w-full">{t('nav.login')}</Button>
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
          <h1 className="text-xl font-semibold text-ink-primary">{t('auth.reset.title')}</h1>
          <p className="text-sm text-ink-secondary">{t('auth.reset.subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/5 px-3.5 py-2.5 text-sm text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <Input
            type="password"
            label={t('auth.reset.newPassword')}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
          />

          <Input
            type="password"
            label={t('auth.reset.confirmPassword')}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
          />

          <Button type="submit" loading={submitting} className="w-full">
            {t('auth.reset.submit')}
          </Button>
        </form>
      </Card>
    </div>
  );
}
