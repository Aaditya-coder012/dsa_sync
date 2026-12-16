const router = require('express').Router();
const ctrl = require('../controllers/platformController');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/authMiddleware');
const { updatePreferencesSchema } = require('../validators/userValidator');

router.get('/platforms', ctrl.list);
router.put('/users/platforms', requireAuth, validate({ body: updatePreferencesSchema }), ctrl.updatePreferences);

module.exports = router;
