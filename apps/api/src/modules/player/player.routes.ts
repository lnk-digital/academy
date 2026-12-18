import { and, eq, isNotNull } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { ZodError } from 'zod';
import { requireAuth } from '../../core/auth-middleware';
import { AppError, formatErrorResponse, parseJsonBody } from '../../core/errors';
import { resolveR2Config } from '../../core/r2-signer';
import type { AppEnv } from '../../core/types';
import { getDb, launchTokens } from '../../db';
import sampleLectureMp4 from '../../../dev-assets/sample-lecture.mp4';
import { exchangePlayerTokenSchema, launchPlayerSchema } from './player.schemas';
import { createLaunchToken, exchangeLaunchToken } from './player.service';

export const playerRoutes = new Hono<AppEnv>();

function resolveApiBaseUrl(c: Context<AppEnv>): string {
  const configured = c.env.PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return new URL(c.req.url).origin;
}

playerRoutes.post('/launch', requireAuth, async (c) => {
  const body = await parseJsonBody(c, launchPlayerSchema);
  const apiBaseUrl = resolveApiBaseUrl(c);
  const result = await createLaunchToken(c.env, c.get('user'), body.lectureId, apiBaseUrl);
  return c.json(result);
});

async function handleHandshake(c: Context<AppEnv>) {
  try {
    const body = await parseJsonBody(c, exchangePlayerTokenSchema);
    const apiBaseUrl = resolveApiBaseUrl(c);
    const result = await exchangeLaunchToken(
      c.env,
      {
        token: body.token,
        deviceId: body.deviceId,
      },
      apiBaseUrl
    );
    return c.json(result);
  } catch (err) {
    if (err instanceof AppError) {
      return c.json(
        {
          code: err.code,
          message: err.message,
          ...formatErrorResponse(err.code, err.message, err.details),
        },
        err.status
      );
    }

    if (err instanceof ZodError) {
      const details = err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return c.json(
        {
          code: 'VALIDATION_ERROR',
          message: 'البيانات المدخلة غير صالحة',
          ...formatErrorResponse('VALIDATION_ERROR', 'البيانات المدخلة غير صالحة', details),
        },
        400
      );
    }

    throw err;
  }
}

playerRoutes.post('/handshake', handleHandshake);
playerRoutes.post('/exchange', handleHandshake);

function parseByteRange(
  rangeHeader: string,
  totalLength: number
): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return null;

  let start: number;
  let end: number;

  if (!startStr) {
    const suffixLength = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, totalLength - suffixLength);
    end = totalLength - 1;
  } else {
    start = Number.parseInt(startStr, 10);
    end = endStr ? Math.min(totalLength - 1, Number.parseInt(endStr, 10)) : totalLength - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalLength || start > end) {
    return null;
  }

  return { start, end };
}

playerRoutes.get('/dev-stream/:token', async (c) => {
  // Local dev fallback only; production R2 streaming never uses this route.
  if (resolveR2Config(c.env)) {
    throw new AppError(404, 'NOT_FOUND', 'المسار غير موجود');
  }

  const token = c.req.param('token');
  const db = getDb(c.env.DB);
  const [tokenRow] = await db
    .select({ token: launchTokens.token })
    .from(launchTokens)
    .where(and(eq(launchTokens.token, token), isNotNull(launchTokens.usedAt)))
    .limit(1);

  if (!tokenRow) {
    throw new AppError(404, 'VIDEO_NOT_FOUND', 'رابط البث غير صالح');
  }

  const bytes = new Uint8Array(sampleLectureMp4);
  const totalLength = bytes.byteLength;
  const rangeHeader = c.req.header('Range');

  if (rangeHeader) {
    const range = parseByteRange(rangeHeader, totalLength);
    if (!range) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${totalLength}`,
        },
      });
    }

    const chunk = bytes.slice(range.start, range.end + 1);
    return new Response(chunk, {
      status: 206,
      headers: {
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${range.start}-${range.end}/${totalLength}`,
        'Content-Length': String(chunk.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(totalLength),
      'Cache-Control': 'no-store',
    },
  });
});
