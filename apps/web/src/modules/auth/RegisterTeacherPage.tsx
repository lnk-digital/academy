import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { ApiError, apiFetch } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Button, Card, Input, Textarea } from '../../components/ui';

export function RegisterTeacherPage() {
  const { lang, t } = useI18n();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [job, setJob] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [subjects, setSubjects] = useState('');
  const [bio, setBio] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const parsedSubjects = subjects
        .split(/[,،]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(whatsapp.trim() ? { whatsapp: whatsapp.trim() } : {}),
        teacherProfile: {
          job: job.trim(),
          specialty: specialty.trim(),
          subjects: parsedSubjects.length > 0 ? parsedSubjects : subjects.trim(),
          ...(bio.trim() ? { bio: bio.trim() } : {}),
        },
      };

      await apiFetch('/api/auth/register/teacher', {
        method: 'POST',
        body: payload,
        lang,
        skipAuth: true,
      });

      setSubmitted(true);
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

  if (submitted) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
        <Card className="w-full text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold text-ink-primary">
            {t('auth.registerTeacher.pendingTitle')}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            {t('auth.registerTeacher.pendingBody')}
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
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg items-center px-4 py-12">
      <Card className="w-full">
        <div className="space-y-1.5 mb-6">
          <h1 className="text-xl font-semibold text-ink-primary">
            {t('auth.registerTeacher.title')}
          </h1>
          <p className="text-sm text-ink-secondary">{t('auth.registerTeacher.subtitle')}</p>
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

          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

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

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              type="text"
              label={t('auth.registerTeacher.job')}
              value={job}
              onChange={(e) => setJob(e.target.value)}
              required
              minLength={2}
            />
            <Input
              type="text"
              label={t('auth.registerTeacher.specialty')}
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              required
              minLength={2}
            />
          </div>

          <Input
            type="text"
            label={t('auth.registerTeacher.subjects')}
            hint={t('auth.registerTeacher.subjectsHint')}
            value={subjects}
            onChange={(e) => setSubjects(e.target.value)}
            required
          />

          <Textarea
            label={t('auth.registerTeacher.bio')}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
          />

          <Button type="submit" loading={submitting} className="w-full">
            {t('auth.registerTeacher.submit')}
          </Button>
        </form>

        <div className="mt-6 border-t border-line-hairline pt-5 text-center text-sm text-ink-secondary">
          {t('auth.registerStudent.hasAccount')}{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            {t('nav.login')}
          </Link>
        </div>
      </Card>
    </div>
  );
}
