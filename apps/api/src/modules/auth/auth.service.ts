import { and, eq, gt, isNull } from 'drizzle-orm';
import { getDb, passwordResets, users, type TeacherProfile } from '../../db';
import { getJwtSecret } from '../../core/auth-middleware';
import { generateRandomToken, hashPassword, signJwt, verifyPassword } from '../../core/crypto';
import { AppError } from '../../core/errors';
import { createMailService } from '../../core/mail';
import type { AuthUser, WorkerBindings } from '../../core/types';
import { logAudit } from '../../core/audit';

export function toPublicUser(user: typeof users.$inferSelect): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    whatsapp: user.whatsapp,
    role: user.role,
    status: user.status,
    teacherProfile: user.teacherProfile,
    supervisorPermissions: user.supervisorPermissions,
  };
}

async function issueAuthToken(user: AuthUser, env: WorkerBindings): Promise<string> {
  return signJwt({ sub: user.id, role: user.role }, getJwtSecret(env));
}

export async function registerStudent(
  env: WorkerBindings,
  input: { email: string; password: string; name: string; phone?: string; whatsapp?: string }
) {
  const db = getDb(env.DB);
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'البريد الإلكتروني مسجل بالفعل');
  }

  const passwordHash = await hashPassword(input.password);
  const id = crypto.randomUUID();

  await db.insert(users).values({
    id,
    email: input.email,
    passwordHash,
    name: input.name,
    phone: input.phone ?? null,
    whatsapp: input.whatsapp ?? null,
    role: 'student',
    status: 'active',
  });

  const [created] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  const publicUser = toPublicUser(created);
  const token = await issueAuthToken(publicUser, env);

  await logAudit(db, {
    actorId: publicUser.id,
    actorName: publicUser.name,
    summary: `انضم الطالب ${publicUser.name} إلى المنصة`,
    category: 'user',
  });

  return { token, user: publicUser };
}

export async function registerTeacher(
  env: WorkerBindings,
  input: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    whatsapp?: string;
    teacherProfile: TeacherProfile;
  }
) {
  const db = getDb(env.DB);
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'البريد الإلكتروني مسجل بالفعل');
  }

  const passwordHash = await hashPassword(input.password);
  const id = crypto.randomUUID();

  await db.insert(users).values({
    id,
    email: input.email,
    passwordHash,
    name: input.name,
    phone: input.phone ?? null,
    whatsapp: input.whatsapp ?? null,
    role: 'teacher',
    status: 'pending_approval',
    teacherProfile: input.teacherProfile,
  });

  const [created] = await db.select().from(users).where(eq(users.id, id)).limit(1);

  await logAudit(db, {
    actorId: id,
    actorName: input.name,
    summary: `تقدم المعلم ${input.name} بطلب انضمام وينتظر موافقة الإدارة`,
    category: 'user',
  });

  return {
    message: 'تم استلام طلب تسجيلك بنجاح، حسابك قيد المراجعة من قبل الإدارة وسيتم تفعيله فور الموافقة',
    user: toPublicUser(created),
  };
}

export async function loginUser(
  env: WorkerBindings,
  input: { email: string; password: string }
) {
  const db = getDb(env.DB);
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
  }

  if (user.status === 'pending_approval') {
    throw new AppError(
      403,
      'ACCOUNT_PENDING',
      'حسابك قيد المراجعة من قبل الإدارة، يرجى الانتظار حتى يتم تفعيله'
    );
  }

  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'تم إيقاف هذا الحساب، يرجى التواصل مع الإدارة');
  }

  const publicUser = toPublicUser(user);
  const token = await issueAuthToken(publicUser, env);

  return { token, user: publicUser };
}

export async function requestPasswordReset(env: WorkerBindings, email: string) {
  const db = getDb(env.DB);
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    return { message: 'إذا كان البريد الإلكتروني مسجلاً لدينا فسيصلك رابط استعادة كلمة المرور' };
  }

  const token = generateRandomToken(32);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);

  // Invalidate any previous unused reset tokens for this user
  await db
    .update(passwordResets)
    .set({ usedAt: now })
    .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));

  await db.insert(passwordResets).values({
    token,
    userId: user.id,
    expiresAt,
  });

  const mail = createMailService({
    apiKey: env.RESEND_API_KEY,
    from: env.MAIL_FROM ?? 'Academy Source <noreply@example.com>',
  });

  await mail.send({
    to: user.email,
    subject: 'استعادة كلمة المرور',
    html: `<p>مرحباً ${user.name}،</p><p>استخدم الرمز التالي لإعادة تعيين كلمة المرور:</p><p><strong>${token}</strong></p><p>الرمز صالح لمدة ساعة واحدة.</p>`,
    text: `مرحباً ${user.name}، رمز استعادة كلمة المرور الخاص بك هو: ${token} (صالح لمدة ساعة واحدة).`,
  });

  return { message: 'إذا كان البريد الإلكتروني مسجلاً لدينا فسيصلك رابط استعادة كلمة المرور' };
}

export async function resetPasswordWithToken(
  env: WorkerBindings,
  input: { token: string; newPassword: string }
) {
  const db = getDb(env.DB);
  const now = new Date();

  const [resetRow] = await db
    .update(passwordResets)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResets.token, input.token),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, now)
      )
    )
    .returning();

  if (!resetRow) {
    throw new AppError(400, 'INVALID_RESET_TOKEN', 'رمز استعادة كلمة المرور غير صالح أو منتهي الصلاحية');
  }

  const passwordHash = await hashPassword(input.newPassword);

  await db
    .update(users)
    .set({ passwordHash })
    .where(eq(users.id, resetRow.userId));

  return { message: 'تم تغيير كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن' };
}
