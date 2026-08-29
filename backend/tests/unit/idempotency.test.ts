import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailRepository } from '../../src/repositories/email.repository';
import { prisma } from '../../src/services/db.service';
import { EmailStatus } from '@prisma/client';

// Mock the prisma client
vi.mock('../../src/services/db.service', () => {
  return {
    prisma: {
      email: {
        updateMany: vi.fn()
      }
    }
  };
});

describe('Email Idempotency Claim Strategy', () => {
  let emailRepository: EmailRepository;

  beforeEach(() => {
    emailRepository = new EmailRepository();
    vi.clearAllMocks();
  });

  it('should claim the email atomically when status is SCHEDULED', async () => {
    // Mock prisma updateMany to return count = 1 indicating success
    vi.mocked(prisma.email.updateMany).mockResolvedValue({ count: 1 });

    const claimed = await emailRepository.transitionToProcessing('email-id-123');
    expect(claimed).toBe(true);
    expect(prisma.email.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'email-id-123',
        status: EmailStatus.SCHEDULED
      },
      data: {
        status: EmailStatus.PROCESSING,
        attempts: { increment: 1 }
      }
    });
  });

  it('should fail to claim the email when it is already claimed or not SCHEDULED', async () => {
    // Mock prisma updateMany to return count = 0 (no row matches the where query)
    vi.mocked(prisma.email.updateMany).mockResolvedValue({ count: 0 });

    const claimed = await emailRepository.transitionToProcessing('email-id-123');
    expect(claimed).toBe(false);
    expect(prisma.email.updateMany).toHaveBeenCalledOnce();
  });
});
