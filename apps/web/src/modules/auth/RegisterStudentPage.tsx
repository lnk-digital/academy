import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, apiFetch } from '../../core/api';
import { getRoleHomePath, useAuth, type AuthUser } from '../../core/auth';
import { useI18n } from '../../core/i18n';
import { Button, Card, Input } from '../../components/ui';

export function RegisterStudentPage() {
  const { setSession } = useAuth();
  const { lang, t } = useI18n();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}),
      };

      const res = await apiFetch<{ token: string; user: AuthUser }>(
        '/api/auth/register/student',
        {
          method: 'POST',
          body: payload,
          lang,
          skipAuth: true,
        }
      );

      setSession(res.token, res.user);
      navigate(getRoleHomePath(res.user.role), { replace: true });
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

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <Card className="w-full">
        <div className="space-y-1.5 mb-6">
          <h1 className="text-xl font-semibold text-ink-primary">
            {t('auth.registerStudent.title')}
          </h1>
          <p className="text-sm text-ink-secondary">{t('auth.registerStudent.subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/5 px-3.5 py-2.5 text-sm text-[var(--status-danger)]">
              {error}
            </div>
          )}

          <Input
            type="text"
            label={t('auth.registerStudent.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
          />

          <Input
            type="email"
            label={t('auth.registerStudent.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Input
            type="password"
            label={t('auth.registerStudent.password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              type="tel"
              label={t('auth.registerStudent.phone')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              type="tel"
              label={t('auth.registerStudent.whatsapp')}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
            />
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            {t('auth.registerStudent.submit')}
          </Button>
        </form>

        <div className="mt-6 border-t border-line-hairline pt-5 text-center space-y-2 text-sm">
          <p className="text-ink-secondary">
            {t('auth.registerStudent.hasAccount')}{' '}
            <Link to="/login" className="font-medium text-accent hover:underline">
              {t('nav.login')}
            </Link>
          </p>
          <p>
            <Link to="/register/teacher" className="text-xs font-medium text-ink-muted hover:text-accent hover:underline">
              {t('auth.login.registerTeacher')}
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
