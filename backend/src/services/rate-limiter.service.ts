import { redisClient } from './redis.service';
import { logger } from '../utils/logger';

// Lua script for atomic check-and-increment rate limiting
const RATE_LIMIT_LUA = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])

local current = redis.call('get', key)
if current and tonumber(current) >= limit then
  return 0 -- Limit reached (denied)
else
  local val = redis.call('incr', key)
  if val == 1 then
    redis.call('expire', key, ttl)
  end
  return 1 -- Allowed and incremented
end
`;

export class RateLimiterService {
  /**
   * Attempts to acquire a rate-limiting slot for a sender.
   * Returns true if allowed, false if limit reached.
   */
  async acquireToken(senderId: string, limit: number): Promise<boolean> {
    const key = this.getHourKey(senderId);
    const ttl = 7200; // 2 hours expiration

    try {
      const result = await redisClient.eval(
        RATE_LIMIT_LUA,
        1,
        key,
        limit.toString(),
        ttl.toString()
      );
      return result === 1;
    } catch (err) {
      logger.error({ err: err }, `Rate limiter evaluation failed for key ${key}:`);
      throw err; // Throw to let worker retry
    }
  }

  /**
   * Returns the time remaining (in ms) until the start of the next UTC hour window.
   */
  getDelayUntilNextWindow(): number {
    const now = new Date();
    const nextHour = new Date(now);
    nextHour.setUTCHours(now.getUTCHours() + 1, 0, 0, 0);
    return nextHour.getTime() - now.getTime();
  }

  private getHourKey(senderId: string): string {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const hh = String(now.getUTCHours()).padStart(2, '0');
    return `email-rate:${senderId}:${yyyy}-${mm}-${dd}-${hh}`;
  }
}

export const rateLimiterService = new RateLimiterService();
