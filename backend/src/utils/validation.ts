import { z } from 'zod';
import { CONFIG } from '../config/config';

export const CreateCampaignSchema = z.object({
  name: z.string().min(1, 'Campaign name is required'),
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().min(1, 'Message body is required'),
  startTime: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Start time must be a valid ISO date string'
  }),
  delayBetweenEmails: z.coerce.number().min(
    CONFIG.MIN_EMAIL_DELAY_MS / 1000,
    `Delay cannot be less than system minimum of ${CONFIG.MIN_EMAIL_DELAY_MS / 1000} seconds`
  ),
  hourlyLimit: z.coerce.number().min(1, 'Hourly limit must be at least 1'),
  senderEmail: z.string().email('Invalid sender email address'),
  senderName: z.string().min(1, 'Sender display name is required'),
  
  // Custom SMTP optional parameters (falls back to global SMTP)
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().optional(),
  smtpUser: z.string().optional(),
  smtpPassword: z.string().optional(),
  
  leads: z.array(z.string().email('Invalid recipient email address')).min(1, 'At least one lead recipient is required')
});

export const QueryEmailsSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  search: z.string().optional()
});
