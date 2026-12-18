import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Copy, CreditCard, Upload } from 'lucide-react';
import { platformConfig } from '@config/platform.config';
import { apiFetch, ApiError, IS_STATIC_MODE } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Badge, Button, Card, EmptyState, Input, Spinner } from '../../components/ui';
import type {
  CatalogCourse,
  CatalogGroupSummary,
  LandingDataResponse,
  LandingSiteSettings,
} from '../catalog/catalog.types';

export function PaymentCheckoutPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { lang } = useI18n();

  const [group, setGroup] = useState<CatalogGroupSummary | null>(null);
  const [course, setCourse] = useState<CatalogCourse | null>(null);
  const [settings, setSettings] = useState<LandingSiteSettings>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [method, setMethod] = useState<'vodafone_cash' | 'instapay'>('vodafone_cash');
  const [senderNumber, setSenderNumber] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (!groupId) return;
    let active = true;
    setIsLoading(true);

    apiFetch<LandingDataResponse>('/api/catalog/landing', { lang, skipAuth: true })
      .then((res) => {
        if (!active) return;
        const foundGroup = res.groups.find((g) => g.id === groupId) ?? null;
        const foundCourse = foundGroup
          ? res.courses.find((c) => c.id === foundGroup.courseId) ?? null
          : null;
        setGroup(foundGroup);
        setCourse(foundCourse);
        setSettings(res.siteSettings ?? {});
        if (!foundGroup) {
          setLoadError(
            lang === 'ar'
              ? 'المجموعة المطلوبة غير متاحة.'
              : 'The requested group was not found.'
          );
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : lang === 'ar'
                ? 'تعذر تحميل بيانات الدفع.'
                : 'Unable to load checkout details.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [groupId, lang]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setReceiptFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!groupId || !group) return;

    setSubmitError(null);

    if (!senderNumber.trim()) {
      setSubmitError(
        lang === 'ar' ? 'يرجى إدخال رقم الهاتف المحول منه.' : 'Please enter the sender phone number.'
      );
      return;
    }

    if (!receiptFile) {
      setSubmitError(
        lang === 'ar'
          ? 'يرجى إرفاق صورة إيصال التحويل.'
          : 'Please attach a screenshot of the payment receipt.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Get presigned R2 upload URL
      const { uploadUrl, key } = await apiFetch<{ uploadUrl: string; key: string }>(
        '/api/enrollments/receipt-upload-url',
        {
          method: 'POST',
          body: { fileName: receiptFile.name },
          lang,
        }
      );

      // 2. Upload file directly to R2 (skip in static demo mode)
      if (!IS_STATIC_MODE) {
        const putRes = await fetch(uploadUrl, {
          method: 'PUT',
          body: receiptFile,
          headers: {
            'Content-Type': receiptFile.type || 'application/octet-stream',
          },
        });

        if (!putRes.ok) {
          throw new Error(
            lang === 'ar'
              ? 'تعذر رفع صورة الإيصال، يرجى المحاولة مرة أخرى.'
              : 'Failed to upload receipt image. Please try again.'
          );
        }
      }

      // 3. Submit payment record
      await apiFetch('/api/enrollments/payments', {
        method: 'POST',
        body: {
          groupId,
          method,
          senderNumber: senderNumber.trim(),
          receiptKey: key,
          ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
        },
        lang,
      });

      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'حدث خطأ أثناء إرسال طلب الدفع.'
              : 'An error occurred while submitting your payment.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (loadError || !group) {
    return (
      <EmptyState
        icon={<CreditCard className="h-5 w-5" />}
        title={loadError ?? (lang === 'ar' ? 'المجموعة غير موجودة' : 'Group not found')}
        action={
          <Link to="/courses">
            <Button variant="secondary">
              {lang === 'ar' ? 'العودة إلى الكورسات' : 'Back to Courses'}
            </Button>
          </Link>
        }
      />
    );
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="text-center space-y-5 p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold text-ink-primary">
              {lang === 'ar' ? 'تم استلام إيصال الدفع' : 'Payment Receipt Submitted'}
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              {lang === 'ar'
                ? 'جاري التحقق من الدفع، قد يستغرق ذلك من 5 دقائق إلى 12 ساعة'
                : 'Verifying your payment. This usually takes between 5 minutes and 12 hours.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to="/student/subscriptions">
              <Button>{lang === 'ar' ? 'متابعة حالة الطلب' : 'View Payment Status'}</Button>
            </Link>
            <Link to="/student">
              <Button variant="secondary">
                {lang === 'ar' ? 'العودة للرئيسية' : 'Back to Dashboard'}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const vodafoneNumber = settings.vodafoneCashNumber || '—';
  const instapayAddress = settings.instapayAddress || '—';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'إتمام الاشتراك' : 'Complete Enrollment'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {platformConfig.paymentInstructions[lang]}
        </p>
      </div>

      {/* Group Summary */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {course && (
              <p className="text-xs text-ink-muted">
                {lang === 'ar' ? course.titleAr : course.titleEn}
              </p>
            )}
            <h2 className="text-lg font-semibold text-ink-primary">{group.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="active">
              {group.billingModel === 'free' || group.price === 0
                ? lang === 'ar'
                  ? 'مجاني'
                  : 'Free'
                : `${group.price} ${lang === 'ar' ? 'ج.م' : 'EGP'}`}
            </Badge>
            <Badge variant="neutral">
              {group.billingModel === 'monthly'
                ? lang === 'ar'
                  ? 'اشتراك شهري'
                  : 'Monthly'
                : group.billingModel === 'one_time'
                  ? lang === 'ar'
                    ? 'دفعة واحدة'
                    : 'One-time'
                  : lang === 'ar'
                    ? 'مجاني'
                    : 'Free'}
            </Badge>
          </div>
        </div>
      </Card>

      {/* Transfer Accounts */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="space-y-2">
          <p className="text-xs font-medium text-ink-muted">
            {lang === 'ar' ? 'فودافون كاش' : 'Vodafone Cash'}
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-semibold text-ink-primary" dir="ltr">
              {vodafoneNumber}
            </span>
            {settings.vodafoneCashNumber && (
              <button
                type="button"
                onClick={() => void handleCopy('vodafone', settings.vodafoneCashNumber!)}
                className="inline-flex items-center gap-1 rounded-lg border border-line-hairline px-2.5 py-1 text-xs text-ink-secondary hover:bg-subtle"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>
                  {copiedField === 'vodafone'
                    ? lang === 'ar'
                      ? 'تم النسخ'
                      : 'Copied'
                    : lang === 'ar'
                      ? 'نسخ'
                      : 'Copy'}
                </span>
              </button>
            )}
          </div>
        </Card>

        <Card className="space-y-2">
          <p className="text-xs font-medium text-ink-muted">
            {lang === 'ar' ? 'إنستا باي' : 'InstaPay'}
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-semibold text-ink-primary truncate" dir="ltr">
              {instapayAddress}
            </span>
            {settings.instapayAddress && (
              <button
                type="button"
                onClick={() => void handleCopy('instapay', settings.instapayAddress!)}
                className="inline-flex items-center gap-1 rounded-lg border border-line-hairline px-2.5 py-1 text-xs text-ink-secondary hover:bg-subtle shrink-0"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>
                  {copiedField === 'instapay'
                    ? lang === 'ar'
                      ? 'تم النسخ'
                      : 'Copied'
                    : lang === 'ar'
                      ? 'نسخ'
                      : 'Copy'}
                </span>
              </button>
            )}
          </div>
        </Card>
      </div>

      {/* Payment Submission Form */}
      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-ink-primary">
              {lang === 'ar' ? 'طريقة التحويل' : 'Payment Method'}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMethod('vodafone_cash')}
                className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                  method === 'vodafone_cash'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line-hairline bg-surface text-ink-secondary hover:bg-subtle'
                }`}
              >
                {lang === 'ar' ? 'فودافون كاش' : 'Vodafone Cash'}
              </button>
              <button
                type="button"
                onClick={() => setMethod('instapay')}
                className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                  method === 'instapay'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line-hairline bg-surface text-ink-secondary hover:bg-subtle'
                }`}
              >
                {lang === 'ar' ? 'إنستا باي' : 'InstaPay'}
              </button>
            </div>
          </div>

          <Input
            label={lang === 'ar' ? 'رقم الهاتف المحول منه' : 'Sender Phone Number'}
            value={senderNumber}
            onChange={(e) => setSenderNumber(e.target.value)}
            placeholder="010xxxxxxxx"
            dir="ltr"
            required
          />

          <Input
            label={lang === 'ar' ? 'كود الخصم (اختياري)' : 'Coupon Code (Optional)'}
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            placeholder="SAVE20"
            dir="ltr"
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium text-ink-primary">
              {lang === 'ar' ? 'صورة إيصال التحويل' : 'Payment Receipt Screenshot'}
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-hairline bg-canvas px-4 py-6 text-center hover:border-accent transition-colors">
              <Upload className="h-5 w-5 text-accent" />
              <span className="text-sm font-medium text-ink-primary">
                {receiptFile
                  ? receiptFile.name
                  : lang === 'ar'
                    ? 'اضغط لاختيار صورة الإيصال'
                    : 'Click to select receipt image'}
              </span>
              <span className="text-xs text-ink-muted">PNG, JPG, WEBP</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          {submitError && (
            <p className="text-sm text-[var(--status-danger)]">{submitError}</p>
          )}

          <div className="flex justify-end">
            <Button type="submit" loading={isSubmitting}>
              {lang === 'ar' ? 'إرسال طلب الدفع' : 'Submit Payment'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
