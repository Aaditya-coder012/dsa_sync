const router = require('express').Router();
const ctrl = require('../controllers/contestController');
const validate = require('../middleware/validate');
const { listQuerySchema, idParamsSchema } = require('../validators/contestValidator');

router.get('/', validate({ query: listQuerySchema }), ctrl.list);
router.get('/:id', validate({ params: idParamsSchema }), ctrl.get);

module.exports = router;
