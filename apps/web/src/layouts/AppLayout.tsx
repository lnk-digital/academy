import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Compass,
  CreditCard,
  Download,
  FileText,
  Globe,
  HelpCircle,
  Home,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  Type,
  UserCheck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { platformConfig } from '@config/platform.config';
import { type FontScalePreset } from '@config/theme.config';
import { apiFetch } from '../core/api';
import { useAuth, type AuthUser } from '../core/auth';
import { useI18n, type TranslationKey } from '../core/i18n';
import { useTheme } from '../core/theme';
import { AppDownloadModal } from '../components/ui/AppDownloadModal';
import { Button } from '../components/ui/Button';

interface NavItem {
  to: string;
  labelKey: TranslationKey;
  icon: LucideIcon;
  end?: boolean;
}

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string | number;
}

const FONT_SCALES: FontScalePreset[] = ['sm', 'md', 'lg'];

function getNavItemsForUser(user: AuthUser): NavItem[] {
  if (user.role === 'student') {
    return [
      { to: '/student', labelKey: 'sidebar.student.overview', icon: Home, end: true },
      { to: '/student/courses', labelKey: 'sidebar.student.courses', icon: BookOpen },
      { to: '/courses', labelKey: 'sidebar.student.catalog', icon: Compass },
      { to: '/student/assignments', labelKey: 'sidebar.student.assignments', icon: FileText },
      { to: '/student/certificates', labelKey: 'sidebar.student.certificates', icon: Award },
      { to: '/student/support', labelKey: 'sidebar.student.support', icon: HelpCircle },
    ];
  }

  if (user.role === 'teacher') {
    return [
      { to: '/teacher', labelKey: 'sidebar.teacher.overview', icon: Home, end: true },
      { to: '/teacher/courses', labelKey: 'sidebar.teacher.courses', icon: BookOpen },
      { to: '/teacher/groups', labelKey: 'sidebar.teacher.groups', icon: Layers },
      { to: '/teacher/assignments', labelKey: 'sidebar.teacher.assignments', icon: FileText },
      { to: '/teacher/students', labelKey: 'sidebar.teacher.students', icon: Users },
      { to: '/teacher/comms', labelKey: 'sidebar.teacher.comms', icon: MessageSquare },
    ];
  }

  const isAdmin = user.role === 'admin';
  const perms = user.supervisorPermissions;

  const items: NavItem[] = [
    { to: '/admin', labelKey: 'sidebar.admin.overview', icon: Home, end: true },
  ];

  if (isAdmin || perms?.canManageUsers) {
    items.push(
      { to: '/admin/users', labelKey: 'sidebar.admin.users', icon: Users },
      { to: '/admin/teachers', labelKey: 'sidebar.admin.teachers', icon: UserCheck }
    );
  }

  if (isAdmin || perms?.canManageContent) {
    items.push({ to: '/admin/courses', labelKey: 'sidebar.admin.courses', icon: BookOpen });
  }

  if (isAdmin || perms?.canApprovePayments) {
    items.push({ to: '/admin/payments', labelKey: 'sidebar.admin.payments', icon: CreditCard });
  }

  if (isAdmin) {
    items.push({ to: '/admin/finance', labelKey: 'sidebar.admin.finance', icon: Wallet });
  }

  if (isAdmin || perms?.canViewFinance) {
    items.push({ to: '/admin/reports', labelKey: 'sidebar.admin.reports', icon: BarChart3 });
  }

  if (isAdmin || perms?.canHandleSupport) {
    items.push({ to: '/admin/support', labelKey: 'sidebar.admin.support', icon: HelpCircle });
  }

  if (isAdmin) {
    items.push({ to: '/admin/settings', labelKey: 'sidebar.admin.settings', icon: Settings });
  }

  return items;
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useI18n();
  const { theme, toggleTheme, fontScale, setFontScale } = useTheme();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const navItems = useMemo(() => (user ? getNavItemsForUser(user) : []), [user]);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ notifications: NotificationRow[] }>(
        '/api/support/notifications',
        { lang }
      );
      setNotifications(res.notifications ?? []);
    } catch {
      // Keep quiet on background notification fetch errors
    }
  }, [user, lang]);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
    try {
      await apiFetch(`/api/support/notifications/${id}/read`, {
        method: 'PATCH',
        lang,
      });
    } catch {
      // Ignore silent failure
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const cycleFontScale = () => {
    const idx = FONT_SCALES.indexOf(fontScale);
    const next = FONT_SCALES[(idx + 1) % FONT_SCALES.length];
    setFontScale(next);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  const roleLabel = t(`role.${user.role}` as TranslationKey);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-line-hairline px-5">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-semibold text-ink-primary"
          onClick={() => setSidebarOpen(false)}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-contrast text-sm font-bold">
            {platformConfig.academyName[lang].slice(0, 1)}
          </span>
          <span className="text-sm font-semibold tracking-tight">
            {platformConfig.academyName[lang]}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label={t('common.close')}
          className="lg:hidden rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-line-hairline p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-subtle text-sm font-semibold text-ink-primary">
            {user.name.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink-primary">{user.name}</p>
            <p className="truncate text-xs text-ink-muted">{roleLabel}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="w-full justify-start"
          onClick={handleLogout}
          icon={<LogOut className="h-3.5 w-3.5" />}
        >
          {t('nav.logout')}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-e border-line-hairline bg-surface">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-ink-primary/40"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-64 max-w-[80vw] bg-surface h-full border-e border-line-hairline"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line-hairline bg-surface/95 px-4 sm:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          {/* End action cluster (Top-Left in RTL) */}
          <div className="flex items-center gap-2">
            {/* Student-only LNK Player Download Button */}
            {user.role === 'student' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDownloadModalOpen(true)}
                icon={<Download className="h-3.5 w-3.5 text-accent" />}
              >
                <span className="hidden sm:inline">{t('appDownload.button')}</span>
              </Button>
            )}

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label={t('notifications.title')}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-hairline bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-contrast">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-line-hairline bg-surface p-2 z-50">
                  <div className="flex items-center justify-between border-b border-line-hairline px-3 py-2">
                    <span className="text-sm font-semibold text-ink-primary">
                      {t('notifications.title')}
                    </span>
                    {unreadCount > 0 && (
                      <span className="text-xs text-ink-muted">
                        {unreadCount}
                      </span>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-line-hairline">
                    {notifications.length === 0 ? (
                      <p className="px-3 py-6 text-center text-xs text-ink-muted">
                        {t('notifications.empty')}
                      </p>
                    ) : (
                      notifications.map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => void markNotificationRead(notif.id)}
                          className={`w-full text-start px-3 py-2.5 transition-colors hover:bg-subtle/60 ${
                            notif.isRead ? 'opacity-70' : 'bg-accent-soft/25'
                          }`}
                        >
                          <p className="text-xs font-semibold text-ink-primary">
                            {notif.title}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-secondary line-clamp-2">
                            {notif.body}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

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
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>

      {user.role === 'student' && (
        <AppDownloadModal
          open={downloadModalOpen}
          onClose={() => setDownloadModalOpen(false)}
        />
      )}
    </div>
  );
}
