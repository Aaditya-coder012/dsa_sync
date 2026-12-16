const { z } = require('zod');
const { PLATFORM_IDS } = require('../constants/platforms');

const MAX_DURATION_SECONDS = 90 * 86400;

const canonicalSchema = z
  .object({
    externalId: z.string().trim().min(1).max(100),
    platform: z.enum(PLATFORM_IDS),
    title: z.string().trim().min(1).max(300),
    url: z.string().max(2000).url().refine((u) => /^https?:\/\//i.test(u), 'url must be http(s)'),
    startTime: z.date().refine((d) => d.getUTCFullYear() >= 2000, 'startTime is implausible'),
    endTime: z.date(),
    duration: z.number().int().positive().max(MAX_DURATION_SECONDS),
    contentHash: z.string().length(64),
  })
  .refine((c) => c.endTime > c.startTime, { message: 'endTime must be after startTime', path: ['endTime'] });

// Rejects malformed canonical contests BEFORE persistence.
function validateContest(candidate) {
  const r = canonicalSchema.safeParse(candidate);
  if (r.success) return { valid: true, value: r.data, errors: [] };
  return { valid: false, value: null, errors: r.error.issues.map((i) => `${i.path.join('.') || 'contest'}: ${i.message}`) };
}

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const platformParam = z
  .string()
  .trim()
  .max(100)
  .refine(
    (v) => v === 'all' || v === 'followed' || v.split(',').every((p) => PLATFORM_IDS.includes(p)),
    'platform must be all, followed or a comma separated list of supported platforms'
  );

const listQuerySchema = z.object({
  platform: platformParam.optional(),
  status: z.enum(['active', 'upcoming', 'live', 'completed', 'cancelled', 'all']).default('active'),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['startTime', '-startTime']).default('startTime'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const idParamsSchema = z.object({ id: objectId });

module.exports = { validateContest, canonicalSchema, listQuerySchema, idParamsSchema, objectId };
