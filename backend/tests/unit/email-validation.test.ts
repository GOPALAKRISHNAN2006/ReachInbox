import { describe, it, expect } from 'vitest';
import { CreateCampaignSchema } from '../../src/utils/validation';

describe('Email Validation & Campaign Schema', () => {
  it('should validate a correct campaign schema payload', () => {
    const validPayload = {
      name: 'Test Campaign',
      subject: 'Hello World',
      body: 'This is a test body',
      startTime: new Date().toISOString(),
      delayBetweenEmails: 10,
      hourlyLimit: 100,
      senderEmail: 'sender@example.com',
      senderName: 'Sender',
      leads: ['lead1@example.com', 'lead2@example.com']
    };

    const result = CreateCampaignSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it('should fail validation when subject is missing', () => {
    const invalidPayload = {
      name: 'Test Campaign',
      body: 'This is a test body',
      startTime: new Date().toISOString(),
      delayBetweenEmails: 10,
      hourlyLimit: 100,
      senderEmail: 'sender@example.com',
      senderName: 'Sender',
      leads: ['lead1@example.com']
    };

    const result = CreateCampaignSchema.safeParse(invalidPayload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toBe('Required');
    }
  });

  it('should fail validation when leads array is empty', () => {
    const invalidPayload = {
      name: 'Test Campaign',
      subject: 'Hello World',
      body: 'This is a test body',
      startTime: new Date().toISOString(),
      delayBetweenEmails: 10,
      hourlyLimit: 100,
      senderEmail: 'sender@example.com',
      senderName: 'Sender',
      leads: []
    };

    const result = CreateCampaignSchema.safeParse(invalidPayload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toBe('At least one lead recipient is required');
    }
  });

  it('should fail validation when leads contains invalid email address', () => {
    const invalidPayload = {
      name: 'Test Campaign',
      subject: 'Hello World',
      body: 'This is a test body',
      startTime: new Date().toISOString(),
      delayBetweenEmails: 10,
      hourlyLimit: 100,
      senderEmail: 'sender@example.com',
      senderName: 'Sender',
      leads: ['lead1@example.com', 'invalid-email-address']
    };

    const result = CreateCampaignSchema.safeParse(invalidPayload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toBe('Invalid recipient email address');
    }
  });
});
