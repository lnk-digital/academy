import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, Input, Spinner } from '../../components/ui';
import type { VerifiedCertificate } from './catalog.types';

export function VerifyCertificatePage() {
  const { code } = useParams<{ code?: string }>();
  const { lang } = useI18n();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(code ?? '');
  const [certificate, setCertificate] = useState<VerifiedCertificate | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(code));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setCertificate(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    let active = true;
    setInputCode(code);
    setIsLoading(true);
    setError(null);

    apiFetch<{ certificate: VerifiedCertificate }>(
      `/api/assessments/certificates/verify/${encodeURIComponent(code)}`,
      { lang, skipAuth: true }
    )
      .then((res) => {
        if (active) {
          setCertificate(res.certificate);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setCertificate(null);
          setError(
            err instanceof ApiError
              ? err.message
              : lang === 'ar'
                ? 'لم يتم العثور على شهادة بهذا الرمز.'
                : 'No certificate found for this code.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code, lang]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputCode.trim();
    if (!trimmed) return;
    navigate(`/verify/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 space-y-8">
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Award className="h-6 w-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'التحقق من الشهادة' : 'Verify Certificate'}
        </h1>
        <p className="text-sm text-ink-secondary">
          {lang === 'ar'
            ? 'أدخل رمز التحقق المطبوع على الشهادة للتأكد من صحتها.'
            : 'Enter the verification code printed on the certificate to confirm its authenticity.'}
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label={lang === 'ar' ? 'رمز الشهادة' : 'Certificate Code'}
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="CERT-XXXXXXXX"
              dir="ltr"
            />
          </div>
          <Button type="submit" icon={<Search className="h-4 w-4" />}>
            {lang === 'ar' ? 'تحقق' : 'Verify'}
          </Button>
        </form>
      </Card>

      {isLoading && (
        <div className="flex justify-center py-8">
          <Spinner size="lg" />
        </div>
      )}

      {!isLoading && error && (
        <Card className="text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-[var(--status-danger)]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-ink-primary">
            {lang === 'ar' ? 'تعذر التحقق من الشهادة' : 'Certificate Not Found'}
          </h2>
          <p className="text-sm text-ink-secondary">{error}</p>
        </Card>
      )}

      {!isLoading && certificate && (
        <Card className="space-y-6">
          <div className="flex items-center justify-between border-b border-line-hairline pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-accent" />
              <span className="text-base font-semibold text-ink-primary">
                {lang === 'ar' ? 'شهادة معتمدة' : 'Verified Certificate'}
              </span>
            </div>
            <Badge variant="active" dir="ltr">
              {certificate.verificationCode}
            </Badge>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-muted">
                {lang === 'ar' ? 'اسم الطالب' : 'Student Name'}
              </dt>
              <dd className="mt-1 text-base font-semibold text-ink-primary">
                {certificate.studentName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">
                {lang === 'ar' ? 'تاريخ الإصدار' : 'Issue Date'}
              </dt>
              <dd className="mt-1 text-base font-medium text-ink-primary">
                {new Date(certificate.issuedAt).toLocaleDateString(
                  lang === 'ar' ? 'ar-EG' : 'en-US',
                  { year: 'numeric', month: 'long', day: 'numeric' }
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">
                {lang === 'ar' ? 'الدورة' : 'Course'}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink-primary">
                {lang === 'ar' ? certificate.courseTitleAr : certificate.courseTitleEn}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">
                {lang === 'ar' ? 'المجموعة' : 'Group'}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink-primary">
                {certificate.groupTitle}
              </dd>
            </div>
          </dl>
        </Card>
      )}
    </div>
  );
}
