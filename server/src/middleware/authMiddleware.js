const User = require('../models/User');
const { unauthorized } = require('../utils/errors');

// Attaches req.user when a valid session exists. Never fails the request by itself.
async function attachUser(req, res, next) {
  try {
    const id = req.session?.userId;
    if (!id) return next();
    const user = await User.findById(id);
    if (user) req.user = user;
    else delete req.session.userId; // stale session (user deleted)
    next();
  } catch (err) { next(err); }
}

const requireAuth = (req, res, next) => (req.user ? next() : next(unauthorized()));

module.exports = { attachUser, requireAuth };
