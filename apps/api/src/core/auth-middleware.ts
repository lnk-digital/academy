import { eq } from 'drizzle-orm';
import type { Context, MiddlewareHandler } from 'hono';
import { getDb, users, type SupervisorPermissions } from '../db';
import { verifyJwt } from './crypto';
import { AppError } from './errors';
import type { AppEnv, AuthUser, UserRole, WorkerBindings } from './types';

export type PermissionKey =
  | keyof SupervisorPermissions
  | 'catalog'
  | 'payments'
  | 'students'
  | 'content'
  | 'support'
  | 'finance';

const PERMISSION_MAP: Record<PermissionKey, keyof SupervisorPermissions> = {
  canApprovePayments: 'canApprovePayments',
  canManageUsers: 'canManageUsers',
  canManageContent: 'canManageContent',
  canHandleSupport: 'canHandleSupport',
  canViewFinance: 'canViewFinance',
  payments: 'canApprovePayments',
  students: 'canManageUsers',
  catalog: 'canManageContent',
  content: 'canManageContent',
  support: 'canHandleSupport',
  finance: 'canViewFinance',
};

export const DEV_JWT_FALLBACK = 'academy-source-dev-jwt-secret-change-in-prod';

export function isProductionJwtConfigValid(env: WorkerBindings): boolean {
  if (env.ENVIRONMENT === 'development') return true;
  const secret = env.JWT_SECRET?.trim();
  return Boolean(secret && secret !== DEV_JWT_FALLBACK);
}

export function getJwtSecret(env: WorkerBindings): string {
  const secret = env.JWT_SECRET?.trim();
  if (env.ENVIRONMENT === 'development') {
    return secret || DEV_JWT_FALLBACK;
  }

  if (secret && secret !== DEV_JWT_FALLBACK) {
    return secret;
  }

  throw new AppError(500, 'CONFIG_ERROR', 'إعدادات الأمان غير مكتملة');
}

function extractBearerToken(c: Context<AppEnv>): string | null {
  const header = c.req.header('Authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

async function resolveAuthUser(c: Context<AppEnv>, token: string): Promise<AuthUser | null> {
  const payload = await verifyJwt(token, getJwtSecret(c.env));
  if (!payload?.sub) return null;

  const db = getDb(c.env.DB);
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      whatsapp: users.whatsapp,
      role: users.role,
      status: users.status,
      teacherProfile: users.teacherProfile,
      supervisorPermissions: users.supervisorPermissions,
    })
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  if (!user || user.status !== 'active') {
    return null;
  }

  return user;
}

/**
 * Verifies the Bearer JWT and attaches the active user to `c.get('user')`.
 */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = extractBearerToken(c);
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولاً');
  }

  const user = await resolveAuthUser(c, token);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'انتهت جلسة الدخول أو الحساب غير مفعل');
  }

  c.set('user', user);
  await next();
};

/**
 * Attaches `c.get('user')` if a valid Bearer JWT is present; otherwise continues anonymously.
 */
export const optionalAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = extractBearerToken(c);
  if (token) {
    const user = await resolveAuthUser(c, token);
    if (user) {
      c.set('user', user);
    }
  }
  await next();
};

/**
 * Restricts route access to users with one of the specified roles.
 */
export function requireRole(...roles: UserRole[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولاً');
    }
    if (!roles.includes(user.role)) {
      throw new AppError(403, 'FORBIDDEN', 'ليس لديك صلاحية للوصول إلى هذا القسم');
    }
    await next();
  };
}

/**
 * Returns true if the user is an admin or a supervisor with any of the required permissions.
 */
export function hasPermission(user: AuthUser, ...perms: PermissionKey[]): boolean {
  if (user.role === 'admin') return true;
  if (user.role !== 'supervisor') return false;

  const permissions = user.supervisorPermissions;
  if (!permissions) return false;

  return perms.some((perm) => {
    const mapped = PERMISSION_MAP[perm];
    return permissions[mapped] === true;
  });
}

/**
 * Granular permission guard: admins always pass; supervisors pass only if the permission is enabled.
 */
export function requirePermission(...perms: PermissionKey[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولاً');
    }
    if (!hasPermission(user, ...perms)) {
      throw new AppError(403, 'FORBIDDEN', 'ليس لديك الصلاحية المطلوبة لتنفيذ هذا الإجراء');
    }
    await next();
  };
}
