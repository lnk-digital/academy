import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError, type ZodTypeAny, type z } from 'zod';

export class AppError extends Error {
  public readonly status: ContentfulStatusCode;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function formatErrorResponse(
  code: string,
  message: string,
  details?: unknown
): ApiErrorBody {
  return {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
}

export function handleAppError(err: unknown, c: Context): Response {
  if (err instanceof AppError) {
    return c.json(formatErrorResponse(err.code, err.message, err.details), err.status);
  }

  if (err instanceof ZodError) {
    return c.json(
      formatErrorResponse(
        'VALIDATION_ERROR',
        'البيانات المدخلة غير صالحة',
        err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }))
      ),
      400
    );
  }

  console.error('[Unhandled API Error]', err);
  return c.json(
    formatErrorResponse('INTERNAL_ERROR', 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً'),
    500
  );
}

const MAX_JSON_BODY_BYTES = 1024 * 1024; // 1 MB

/**
 * Parses and validates a JSON request body against a Zod schema.
 */
export async function parseJsonBody<TSchema extends ZodTypeAny>(
  c: Context,
  schema: TSchema
): Promise<z.infer<TSchema>> {
  let rawText: string;
  try {
    rawText = await c.req.text();
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'صيغة الطلب غير صالحة');
  }

  if (new TextEncoder().encode(rawText).byteLength > MAX_JSON_BODY_BYTES) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'حجم الطلب يتجاوز الحد المسموح');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'صيغة الطلب غير صالحة');
  }

  return schema.parse(raw);
}
