import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { platformConfig } from '@config/platform.config';
import { isProductionJwtConfigValid } from './core/auth-middleware';
import { AppError, formatErrorResponse, handleAppError } from './core/errors';
import type { AppEnv } from './core/types';
import { runDailyCron } from './cron';
import { adminRoutes } from './modules/admin';
import { assessmentsRoutes } from './modules/assessments';
import { authRoutes } from './modules/auth';
import { catalogRoutes } from './modules/catalog';
import { contentRoutes } from './modules/content';
import { enrollmentsRoutes } from './modules/enrollments';
import { financeRoutes } from './modules/finance';
import { playerRoutes } from './modules/player';
import { supportRoutes } from './modules/support';

const app = new Hono<AppEnv>();

function resolveAllowedOrigin(origin: string, env: AppEnv['Bindings']): string | null {
  if (!origin) return null;
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const configured = env.ALLOWED_ORIGINS?.split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (configured && configured.length > 0) {
    return configured.includes(normalizedOrigin) ? origin : null;
  }

  if (env.ENVIRONMENT === 'development') {
    try {
      const parsed = new URL(normalizedOrigin);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return origin;
      }
    } catch {
      return null;
    }
  }

  return null;
}

app.use(
  '/api/*',
  cors({
    origin: (origin, c) => resolveAllowedOrigin(origin, c.env),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use('/api/*', async (c, next) => {
  if (!isProductionJwtConfigValid(c.env)) {
    throw new AppError(500, 'CONFIG_ERROR', 'إعدادات الأمان غير مكتملة');
  }

  if (c.req.method === 'POST' || c.req.method === 'PUT' || c.req.method === 'PATCH') {
    const contentLength = Number(c.req.header('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > 1024 * 1024) {
      throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'حجم الطلب يتجاوز الحد المسموح');
    }
  }

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  await next();
});

app.onError((err, c) => handleAppError(err, c));

app.notFound((c) => {
  return c.json(formatErrorResponse('NOT_FOUND', 'المسار غير موجود'), 404);
});

app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    name: platformConfig.academyName.en,
    environment: c.env.ENVIRONMENT,
  });
});

app.route('/api/auth', authRoutes);
app.route('/api/catalog', catalogRoutes);
app.route('/api/enrollments', enrollmentsRoutes);
app.route('/api/content', contentRoutes);
app.route('/api/assessments', assessmentsRoutes);
app.route('/api/player', playerRoutes);
app.route('/api/support', supportRoutes);
app.route('/api/finance', financeRoutes);
app.route('/api/admin', adminRoutes);

export default {
  fetch: app.fetch,
  async scheduled(
    _controller: ScheduledController,
    env: AppEnv['Bindings'],
    ctx: ExecutionContext
  ): Promise<void> {
    ctx.waitUntil(runDailyCron(env));
  },
};
