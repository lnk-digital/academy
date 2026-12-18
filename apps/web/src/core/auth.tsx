import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { apiFetch, clearAuthToken, getAuthToken, setAuthToken } from './api';
import { useI18n } from './i18n';
import { Spinner } from '../components/ui/Spinner';

export type UserRole = 'student' | 'teacher' | 'supervisor' | 'admin';
export type UserStatus = 'active' | 'pending_approval' | 'suspended';

export interface TeacherProfile {
  job?: string;
  specialty?: string;
  subjects?: string[] | string;
  bio?: string;
  bioAr?: string;
  bioEn?: string;
  avatarKey?: string;
  yearsOfExperience?: number;
}

export interface SupervisorPermissions {
  canApprovePayments?: boolean;
  canManageUsers?: boolean;
  canManageContent?: boolean;
  canHandleSupport?: boolean;
  canViewFinance?: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  role: UserRole;
  status: UserStatus;
  teacherProfile: TeacherProfile | null;
  supervisorPermissions: SupervisorPermissions | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshMe: () => Promise<AuthUser | null>;
  setSession: (token: string, user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case 'student':
      return '/student';
    case 'teacher':
      return '/teacher';
    case 'supervisor':
    case 'admin':
      return '/admin';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getAuthToken()));

  const refreshMe = useCallback(async (): Promise<AuthUser | null> => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      const data = await apiFetch<{ user: AuthUser }>('/api/auth/me', { lang });
      setUser(data.user);
      return data.user;
    } catch {
      clearAuthToken();
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        lang,
        skipAuth: true,
      });
      setAuthToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [lang]
  );

  const setSession = useCallback((token: string, nextUser: AuthUser) => {
    setAuthToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      login,
      logout,
      refreshMe,
      setSession,
    }),
    [user, isLoading, login, logout, refreshMe, setSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

export function RequireRole({
  roles,
  permission,
  children,
}: {
  roles: UserRole[];
  permission?: keyof SupervisorPermissions;
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!roles.includes(user.role)) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  if (
    user.role === 'supervisor' &&
    permission &&
    !user.supervisorPermissions?.[permission]
  ) {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}
