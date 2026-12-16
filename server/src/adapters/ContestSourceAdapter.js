// Contract every contest source implements. The core app depends on this, never on clist response shapes.
class ContestSourceAdapter {
  constructor(name) {
    this.name = name;
  }

  /**
   * @param {{ endAfter?: Date }} options
   * @returns {Promise<{ records: Array, rejected: number, complete: boolean, window: {endAfter: Date, startBefore: Date|null} }>}
   *   records: minimal source records { sourceId, resourceHost, title, url, start, end, duration }
   *   complete: true only if EVERY page was fetched. Incomplete results must never be used to infer removals.
   * Throws SourceError when the source cannot be read at all.
   */
  // eslint-disable-next-line no-unused-vars
  async fetchContests(options) {
    throw new Error(`${this.constructor.name}.fetchContests() is not implemented`);
  }
}

class SourceError extends Error {
  constructor(message, { status, retryable = false, retryAfterMs, cause } = {}) {
    super(message);
    this.name = 'SourceError';
    this.status = status;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
    if (cause) this.cause = cause;
  }
}

module.exports = { ContestSourceAdapter, SourceError };
