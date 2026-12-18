export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  id: string;
  provider: 'resend' | 'console';
}

export interface MailService {
  send(input: SendEmailInput): Promise<SendEmailResult>;
}

export interface ResendMailOptions {
  apiKey?: string;
  from: string;
}

/**
 * Resend HTTP API mail implementation with graceful console fallback in local dev.
 */
export class ResendMailService implements MailService {
  private readonly apiKey?: string;
  private readonly from: string;

  constructor(options: ResendMailOptions) {
    this.apiKey = options.apiKey?.trim() || undefined;
    this.from = options.from;
  }

  async send(input: SendEmailInput): Promise<SendEmailResult> {
    if (!this.apiKey) {
      console.info('[MailService:console]', {
        from: this.from,
        to: input.to,
        subject: input.subject,
        textPreview: input.text ?? input.html.slice(0, 120),
      });
      return {
        id: `local_${crypto.randomUUID()}`,
        provider: 'console',
      };
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: Array.isArray(input.to) ? input.to : [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        reply_to: input.replyTo,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Error(`Resend API error (${response.status}): ${errorText}`);
    }

    const data = (await response.json()) as { id?: string };
    return {
      id: data.id ?? 'resend_sent',
      provider: 'resend',
    };
  }
}

export function createMailService(options: ResendMailOptions): MailService {
  return new ResendMailService(options);
}
