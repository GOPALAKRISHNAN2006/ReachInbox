import pino from 'pino';
import { CONFIG } from '../config/config';

export const logger = pino({
  level: CONFIG.NODE_ENV === 'test' ? 'silent' : 'info',
  transport: CONFIG.NODE_ENV !== 'production' ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      ignore: 'pid,hostname',
      translateTime: 'SYS:standard'
    }
  } : undefined
});
