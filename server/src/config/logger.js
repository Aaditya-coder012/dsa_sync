// Minimal structured JSON logger. Reads LOG_LEVEL directly so it never depends on env.js.
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const SENSITIVE = /(token|authorization|api_?key|secret|password|cookie|code)$/i;

function threshold() {
  const configured = process.env.LOG_LEVEL;
  if (configured && LEVELS[configured]) return LEVELS[configured];
  return process.env.NODE_ENV === 'test' ? LEVELS.silent : LEVELS.info;
}

function redact(value, depth = 0) {
  if (value == null || depth > 4) return value;
  if (value instanceof Error) {
    return { name: value.name, message: value.message, code: value.code, stack: process.env.NODE_ENV === 'production' ? undefined : value.stack };
  }
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE.test(k) ? '[REDACTED]' : redact(v, depth + 1);
    return out;
  }
  return value;
}

function make(bindings = {}) {
  const write = (level, msg, meta) => {
    if (LEVELS[level] < threshold()) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...bindings, ...(redact(meta) || {}) });
    (level === 'error' || level === 'warn' ? process.stderr : process.stdout).write(line + '\n');
  };
  return {
    debug: (msg, meta) => write('debug', msg, meta),
    info: (msg, meta) => write('info', msg, meta),
    warn: (msg, meta) => write('warn', msg, meta),
    error: (msg, meta) => write('error', msg, meta),
    child: (extra) => make({ ...bindings, ...extra }),
  };
}

module.exports = make();
