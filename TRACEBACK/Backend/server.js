const { validateEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function startServer() {
  const config = validateEnv();

  config.warnings.forEach((warning) => {
    console.warn(warning);
  });

  try {
    await connectDB(config.mongoUri);
    console.log('[TRACEBACK] Connected to MongoDB Atlas successfully.');
  } catch (error) {
    console.error('[TRACEBACK] Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[TRACEBACK] Server running in ${config.nodeEnv} mode on port ${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[TRACEBACK] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
