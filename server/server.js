import { createApp } from './app.js';
import { config } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

async function start() {
  try {
    await connectDB();
    console.log(`[server] MongoDB connected: ${config.mongoUri}`);

    const app = createApp();
    const server = app.listen(config.port, () => {
      console.log(`[server] Thanima API listening on http://localhost:${config.port}`);
      console.log(`[server] Health check: http://localhost:${config.port}/api/health`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[server] ${signal} received, shutting down...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
      // Force exit if connections linger.
      setTimeout(() => process.exit(1), 8000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[server] Failed to start:', err.message);
    process.exit(1);
  }
}

start();
