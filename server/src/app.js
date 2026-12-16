const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const session = require('express-session');
const env = require('./config/env');
const requestLogger = require('./middleware/requestLogger');
const sanitize = require('./middleware/sanitize');
const csrfGuard = require('./middleware/csrf');
const { attachUser } = require('./middleware/authMiddleware');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const { isDatabaseConnected } = require('./config/database');
const { SESSION_COOKIE } = require('./controllers/authController');
const routes = require('./routes');

// sessionStore: injected by server.js (MongoStore). Tests use the default in-memory store.
function createApp({ sessionStore } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(requestLogger);
  app.use(helmet());
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || origin === env.CLIENT_ORIGIN), credentials: true, methods: ['GET', 'POST', 'PUT', 'DELETE'] }));
  app.use(express.json({ limit: '10kb' }));
  app.use(sanitize);

  app.get('/health', (req, res) => {
    const db = isDatabaseConnected();
    res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'degraded', db: db ? 'connected' : 'disconnected', uptime: Math.round(process.uptime()) });
  });

  app.use('/api', apiLimiter);
  app.use(
    session({
      name: SESSION_COOKIE,
      secret: env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false, // no cookie until we store something (OAuth state or login)
      rolling: true,
      store: sessionStore,
      proxy: env.isProd,
      cookie: { httpOnly: true, sameSite: 'lax', secure: env.isProd, maxAge: 7 * 24 * 3600 * 1000 },
    })
  );
  app.use('/api', attachUser, csrfGuard, routes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
