import type { SupportedLanguage } from '@config/platform.config';

const TOKEN_STORAGE_KEY = 'academy_auth_token';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8787';

export const IS_STATIC_MODE =
  import.meta.env.VITE_STATIC_DEMO === 'true' ||
  (import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL);

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getFriendlyFallbackMessage(status: number, lang: SupportedLanguage): string {
  if (status === 401) {
    return lang === 'ar'
      ? 'انتهت جلسة الدخول، يرجى تسجيل الدخول مرة أخرى.'
      : 'Your session has expired. Please sign in again.';
  }
  if (status === 403) {
    return lang === 'ar'
      ? 'عذراً، ليس لديك صلاحية لإجراء هذه العملية.'
      : 'Sorry, you do not have permission for this action.';
  }
  if (status === 404) {
    return lang === 'ar'
      ? 'العنصر المطلوب غير موجود.'
      : 'The requested item was not found.';
  }
  return lang === 'ar'
    ? 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.'
    : 'Something went wrong. Please try again.';
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  lang?: SupportedLanguage;
  skipAuth?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { body, headers: customHeaders, lang = 'ar', skipAuth = false, ...rest } = options;

  const headers = new Headers(customHeaders);
  const token = !skipAuth ? getAuthToken() : null;

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let serializedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (body instanceof FormData || typeof body === 'string') {
      serializedBody = body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = JSON.stringify(body);
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (IS_STATIC_MODE) {
    const { mockApiFetch } = await import('./mock-api');
    return mockApiFetch<T>(normalizedPath, {
      method: rest.method,
      body,
    });
  }

  const url = `${API_BASE_URL}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body: serializedBody,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      lang === 'ar'
        ? 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت.'
        : 'Unable to reach the server. Please check your connection.'
    );
  }

  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errorObj =
      data && typeof data === 'object' && 'error' in data
        ? (data as { error?: { code?: string; message?: string; details?: unknown } }).error
        : undefined;

    const code = errorObj?.code || 'REQUEST_FAILED';
    const message = errorObj?.message || getFriendlyFallbackMessage(response.status, lang);
    throw new ApiError(response.status, code, message, errorObj?.details);
  }

  return data as T;
}
