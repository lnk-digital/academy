const encoder = new TextEncoder();

export interface R2SignerConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

export interface PresignR2Options {
  method: 'GET' | 'PUT';
  key: string;
  expiresInSeconds?: number;
  now?: Date;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(data: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(data));
  return toHex(hash);
}

async function hmacSha256(key: ArrayBuffer | Uint8Array<ArrayBuffer>, data: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data));
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3Path(key: string): string {
  return key
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

/**
 * Validates that an R2 object key is safe (no path traversal, backslashes, or null bytes).
 */
export function assertSafeR2Key(key: string): string {
  const trimmed = key.trim();
  if (
    !trimmed ||
    trimmed.includes('\0') ||
    trimmed.includes('\\') ||
    trimmed.startsWith('/')
  ) {
    throw new Error('Invalid R2 object key');
  }
  const segments = trimmed.split('/');
  if (segments.some((seg) => !seg || seg === '.' || seg === '..')) {
    throw new Error('Invalid R2 object key path');
  }
  return trimmed;
}

function formatAmzDates(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  const dateStamp = iso.slice(0, 10).replace(/-/g, '');
  const timeStamp = iso.slice(11, 19).replace(/:/g, '');
  return {
    amzDate: `${dateStamp}T${timeStamp}Z`,
    dateStamp,
  };
}

/**
 * Generates an AWS Signature V4 presigned URL for Cloudflare R2 using Web Crypto API.
 */
export async function createPresignedR2Url(
  config: R2SignerConfig,
  options: PresignR2Options
): Promise<string> {
  const { method, key, expiresInSeconds = 3600, now = new Date() } = options;
  const safeKey = assertSafeR2Key(key);
  const clampedExpiry = Math.max(1, Math.min(604800, Math.floor(expiresInSeconds)));

  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const encodedKey = encodeS3Path(safeKey);
  const canonicalUri = `/${encodeRfc3986(config.bucketName)}/${encodedKey}`;

  const { amzDate, dateStamp } = formatAmzDates(now);
  const region = 'auto';
  const service = 's3';
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${config.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(clampedExpiry)],
    ['X-Amz-SignedHeaders', 'host'],
  ];

  const canonicalQueryString = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .sort()
    .join('&');

  const canonicalHeaders = `host:${host}\n`;
  const signedHeaders = 'host';
  const payloadHash = 'UNSIGNED-PAYLOAD';

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const canonicalRequestHash = await sha256Hex(canonicalRequest);
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    canonicalRequestHash,
  ].join('\n');

  const kDate = await hmacSha256(encoder.encode(`AWS4${config.secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

export function signR2GetUrl(
  config: R2SignerConfig,
  key: string,
  expiresInSeconds = 14400
): Promise<string> {
  return createPresignedR2Url(config, { method: 'GET', key, expiresInSeconds });
}

export function signR2PutUrl(
  config: R2SignerConfig,
  key: string,
  expiresInSeconds = 900
): Promise<string> {
  return createPresignedR2Url(config, { method: 'PUT', key, expiresInSeconds });
}

export interface R2EnvBindings {
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
}

/**
 * Resolves R2 signing configuration from Worker environment bindings.
 * Returns null when credentials are not configured (e.g. local dev without R2 keys).
 */
export function resolveR2Config(env: R2EnvBindings): R2SignerConfig | null {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = env.R2_BUCKET_NAME?.trim();

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName };
}

/**
 * Resolves a stored media key into a browser-usable URL.
 * Local demo assets (`/demo-images/...`) and absolute HTTP(S) URLs are returned as-is;
 * R2 object keys are presigned when R2 credentials are configured.
 */
export async function resolveMediaUrl(
  env: R2EnvBindings,
  key: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!key) return null;
  if (key.startsWith('/demo-images/') || key.startsWith('http://') || key.startsWith('https://')) {
    return key;
  }
  const r2Config = resolveR2Config(env);
  if (!r2Config) return null;
  return signR2GetUrl(r2Config, key, expiresInSeconds);
}
