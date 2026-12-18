import type { SupervisorPermissions, TeacherProfile } from '../db/schema';

export type UserRole = 'student' | 'teacher' | 'supervisor' | 'admin';
export type UserStatus = 'active' | 'pending_approval' | 'suspended';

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

export interface WorkerBindings {
  DB: D1Database;
  MEDIA_BUCKET: R2Bucket;
  ENVIRONMENT: string;
  // Production vars (wrangler.toml [vars])
  PUBLIC_API_URL?: string;
  ALLOWED_ORIGINS?: string;
  R2_ACCOUNT_ID?: string;
  R2_BUCKET_NAME?: string;
  MAIL_FROM?: string;
  // Production secrets (set via `wrangler secret put`)
  JWT_SECRET?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  RESEND_API_KEY?: string;
}

export interface AppEnv {
  Bindings: WorkerBindings;
  Variables: {
    requestId: string;
    user: AuthUser;
  };
}
