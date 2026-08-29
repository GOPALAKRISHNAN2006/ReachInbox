import Redis from 'ioredis';
import { CONFIG } from '../config/config';
import { logger } from '../utils/logger';

export const redisConfig = {
  host: CONFIG.REDIS_HOST,
  port: CONFIG.REDIS_PORT,
  password: CONFIG.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null // Required by BullMQ
};

export const getRedisConnection = () => {
  if (CONFIG.REDIS_URL) {
    return new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null, family: 0 });
  }
  return new Redis({ ...redisConfig, family: 0 });
};

// Singleton client for standard rate-limiting / general cache operations
export const redisClient = CONFIG.REDIS_URL 
  ? new Redis(CONFIG.REDIS_URL, { family: 0 })
  : new Redis({
      host: CONFIG.REDIS_HOST,
      port: CONFIG.REDIS_PORT,
      password: CONFIG.REDIS_PASSWORD || undefined,
      family: 0
    });

redisClient.on('connect', () => {
  logger.info('🔌 Connected to Redis successfully');
});

redisClient.on('error', (err) => {
  logger.error({ err: err }, '❌ Redis Connection Error:');
});
