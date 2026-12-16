const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/contests', require('./contestRoutes'));
router.use('/', require('./platformRoutes')); // /api/platforms and /api/users/platforms
router.use('/calendar', require('./calendarRoutes'));

module.exports = router;
