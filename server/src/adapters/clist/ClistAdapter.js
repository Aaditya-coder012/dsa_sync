const env = require('../../config/env');
const logger = require('../../config/logger');
const { ContestSourceAdapter, SourceError } = require('../ContestSourceAdapter');
const { withRetry } = require('../../utils/retry');
const { toClistTimestamp } = require('../../utils/dateUtils');

// IMPORTANT: endpoint, auth and filter names below follow what is publicly observable (clist v4 contest endpoint,
// username + api key, `objects` list, limit/offset, end__gt/start__lt/order_by). They MUST be re-verified against
// https://clist.by/api/v4/doc/ with your own key - see docs/contest-adapters.md and KNOWN_ISSUES KI-001.
class ClistAdapter extends ContestSourceAdapter {
  constructor(opts = {}) {
    super('clist');
    this.baseUrl = opts.baseUrl ?? env.CLIST_BASE_URL;
    this.username = opts.username ?? env.CLIST_USERNAME;
    this.apiKey = opts.apiKey ?? env.CLIST_API_KEY;
    this.authMode = opts.authMode ?? env.CLIST_AUTH_MODE;
    this.resourceIds = opts.resourceIds ?? env.CLIST_RESOURCE_ID_LIST;
    this.lookaheadDays = opts.lookaheadDays ?? env.CLIST_LOOKAHEAD_DAYS;
    this.pageSize = opts.pageSize ?? 100;
    this.maxPages = opts.maxPages ?? 10;
    this.timeoutMs = opts.timeoutMs ?? 15000;
    this.retries = opts.retries ?? 3;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
    this.sleep = opts.sleep; // injectable for tests
  }

  buildUrl({ endAfter, startBefore, offset }) {
    const url = new URL(this.baseUrl);
    const p = url.searchParams;
    p.set('limit', String(this.pageSize));
    p.set('offset', String(offset));
    p.set('order_by', 'start');
    p.set('end__gt', toClistTimestamp(endAfter));
    p.set('start__lt', toClistTimestamp(startBefore));
    if (this.resourceIds.length) p.set('resource_id__in', this.resourceIds.join(','));
    if (this.authMode === 'query') {
      p.set('username', this.username);
      p.set('api_key', this.apiKey);
    }
    return url;
  }

  async requestPage(url) {
    const headers = { Accept: 'application/json' };
    if (this.authMode === 'header') headers.Authorization = `ApiKey ${this.username}:${this.apiKey}`;

    return withRetry(
      async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        let res;
        try {
          res = await this.fetchImpl(url.toString(), { headers, signal: controller.signal });
        } catch (cause) {
          throw new SourceError(cause?.name === 'AbortError' ? 'clist request timed out' : 'clist network error', { retryable: true, cause });
        } finally {
          clearTimeout(timer);
        }
        if (!res.ok) {
          const retryAfter = Number(res.headers?.get?.('retry-after'));
          throw new SourceError(`clist responded with HTTP ${res.status}`, {
            status: res.status,
            retryable: res.status === 429 || res.status >= 500,
            retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : undefined,
          });
        }
        try {
          return await res.json();
        } catch (cause) {
          throw new SourceError('clist returned invalid JSON', { retryable: true, cause });
        }
      },
      {
        retries: this.retries,
        sleep: this.sleep,
        shouldRetry: (e) => e instanceof SourceError && e.retryable,
        onRetry: (e, n, delay) => logger.warn('clist request retry', { attempt: n, delayMs: Math.round(delay), reason: e.message }),
      }
    );
  }

  async fetchContests({ endAfter = new Date() } = {}) {
    if (!this.username || !this.apiKey) {
      throw new SourceError('clist credentials are not configured (CLIST_USERNAME / CLIST_API_KEY)', { retryable: false });
    }
    const startBefore = new Date(endAfter.getTime() + this.lookaheadDays * 86400000);
    const records = [];
    const seen = new Set();
    let rejected = 0;
    let complete = false;
    let pages = 0;

    for (let offset = 0, page = 0; page < this.maxPages; page++, offset += this.pageSize) {
      const body = await this.requestPage(this.buildUrl({ endAfter, startBefore, offset }));
      if (!body || !Array.isArray(body.objects)) {
        throw new SourceError('clist response has an unexpected shape (missing "objects" array)', { retryable: false });
      }
      pages++;
      for (const raw of body.objects) {
        const rec = ClistAdapter.extractRecord(raw);
        if (!rec) { rejected++; continue; }
        if (seen.has(rec.sourceId)) continue; // duplicate within one fetch
        seen.add(rec.sourceId);
        records.push(rec);
      }
      const rawTotal = body.meta?.total_count;
      const total = rawTotal === null || rawTotal === undefined || rawTotal === '' ? NaN : Number(rawTotal);
      const lastPage = body.objects.length < this.pageSize || (Number.isFinite(total) && offset + this.pageSize >= total);
      if (lastPage) { complete = true; break; }
    }

    if (!complete) logger.warn('clist fetch hit maxPages; results are incomplete', { pages });
    return { records, rejected, complete, pages, window: { endAfter, startBefore } };
  }

  // Pulls only the fields we need; everything else about the clist shape stays inside this class.
  static extractRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (raw.id === undefined || raw.id === null || raw.id === '') return null;
    const r = raw.resource;
    const fromResource = typeof r === 'string' ? (r.startsWith('/') ? null : r) : r?.host || r?.name;
    const resourceHost = fromResource || raw.host || null;
    return {
      sourceId: String(raw.id),
      resourceHost,
      title: raw.event ?? raw.title ?? null,
      url: raw.href ?? raw.url ?? null,
      start: raw.start ?? null,
      end: raw.end ?? null,
      duration: raw.duration ?? null,
    };
  }
}

module.exports = ClistAdapter;
