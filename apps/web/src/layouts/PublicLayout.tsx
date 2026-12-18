import { Link, Outlet } from 'react-router-dom';
import { Globe, Moon, Sun, Type } from 'lucide-react';
import { platformConfig } from '@config/platform.config';
import { type FontScalePreset } from '@config/theme.config';
import { useAuth, getRoleHomePath } from '../core/auth';
import { useI18n } from '../core/i18n';
import { useTheme } from '../core/theme';
import { Button } from '../components/ui/Button';

const FONT_SCALES: FontScalePreset[] = ['sm', 'md', 'lg'];

export function PublicLayout() {
  const { lang, toggleLang, t } = useI18n();
  const { theme, toggleTheme, fontScale, setFontScale } = useTheme();
  const { user } = useAuth();

  const cycleFontScale = () => {
    const idx = FONT_SCALES.indexOf(fontScale);
    const next = FONT_SCALES[(idx + 1) % FONT_SCALES.length];
    setFontScale(next);
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-line-hairline bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-semibold text-ink-primary hover:text-accent transition-colors"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-contrast text-sm font-bold">
                {platformConfig.academyName[lang].slice(0, 1)}
              </span>
              <span className="text-base tracking-tight">
                {platformConfig.academyName[lang]}
              </span>
            </Link>

            <nav className="hidden sm:flex items-center gap-4">
              <Link
                to="/courses"
                className="text-sm font-medium text-ink-secondary hover:text-ink-primary transition-colors"
              >
                {t('nav.courses')}
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cycleFontScale}
              title={t('appearance.fontSize')}
              aria-label={t('appearance.fontSize')}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-line-hairline bg-surface px-2.5 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
            >
              <Type className="h-3.5 w-3.5" />
              <span className="uppercase">{fontScale}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'light' ? t('appearance.darkMode') : t('appearance.lightMode')}
              aria-label={theme === 'light' ? t('appearance.darkMode') : t('appearance.lightMode')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              aria-label={t('appearance.language')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-hairline bg-surface px-2.5 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{t('appearance.switchLang')}</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 ms-2">
              {user ? (
                <Link to={getRoleHomePath(user.role)}>
                  <Button size="sm">{t('nav.dashboard')}</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="ghost" size="sm">
                      {t('nav.login')}
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button size="sm">{t('nav.register')}</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
