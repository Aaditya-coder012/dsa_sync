const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const env = require('./config/env');
const logger = require('./config/logger');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const { createApp } = require('./app');
const { startJobs } = require('./jobs');

async function main() {
  await connectDatabase();
  const sessionStore = MongoStore.create({ client: mongoose.connection.getClient(), collectionName: 'sessions', ttl: 7 * 24 * 3600 });
  const app = createApp({ sessionStore });
  const server = app.listen(env.PORT, () => logger.info('DSA Sync API listening', { port: env.PORT, env: env.NODE_ENV }));
  const stopJobs = startJobs();

  if (!env.CLIST_USERNAME || !env.CLIST_API_KEY) logger.warn('CLIST_USERNAME/CLIST_API_KEY not set: contest refresh will report a source error');

  let closing = false;
  const shutdown = async (signal) => {
    if (closing) return;
    closing = true;
    logger.info('Shutting down', { signal });
    const force = setTimeout(() => process.exit(1), 10000);
    force.unref();
    stopJobs();
    server.close(async () => {
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => logger.error('Unhandled rejection', { err }));
}

main().catch((err) => {
  logger.error('Fatal startup error', { err });
  process.exit(1);
});
