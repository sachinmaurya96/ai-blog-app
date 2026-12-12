/**
 * Minimal private operational state for the newsletter (docs/06-newsletter.md):
 * pending confirmations (encrypted, expiring), rate counters, daily budgets,
 * replay nonces, a consent log keyed by HMAC, welcome idempotency, the
 * new-post baseline and the campaign ledger. It is NOT a content database and
 * stores no plaintext email addresses.
 *
 * Runs inside a single Durable Object, so each method is atomic. The `Sql`
 * interface matches DurableObjectStorage.sql.exec so the same code is tested
 * against node:sqlite.
 */

export type SqlValue = string | number | null;

export interface SqlCursor<T> {
  toArray(): T[];
}

export interface Sql {
  exec<T = Record<string, SqlValue>>(query: string, ...bindings: SqlValue[]): SqlCursor<T>;
}

export type Transact = <T>(fn: () => T) => T;

export type PendingClaim =
  | { status: 'ok'; encEmail: string; emailHmac: string; source: string; policyVersion: string }
  | { status: 'invalid' };

export type CampaignStatus =
  | 'pending_approval'
  | 'queued'
  | 'creating'
  | 'created'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'paused'
  | 'needs_reconcile'
  | 'cancelled';

export interface Campaign {
  lock_key: string;
  kind: 'post' | 'digest';
  status: CampaignStatus;
  broadcast_id: string | null;
  subject: string;
  payload: string;
  note: string | null;
  created_at: number;
  updated_at: number;
}

const PENDING_TTL_MS = 24 * 60 * 60 * 1000;
/** A claim that never completed (crash mid-request) can be retried after this. */
const CLAIM_LEASE_MS = 2 * 60 * 1000;

export class NewsletterStore {
  private readonly sql: Sql;
  private readonly transact: Transact;
  constructor(sql: Sql, transact: Transact) {
    this.sql = sql;
    this.transact = transact;
    this.migrate();
  }

  private migrate(): void {
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pending (
      token_hash TEXT PRIMARY KEY,
      enc_email TEXT,
      email_hmac TEXT NOT NULL,
      source TEXT NOT NULL,
      policy_version TEXT NOT NULL,
      state TEXT NOT NULL,
      claimed_at INTEGER,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS rate (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS budget (key TEXT PRIMARY KEY, used INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS nonces (scope TEXT NOT NULL, nonce TEXT NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY (scope, nonce))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS consent (email_hmac TEXT PRIMARY KEY, confirmed_at INTEGER NOT NULL, source TEXT NOT NULL, policy_version TEXT NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS welcome (email_hmac TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS baseline (item_id TEXT PRIMARY KEY, first_seen_at INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS campaigns (
      lock_key TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      status TEXT NOT NULL,
      broadcast_id TEXT,
      subject TEXT NOT NULL,
      payload TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, at INTEGER NOT NULL)`);
  }

  /** Fixed-window counter. Returns false once `limit` is exceeded in the window. */
  hit(bucket: string, limit: number, windowMs: number, now: number): boolean {
    return this.transact(() => {
      const row = this.sql.exec<{ count: number; expires_at: number }>('SELECT count, expires_at FROM rate WHERE bucket = ?', bucket).toArray()[0];
      if (!row || row.expires_at <= now) {
        this.sql.exec('INSERT OR REPLACE INTO rate (bucket, count, expires_at) VALUES (?, 1, ?)', bucket, now + windowMs);
        return limit >= 1;
      }
      if (row.count >= limit) return false;
      this.sql.exec('UPDATE rate SET count = count + 1 WHERE bucket = ?', bucket);
      return true;
    });
  }

  /** Atomically reserves one unit of a daily budget; false when exhausted. */
  reserveBudget(name: string, cap: number, now: number): boolean {
    const key = `${name}:${new Date(now).toISOString().slice(0, 10)}`;
    return this.transact(() => {
      const used = this.sql.exec<{ used: number }>('SELECT used FROM budget WHERE key = ?', key).toArray()[0]?.used ?? 0;
      if (used >= cap) return false;
      this.sql.exec('INSERT OR REPLACE INTO budget (key, used) VALUES (?, ?)', key, used + 1);
      return true;
    });
  }

  createPending(p: { tokenHash: string; encEmail: string; emailHmac: string; source: string; policyVersion: string; now: number }): void {
    this.sql.exec(
      `INSERT INTO pending (token_hash, enc_email, email_hmac, source, policy_version, state, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
      p.tokenHash,
      p.encEmail,
      p.emailHmac,
      p.source,
      p.policyVersion,
      p.now,
      p.now + PENDING_TTL_MS,
    );
  }

  deletePending(tokenHash: string): void {
    this.sql.exec('DELETE FROM pending WHERE token_hash = ?', tokenHash);
  }

  /**
   * One-time atomic claim. Expired, completed, unknown and concurrently
   * claimed tokens all return the same "invalid" result.
   */
  claimPending(tokenHash: string, now: number): PendingClaim {
    return this.transact(() => {
      const row = this.sql
        .exec<{ enc_email: string | null; email_hmac: string; source: string; policy_version: string; state: string; claimed_at: number | null; expires_at: number }>(
          'SELECT enc_email, email_hmac, source, policy_version, state, claimed_at, expires_at FROM pending WHERE token_hash = ?',
          tokenHash,
        )
        .toArray()[0];
      if (!row || !row.enc_email || row.expires_at <= now) return { status: 'invalid' } as const;
      const claimable =
        row.state === 'pending' || row.state === 'retry' || (row.state === 'claimed' && (row.claimed_at ?? 0) + CLAIM_LEASE_MS <= now);
      if (!claimable) return { status: 'invalid' } as const;
      this.sql.exec("UPDATE pending SET state = 'claimed', claimed_at = ? WHERE token_hash = ?", now, tokenHash);
      return { status: 'ok', encEmail: row.enc_email, emailHmac: row.email_hmac, source: row.source, policyVersion: row.policy_version } as const;
    });
  }

  /** Confirmation finished: the encrypted address is deleted immediately. */
  completePending(tokenHash: string, now: number): void {
    this.sql.exec("UPDATE pending SET state = 'done', enc_email = NULL, claimed_at = ? WHERE token_hash = ?", now, tokenHash);
  }

  /** Provider failed: allow the subscriber to press the button again. */
  releasePending(tokenHash: string): void {
    this.sql.exec("UPDATE pending SET state = 'retry' WHERE token_hash = ? AND state = 'claimed'", tokenHash);
  }

  recordConsent(emailHmac: string, source: string, policyVersion: string, now: number): void {
    this.sql.exec(
      'INSERT OR REPLACE INTO consent (email_hmac, confirmed_at, source, policy_version) VALUES (?, ?, ?, ?)',
      emailHmac,
      now,
      source,
      policyVersion,
    );
  }

  /** Reserves the single welcome email for an address. False if already sent/sending. */
  reserveWelcome(emailHmac: string, now: number): boolean {
    return this.transact(() => {
      const row = this.sql.exec<{ state: string }>('SELECT state FROM welcome WHERE email_hmac = ?', emailHmac).toArray()[0];
      if (row) return false;
      this.sql.exec("INSERT INTO welcome (email_hmac, state, updated_at) VALUES (?, 'sending', ?)", emailHmac, now);
      return true;
    });
  }

  finishWelcome(emailHmac: string, ok: boolean, now: number): void {
    if (ok) this.sql.exec("UPDATE welcome SET state = 'sent', updated_at = ? WHERE email_hmac = ?", now, emailHmac);
    else this.sql.exec('DELETE FROM welcome WHERE email_hmac = ?', emailHmac);
  }

  /** Returns true if the nonce was already used (replay); records it otherwise. */
  useNonce(scope: string, nonce: string, ttlMs: number, now: number): boolean {
    return this.transact(() => {
      const row = this.sql.exec('SELECT 1 AS x FROM nonces WHERE scope = ? AND nonce = ? AND expires_at > ?', scope, nonce, now).toArray()[0];
      if (row) return true;
      this.sql.exec('INSERT OR REPLACE INTO nonces (scope, nonce, expires_at) VALUES (?, ?, ?)', scope, nonce, now + ttlMs);
      return false;
    });
  }

  recordEvent(type: string, now: number): void {
    this.sql.exec('INSERT INTO events (type, at) VALUES (?, ?)', type.slice(0, 64), now);
  }

  hasBaseline(): boolean {
    return this.sql.exec("SELECT 1 AS x FROM meta WHERE key = 'baseline_seeded'").toArray().length > 0;
  }

  /**
   * Splits manifest items into already-known and new, and records new ids.
   * The first call only seeds the baseline: historical posts are never sent.
   */
  diffAndRecordBaseline(items: { id: string; aliases: string[] }[], now: number): { seeded: boolean; fresh: string[] } {
    return this.transact(() => {
      const seeded = this.hasBaseline();
      const known = new Set(this.sql.exec<{ item_id: string }>('SELECT item_id FROM baseline').toArray().map((r) => r.item_id));
      const fresh: string[] = [];
      for (const it of items) {
        const isKnown = known.has(it.id) || it.aliases.some((a) => known.has(a));
        if (!isKnown && seeded) fresh.push(it.id);
        for (const id of [it.id, ...it.aliases]) {
          if (!known.has(id)) {
            this.sql.exec('INSERT OR IGNORE INTO baseline (item_id, first_seen_at) VALUES (?, ?)', id, now);
            known.add(id);
          }
        }
      }
      if (!seeded) this.sql.exec("INSERT OR REPLACE INTO meta (key, value) VALUES ('baseline_seeded', ?)", String(now));
      return { seeded: !seeded, fresh };
    });
  }

  /** Creates a campaign under a unique lock key. Returns false if it already exists. */
  createCampaign(c: { lockKey: string; kind: 'post' | 'digest'; status: CampaignStatus; subject: string; payload: string; now: number }): boolean {
    return this.transact(() => {
      const exists = this.sql.exec('SELECT 1 AS x FROM campaigns WHERE lock_key = ?', c.lockKey).toArray().length > 0;
      if (exists) return false;
      this.sql.exec(
        'INSERT INTO campaigns (lock_key, kind, status, subject, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        c.lockKey,
        c.kind,
        c.status,
        c.subject,
        c.payload,
        c.now,
        c.now,
      );
      return true;
    });
  }

  getCampaign(lockKey: string): Campaign | undefined {
    return this.sql.exec<Campaign>('SELECT * FROM campaigns WHERE lock_key = ?', lockKey).toArray()[0];
  }

  listCampaigns(): Campaign[] {
    return this.sql.exec<Campaign>('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 100').toArray();
  }

  /** Compare-and-set status transition; returns false if the current status differs. */
  transition(lockKey: string, from: CampaignStatus[], to: CampaignStatus, now: number, patch: { broadcastId?: string; note?: string } = {}): boolean {
    return this.transact(() => {
      const row = this.getCampaign(lockKey);
      if (!row || !from.includes(row.status)) return false;
      this.sql.exec(
        'UPDATE campaigns SET status = ?, broadcast_id = COALESCE(?, broadcast_id), note = ?, updated_at = ? WHERE lock_key = ?',
        to,
        patch.broadcastId ?? null,
        patch.note ?? row.note,
        now,
        lockKey,
      );
      return true;
    });
  }

  /** Deletes expired operational data (pending sign-ups, counters, nonces, old events). */
  cleanup(now: number): { pending: number } {
    const expired = this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM pending WHERE expires_at <= ? OR state = ?', now, 'done').toArray()[0]?.n ?? 0;
    this.sql.exec("DELETE FROM pending WHERE expires_at <= ? OR state = 'done'", now);
    this.sql.exec('DELETE FROM rate WHERE expires_at <= ?', now);
    this.sql.exec('DELETE FROM nonces WHERE expires_at <= ?', now);
    this.sql.exec('DELETE FROM events WHERE at <= ?', now - 30 * 24 * 60 * 60 * 1000);
    const day = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    this.sql.exec("DELETE FROM budget WHERE substr(key, -10) < ?", day);
    return { pending: expired };
  }

  /** Test/diagnostic helper: count rows still holding an encrypted address. */
  pendingWithAddress(): number {
    return this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM pending WHERE enc_email IS NOT NULL').toArray()[0]?.n ?? 0;
  }
}
