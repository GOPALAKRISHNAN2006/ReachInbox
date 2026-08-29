import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RateLimiterService } from '../../src/services/rate-limiter.service';
import { redisClient } from '../../src/services/redis.service';

// Mock the redisClient
vi.mock('../../src/services/redis.service', () => {
  return {
    redisClient: {
      eval: vi.fn()
    }
  };
});

describe('RateLimiterService', () => {
  let rateLimiterService: RateLimiterService;

  beforeEach(() => {
    rateLimiterService = new RateLimiterService();
    vi.clearAllMocks();
  });

  it('should return true when Redis Lua script allows the token acquisition (returns 1)', async () => {
    vi.mocked(redisClient.eval).mockResolvedValue(1);

    const allowed = await rateLimiterService.acquireToken('sender-id-123', 200);
    expect(allowed).toBe(true);
    expect(redisClient.eval).toHaveBeenCalledOnce();
  });

  it('should return false when Redis Lua script denies the token acquisition (returns 0)', async () => {
    vi.mocked(redisClient.eval).mockResolvedValue(0);

    const allowed = await rateLimiterService.acquireToken('sender-id-123', 200);
    expect(allowed).toBe(false);
    expect(redisClient.eval).toHaveBeenCalledOnce();
  });

  it('should calculate delay until next hour window correctly', () => {
    const delay = rateLimiterService.getDelayUntilNextWindow();
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(3600000); // 1 hour max
  });
});
