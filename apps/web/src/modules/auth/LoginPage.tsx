import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, IS_STATIC_MODE } from '../../core/api';
import { getRoleHomePath, useAuth } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import { Button, Card, Input } from '../../components/ui';

export function LoginPage() {
  const { login } = useAuth();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      const target = fromPath || getRoleHomePath(user.role);
      navigate(target, { replace: true });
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

  const handleQuickDemoLogin = async (demoEmail: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(demoEmail, 'Demo@2026');
      const target = fromPath || getRoleHomePath(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('error.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <Card className="w-full">
        <div className="space-y-1.5 mb-6">
          <h1 className="text-xl font-semibold text-ink-primary">{t('auth.login.title')}</h1>
          <p className="text-sm text-ink-secondary">{t('auth.login.subtitle')}</p>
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

          <Input
            type="password"
            label={t('auth.login.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-accent hover:underline"
            >
              {t('auth.login.forgot')}
            </Link>
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            {t('auth.login.submit')}
          </Button>
        </form>

        {IS_STATIC_MODE && (
          <div className="mt-5 rounded-lg border border-line-hairline bg-surface-subtle p-3 space-y-2">
            <p className="text-xs font-medium text-ink-secondary text-center">
              {lang === 'ar' ? 'دخول سريع لحسابات العرض التجريبي' : 'Quick Demo Sign-In'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => handleQuickDemoLogin('student@academy.com')}
              >
                {lang === 'ar' ? 'طالب' : 'Student'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => handleQuickDemoLogin('teacher@academy.com')}
              >
                {lang === 'ar' ? 'معلم' : 'Teacher'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => handleQuickDemoLogin('supervisor@academy.com')}
              >
                {lang === 'ar' ? 'مشرف' : 'Supervisor'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => handleQuickDemoLogin('admin@academy.com')}
              >
                {lang === 'ar' ? 'مدير عام' : 'Admin'}
              </Button>
            </div>
          </div>
        )}

        <div className="mt-6 border-t border-line-hairline pt-5 text-center space-y-2">
          <p className="text-xs text-ink-muted">{t('auth.login.noAccount')}</p>
          <div className="flex items-center justify-center gap-3 text-sm">
            <Link to="/register" className="font-medium text-accent hover:underline">
              {t('auth.login.registerStudent')}
            </Link>
            <span className="text-ink-muted">·</span>
            <Link to="/register/teacher" className="font-medium text-ink-primary hover:text-accent hover:underline">
              {t('auth.login.registerTeacher')}
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
