import { Hono } from 'hono';
import { requireAuth } from '../../core/auth-middleware';
import { parseJsonBody } from '../../core/errors';
import { rateLimit } from '../../core/rate-limit';
import type { AppEnv } from '../../core/types';
import {
  forgotPasswordSchema,
  loginSchema,
  registerStudentSchema,
  registerTeacherSchema,
  resetPasswordSchema,
} from './auth.schemas';
import {
  loginUser,
  registerStudent,
  registerTeacher,
  requestPasswordReset,
  resetPasswordWithToken,
} from './auth.service';

export const authRoutes = new Hono<AppEnv>();

const loginRateLimit = rateLimit({ maxRequests: 25, windowMs: 60_000 });
const registerRateLimit = rateLimit({ maxRequests: 30, windowMs: 60_000 });
const resetRateLimit = rateLimit({ maxRequests: 15, windowMs: 60_000 });

authRoutes.post('/register/student', registerRateLimit, async (c) => {
  const body = await parseJsonBody(c, registerStudentSchema);
  const result = await registerStudent(c.env, body);
  return c.json(result, 201);
});

authRoutes.post('/register/teacher', registerRateLimit, async (c) => {
  const body = await parseJsonBody(c, registerTeacherSchema);
  const result = await registerTeacher(c.env, body);
  return c.json(result, 201);
});

authRoutes.post('/login', loginRateLimit, async (c) => {
  const body = await parseJsonBody(c, loginSchema);
  const result = await loginUser(c.env, body);
  return c.json(result);
});

authRoutes.get('/me', requireAuth, (c) => {
  return c.json({ user: c.get('user') });
});

authRoutes.post('/forgot-password', resetRateLimit, async (c) => {
  const body = await parseJsonBody(c, forgotPasswordSchema);
  const result = await requestPasswordReset(c.env, body.email);
  return c.json(result);
});

authRoutes.post('/reset-password', resetRateLimit, async (c) => {
  const body = await parseJsonBody(c, resetPasswordSchema);
  const result = await resetPasswordWithToken(c.env, body);
  return c.json(result);
});
