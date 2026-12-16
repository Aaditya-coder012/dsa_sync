const { z } = require('zod');
const { PLATFORM_IDS } = require('../constants/platforms');

const updatePreferencesSchema = z
  .object({
    platforms: z.array(z.enum(PLATFORM_IDS)).max(PLATFORM_IDS.length).transform((a) => [...new Set(a)]).optional(),
    autoSync: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.platforms !== undefined || v.autoSync !== undefined, { message: 'Provide platforms and/or autoSync' });

module.exports = { updatePreferencesSchema };
