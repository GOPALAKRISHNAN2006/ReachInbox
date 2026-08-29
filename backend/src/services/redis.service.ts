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
    return new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null });
  }
  return new Redis(redisConfig);
};

// Singleton client for standard rate-limiting / general cache operations
export const redisClient = CONFIG.REDIS_URL 
  ? new Redis(CONFIG.REDIS_URL)
  : new Redis({
      host: CONFIG.REDIS_HOST,
      port: CONFIG.REDIS_PORT,
      password: CONFIG.REDIS_PASSWORD || undefined
    });

redisClient.on('connect', () => {
  logger.info('🔌 Connected to Redis successfully');
});

redisClient.on('error', (err) => {
  logger.error({ err: err }, '❌ Redis Connection Error:');
});
