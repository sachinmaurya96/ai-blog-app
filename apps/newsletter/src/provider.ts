/**
 * Email provider adapter. ResendProvider calls the documented REST API
 * (resend.com/docs, checked 2026-12-12); MockProvider records calls in memory
 * and never touches the network.
 */

export type ProviderErrorKind = 'definitive' | 'unknown' | 'rate_limited' | 'quota';

export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;
  readonly status?: number;
  constructor(kind: ProviderErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'ProviderError';
    this.kind = kind;
    this.status = status;
  }
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  /** Resend Idempotency-Key (unique per request, 24 h, ≤256 chars). */
  idempotencyKey: string;
  tag: string;
}

export interface BroadcastDraft {
  name: string;
  subject: string;
  html: string;
  text: string;
}

export interface ContactState {
  exists: boolean;
  unsubscribed: boolean;
}

export interface EmailProvider {
  readonly name: 'mock' | 'resend';
  findContact(email: string): Promise<ContactState>;
  /** Creates or re-subscribes a contact after verified double opt-in. */
  subscribeContact(email: string, properties: Record<string, string>): Promise<void>;
  unsubscribeContact(email: string): Promise<void>;
  sendEmail(msg: OutgoingEmail): Promise<{ id: string }>;
  createBroadcast(draft: BroadcastDraft): Promise<{ id: string }>;
  sendBroadcast(id: string): Promise<void>;
  getBroadcastStatus(id: string): Promise<string>;
}

interface ResendOptions {
  apiKey: string;
  segmentId: string;
  topicId?: string;
  from: string;
  replyTo?: string;
  consentProperties: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class ResendProvider implements EmailProvider {
  readonly name = 'resend' as const;
  private readonly opts: ResendOptions;
  constructor(opts: ResendOptions) {
    this.opts = opts;
  }

  private async call<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    const f = this.opts.fetchImpl ?? fetch;
    let res: Response;
    try {
      res = await f(`https://api.resend.com${path}`, {
        method,
        headers: {
          authorization: `Bearer ${this.opts.apiKey}`,
          'content-type': 'application/json',
          'user-agent': 'promptlab-newsletter/0.1',
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.opts.timeoutMs ?? 10_000),
      });
    } catch {
      // Network failure or timeout: the request may or may not have happened.
      throw new ProviderError('unknown', `Resend ${method} ${path.split('/')[1]} did not complete`);
    }
    if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
    let name = '';
    try {
      name = ((await res.json()) as { name?: string }).name ?? '';
    } catch {
      // ignore body parse errors
    }
    const where = `Resend ${method} /${path.split('/')[1]} → ${res.status} ${name}`;
    if (res.status === 429) {
      throw new ProviderError(/quota/.test(name) ? 'quota' : 'rate_limited', where, 429);
    }
    if (res.status === 409 || res.status >= 500) throw new ProviderError('unknown', where, res.status);
    throw new ProviderError('definitive', where, res.status);
  }

  async findContact(email: string): Promise<ContactState> {
    try {
      const c = await this.call<{ unsubscribed?: boolean }>('GET', `/contacts/${encodeURIComponent(email)}`);
      return { exists: true, unsubscribed: Boolean(c.unsubscribed) };
    } catch (e) {
      if (e instanceof ProviderError && e.status === 404) return { exists: false, unsubscribed: false };
      throw e;
    }
  }

  async subscribeContact(email: string, properties: Record<string, string>): Promise<void> {
    const props = this.opts.consentProperties ? { properties } : {};
    const existing = await this.findContact(email);
    const id = encodeURIComponent(email);
    if (!existing.exists) {
      await this.call('POST', '/contacts', {
        email,
        unsubscribed: false,
        segments: [{ id: this.opts.segmentId }],
        ...(this.opts.topicId ? { topics: [{ id: this.opts.topicId, subscription: 'opt_in' }] } : {}),
        ...props,
      });
      return;
    }
    await this.call('PATCH', `/contacts/${id}`, { unsubscribed: false, ...props });
    try {
      await this.call('POST', `/contacts/${id}/segments/${encodeURIComponent(this.opts.segmentId)}`);
    } catch (e) {
      // Already in the segment is fine.
      if (!(e instanceof ProviderError && e.status === 409)) throw e;
    }
    if (this.opts.topicId) {
      await this.call('PATCH', `/contacts/${id}/topics`, [{ id: this.opts.topicId, subscription: 'opt_in' }]);
    }
  }

  async unsubscribeContact(email: string): Promise<void> {
    try {
      await this.call('PATCH', `/contacts/${encodeURIComponent(email)}`, { unsubscribed: true });
    } catch (e) {
      if (e instanceof ProviderError && e.status === 404) return; // nothing to unsubscribe
      throw e;
    }
  }

  async sendEmail(msg: OutgoingEmail): Promise<{ id: string }> {
    return this.call<{ id: string }>(
      'POST',
      '/emails',
      {
        from: this.opts.from,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        ...(this.opts.replyTo ? { reply_to: this.opts.replyTo } : {}),
        ...(msg.headers ? { headers: msg.headers } : {}),
        tags: [{ name: 'category', value: msg.tag }],
      },
      { 'Idempotency-Key': msg.idempotencyKey },
    );
  }

  async createBroadcast(draft: BroadcastDraft): Promise<{ id: string }> {
    return this.call<{ id: string }>('POST', '/broadcasts', {
      segment_id: this.opts.segmentId,
      ...(this.opts.topicId ? { topic_id: this.opts.topicId } : {}),
      from: this.opts.from,
      ...(this.opts.replyTo ? { reply_to: this.opts.replyTo } : {}),
      subject: draft.subject,
      html: draft.html,
      text: draft.text,
      name: draft.name,
    });
  }

  async sendBroadcast(id: string): Promise<void> {
    await this.call('POST', `/broadcasts/${encodeURIComponent(id)}/send`, {});
  }

  async getBroadcastStatus(id: string): Promise<string> {
    return (await this.call<{ status: string }>('GET', `/broadcasts/${encodeURIComponent(id)}`)).status;
  }
}

export interface MockCall {
  op: string;
  to?: string;
  subject?: string;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  html?: string;
  text?: string;
}

/** In-memory provider for local development and tests. Never sends email. */
export class MockProvider implements EmailProvider {
  readonly name = 'mock' as const;
  readonly calls: MockCall[] = [];
  readonly contacts = new Map<string, { unsubscribed: boolean; properties: Record<string, string> }>();
  readonly broadcasts = new Map<string, { status: string; draft: BroadcastDraft }>();
  readonly sentKeys = new Set<string>();
  /** Test hooks: make the next call of an operation fail. */
  failNext: Partial<Record<string, ProviderError>> = {};

  private maybeFail(op: string) {
    const err = this.failNext[op];
    if (err) {
      delete this.failNext[op];
      throw err;
    }
  }

  async findContact(email: string) {
    this.calls.push({ op: 'findContact' });
    this.maybeFail('findContact');
    const c = this.contacts.get(email);
    return { exists: Boolean(c), unsubscribed: c?.unsubscribed ?? false };
  }

  async subscribeContact(email: string, properties: Record<string, string>) {
    this.calls.push({ op: 'subscribeContact' });
    this.maybeFail('subscribeContact');
    this.contacts.set(email, { unsubscribed: false, properties });
  }

  async unsubscribeContact(email: string) {
    this.calls.push({ op: 'unsubscribeContact' });
    this.maybeFail('unsubscribeContact');
    const c = this.contacts.get(email);
    if (c) c.unsubscribed = true;
  }

  async sendEmail(msg: OutgoingEmail) {
    this.maybeFail('sendEmail');
    // Mirrors provider idempotency: the same key never sends twice.
    if (!this.sentKeys.has(msg.idempotencyKey)) {
      this.sentKeys.add(msg.idempotencyKey);
      this.calls.push({ op: 'sendEmail', to: msg.to, subject: msg.subject, idempotencyKey: msg.idempotencyKey, headers: msg.headers, html: msg.html, text: msg.text });
    }
    return { id: `mock-email-${this.sentKeys.size}` };
  }

  async createBroadcast(draft: BroadcastDraft) {
    this.maybeFail('createBroadcast');
    const id = `mock-broadcast-${this.broadcasts.size + 1}`;
    this.broadcasts.set(id, { status: 'draft', draft });
    this.calls.push({ op: 'createBroadcast', subject: draft.subject });
    return { id };
  }

  async sendBroadcast(id: string) {
    this.maybeFail('sendBroadcast');
    const b = this.broadcasts.get(id);
    if (!b) throw new ProviderError('definitive', 'unknown broadcast', 404);
    b.status = 'sent';
    this.calls.push({ op: 'sendBroadcast' });
  }

  async getBroadcastStatus(id: string) {
    this.maybeFail('getBroadcastStatus');
    return this.broadcasts.get(id)?.status ?? 'unknown';
  }
}
