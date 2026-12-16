const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

if (process.env.NODE_ENV === 'test') {
  process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/dsa-sync-test';
  process.env.SESSION_SECRET ||= 'test-session-secret-test-session-secret';
  process.env.TOKEN_ENCRYPTION_KEY ||= 'ab'.repeat(32);
}

const bool = (def) =>
  z.preprocess((v) => (v === undefined || v === '' ? def : String(v).toLowerCase() === 'true'), z.boolean());
const optStr = z.string().optional().default('');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    CLIENT_URL: z.string().url().default('http://localhost:5173'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
    TOKEN_ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, 'TOKEN_ENCRYPTION_KEY must be 64 hex characters'),
    GOOGLE_CLIENT_ID: optStr,
    GOOGLE_CLIENT_SECRET: optStr,
    GOOGLE_AUTH_REDIRECT_URI: optStr,
    GOOGLE_CALENDAR_REDIRECT_URI: optStr,
    CLIST_USERNAME: optStr,
    CLIST_API_KEY: optStr,
    CLIST_BASE_URL: z.string().url().default('https://clist.by/api/v4/contest/'),
    CLIST_AUTH_MODE: z.enum(['header', 'query']).default('header'),
    CLIST_RESOURCE_IDS: optStr,
    CLIST_LOOKAHEAD_DAYS: z.coerce.number().int().min(1).max(365).default(60),
    ENABLE_JOBS: bool(true),
    REFRESH_CRON: z.string().default('*/30 * * * *'),
    CALENDAR_RECOVERY_CRON: z.string().default('*/10 * * * *'),
    STALE_AFTER_MINUTES: z.coerce.number().int().min(1).default(90),
    STALE_AFTER_MISSED_REFRESHES: z.coerce.number().int().min(1).default(3),
    STALE_AUTO_CANCEL: bool(false),
    AUTO_CANCEL_AFTER_MISSED_REFRESHES: z.coerce.number().int().min(2).default(12),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === 'production') {
      for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']) {
        if (!v[k]) ctx.addIssue({ code: 'custom', path: [k], message: `${k} is required in production` });
      }
    }
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Invalid environment configuration:\n${lines.join('\n')}\nSee server/.env.example`);
}

const e = parsed.data;
const clientUrl = e.CLIENT_URL.replace(/\/+$/, '');

const env = Object.freeze({
  ...e,
  CLIENT_URL: clientUrl,
  CLIENT_ORIGIN: new URL(clientUrl).origin,
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  GOOGLE_AUTH_REDIRECT_URI: e.GOOGLE_AUTH_REDIRECT_URI || `${clientUrl}/api/auth/google/callback`,
  GOOGLE_CALENDAR_REDIRECT_URI: e.GOOGLE_CALENDAR_REDIRECT_URI || `${clientUrl}/api/calendar/callback`,
  CLIST_RESOURCE_ID_LIST: e.CLIST_RESOURCE_IDS.split(',').map((s) => s.trim()).filter(Boolean),
});

module.exports = env;
