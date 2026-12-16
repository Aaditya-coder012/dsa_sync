const { z } = require('zod');
const { objectId } = require('./contestValidator');

const contestIdParamsSchema = z.object({ contestId: objectId });
module.exports = { contestIdParamsSchema };
