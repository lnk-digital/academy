import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { apiFetch, ApiError } from '../../core/api';
import { useI18n } from '../../core/i18n';
import { Button, Card, Input, Spinner, Textarea } from '../../components/ui';
import type { OperationalSettingsData } from './admin.types';

export function AdminSettingsPage() {
  const { lang } = useI18n();

  const [heroTitleAr, setHeroTitleAr] = useState('');
  const [heroTitleEn, setHeroTitleEn] = useState('');
  const [heroSubtitleAr, setHeroSubtitleAr] = useState('');
  const [heroSubtitleEn, setHeroSubtitleEn] = useState('');
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState('');
  const [instapayAccount, setInstapayAccount] = useState('');
  const [inactiveStudentDays, setInactiveStudentDays] = useState('7');
  const [idleGroupDays, setIdleGroupDays] = useState('14');
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ settings: OperationalSettingsData }>(
        '/api/admin/settings',
        { lang }
      );
      const s = res.settings ?? {};
      setHeroTitleAr(s.heroTitleAr ?? '');
      setHeroTitleEn(s.heroTitleEn ?? '');
      setHeroSubtitleAr(s.heroSubtitleAr ?? '');
      setHeroSubtitleEn(s.heroSubtitleEn ?? '');
      setVodafoneCashNumber(s.vodafoneCashNumber ?? '');
      setInstapayAccount(s.instapayAccount ?? '');
      setInactiveStudentDays(String(s.inactiveStudentDays ?? 7));
      setIdleGroupDays(String(s.idleGroupDays ?? 14));
      setMaintenanceMode(Boolean(s.maintenanceMode));
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل الإعدادات.'
            : 'Unable to load settings.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: {
          heroTitleAr: heroTitleAr.trim(),
          heroTitleEn: heroTitleEn.trim(),
          heroSubtitleAr: heroSubtitleAr.trim(),
          heroSubtitleEn: heroSubtitleEn.trim(),
          vodafoneCashNumber: vodafoneCashNumber.trim(),
          instapayAccount: instapayAccount.trim(),
          inactiveStudentDays: Number(inactiveStudentDays) || 7,
          idleGroupDays: Number(idleGroupDays) || 14,
          maintenanceMode,
        },
        lang,
      });
      setNotice(
        lang === 'ar' ? 'تم حفظ الإعدادات بنجاح.' : 'Settings saved successfully.'
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ الإعدادات.'
            : 'Unable to save settings.'
      );
    } finally {
      setSaving(false);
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {lang === 'ar' ? 'الإعدادات' : 'Settings'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {lang === 'ar'
            ? 'إعدادات الصفحة الرئيسية، حسابات الدفع، تنبيهات المتابعة، ووضع الصيانة.'
            : 'Landing page copy, payment accounts, alert thresholds, and maintenance mode.'}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-line-hairline bg-accent-soft/40 px-4 py-3 text-sm text-ink-primary">
          {notice}
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-ink-primary">
            {lang === 'ar' ? 'واجهة الصفحة الرئيسية' : 'Landing Page Hero'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label={lang === 'ar' ? 'العنوان الرئيسي (عربي)' : 'Hero Title (Arabic)'}
              value={heroTitleAr}
              onChange={(e) => setHeroTitleAr(e.target.value)}
            />
            <Input
              label={lang === 'ar' ? 'العنوان الرئيسي (إنجليزي)' : 'Hero Title (English)'}
              value={heroTitleEn}
              onChange={(e) => setHeroTitleEn(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Textarea
              label={lang === 'ar' ? 'الوصف الفرعي (عربي)' : 'Hero Subtitle (Arabic)'}
              value={heroSubtitleAr}
              onChange={(e) => setHeroSubtitleAr(e.target.value)}
              rows={2}
            />
            <Textarea
              label={lang === 'ar' ? 'الوصف الفرعي (إنجليزي)' : 'Hero Subtitle (English)'}
              value={heroSubtitleEn}
              onChange={(e) => setHeroSubtitleEn(e.target.value)}
              rows={2}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-ink-primary">
            {lang === 'ar' ? 'حسابات استلام المدفوعات' : 'Payment Receiving Accounts'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label={lang === 'ar' ? 'رقم فودافون كاش' : 'Vodafone Cash Number'}
              value={vodafoneCashNumber}
              onChange={(e) => setVodafoneCashNumber(e.target.value)}
            />
            <Input
              label={lang === 'ar' ? 'حساب InstaPay' : 'InstaPay Account'}
              value={instapayAccount}
              onChange={(e) => setInstapayAccount(e.target.value)}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-ink-primary">
            {lang === 'ar' ? 'تنبيهات المتابعة والصيانة' : 'Alerts & Maintenance'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label={
                lang === 'ar'
                  ? 'تنبيه انقطاع الطالب بعد (أيام)'
                  : 'Inactive Student Threshold (days)'
              }
              type="number"
              min={1}
              value={inactiveStudentDays}
              onChange={(e) => setInactiveStudentDays(e.target.value)}
            />
            <Input
              label={
                lang === 'ar'
                  ? 'تنبيه خمول المجموعة بعد (أيام)'
                  : 'Idle Group Threshold (days)'
              }
              type="number"
              min={1}
              value={idleGroupDays}
              onChange={(e) => setIdleGroupDays(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="h-4 w-4 accent-[#C25E2E]"
            />
            <span className="text-sm font-medium text-ink-primary">
              {lang === 'ar' ? 'تفعيل وضع الصيانة' : 'Enable Maintenance Mode'}
            </span>
          </label>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" />}>
            {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}
