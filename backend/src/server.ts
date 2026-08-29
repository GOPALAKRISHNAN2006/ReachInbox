import { app } from './app';
import { CONFIG } from './config/config';
import { prisma } from './services/db.service';
import { redisClient } from './services/redis.service';
import { initWorker } from './workers/email.worker';

const PORT = CONFIG.PORT || 5001;

async function startServer() {
  try {
    // 1. Connect to DB
    await prisma.$connect();
    console.log('✅ Connected to PostgreSQL Database');

    // 2. Connect to Redis (ioredis connects automatically, but we can ping to verify)
    await redisClient.ping();
    console.log('✅ Connected to Redis');

    // 3. Start BullMQ Worker
    const emailWorker = initWorker();
    console.log('✅ Started Email Worker');

    // 4. Start Server
    const server = app.listen(PORT as number, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });

    // Graceful Shutdown
    const gracefulShutdown = async () => {
      console.log('\n🛑 Shutting down gracefully...');
      
      server.close(() => {
        console.log('Server closed.');
      });

      console.log('Closing BullMQ worker...');
      await emailWorker.close();
      
      console.log('Disconnecting Redis...');
      await redisClient.quit();

      console.log('Disconnecting Prisma...');
      await prisma.$disconnect();

      console.log('Shutdown complete.');
      process.exit(0);
    };

    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
