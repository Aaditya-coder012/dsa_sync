const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Bounded retries with exponential backoff + jitter. err.retryAfterMs (e.g. from Retry-After) overrides the delay.
async function withRetry(fn, { retries = 3, baseDelayMs = 500, maxDelayMs = 8000, shouldRetry = () => true, onRetry, sleep = defaultSleep } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= retries || !shouldRetry(err)) throw err;
      const backoff = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      const delay = err.retryAfterMs != null ? Math.min(err.retryAfterMs, maxDelayMs * 4) : backoff * (0.5 + Math.random() * 0.5);
      if (onRetry) onRetry(err, attempt + 1, delay);
      await sleep(delay);
    }
  }
}
module.exports = { withRetry };
