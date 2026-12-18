import { Download, Smartphone } from 'lucide-react';
import { platformConfig } from '@config/platform.config';
import { useI18n } from '../../core/i18n';
import { Modal } from './Modal';
import { Button } from './Button';

export interface AppDownloadModalProps {
  open: boolean;
  onClose: () => void;
}

export function AppDownloadModal({ open, onClose }: AppDownloadModalProps) {
  const { t } = useI18n();
  const { appName, version, downloadUrls } = platformConfig.lnkPlayer;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${appName} — ${t('appDownload.title')}`}
      description={t('appDownload.subtitle')}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div className="space-y-2.5">
          <a
            href={downloadUrls.androidApk}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-lg border border-line-hairline bg-canvas px-4 py-3.5 text-sm font-medium text-ink-primary transition-colors hover:border-accent hover:bg-accent-soft/40"
          >
            <span className="flex items-center gap-2.5">
              <Smartphone className="h-4 w-4 text-accent" />
              <span>{t('appDownload.androidApk')}</span>
            </span>
            <Download className="h-4 w-4 text-ink-muted" />
          </a>
          <p className="text-xs text-ink-secondary">{t('appDownload.androidOnlyNote')}</p>
        </div>

        <div className="space-y-3 rounded-lg border border-line-hairline bg-subtle/50 p-4">
          <div>
            <p className="text-sm font-medium text-ink-primary">{t('appDownload.step1Title')}</p>
            <p className="text-xs text-ink-secondary mt-0.5">{t('appDownload.step1Desc')}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-ink-primary">{t('appDownload.step2Title')}</p>
            <p className="text-xs text-ink-secondary mt-0.5">{t('appDownload.step2Desc')}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-ink-primary">{t('appDownload.step3Title')}</p>
            <p className="text-xs text-ink-secondary mt-0.5">{t('appDownload.step3Desc')}</p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line-hairline pt-4">
          <span className="text-xs text-ink-muted">
            {t('appDownload.version')}: {version}
          </span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t('common.close')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
