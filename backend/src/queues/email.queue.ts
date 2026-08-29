import { Queue } from 'bullmq';
import { getRedisConnection } from '../services/redis.service';
import { logger } from '../utils/logger';

export const EMAIL_QUEUE_NAME = 'email-scheduler';

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: getRedisConnection(),
  defaultJobOptions: {
    removeOnComplete: {
      age: 3600 * 24 // Keep completed jobs for 24h
    },
    removeOnFail: {
      age: 3600 * 24 * 7 // Keep failed jobs for 7 days
    }
  }
});

logger.info(`📦 BullMQ Queue '${EMAIL_QUEUE_NAME}' initialized`);
