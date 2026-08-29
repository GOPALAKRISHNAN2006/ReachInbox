import crypto from 'crypto';
import { CampaignRepository } from '../repositories/campaign.repository';
import { SenderRepository } from '../repositories/sender.repository';
import { EmailRepository } from '../repositories/email.repository';
import { emailQueue } from '../queues/email.queue';
import { CreateCampaignSchema } from '../utils/validation';
import { z } from 'zod';
import { EmailStatus, CampaignStatus, Prisma } from '@prisma/client';
import { logger } from '../utils/logger';
import { CONFIG } from '../config/config';
import { elasticsearchService } from '../integrations/elasticsearch/elasticsearch.service';

const campaignRepository = new CampaignRepository();
const senderRepository = new SenderRepository();
const emailRepository = new EmailRepository();

export class CampaignService {
  async createCampaign(userId: string, data: z.infer<typeof CreateCampaignSchema> & { attachments?: any[] }) {
    // 1. Fetch or create the Sender config
    let sender = await senderRepository.findByEmail(data.senderEmail);
    if (!sender) {
      sender = await senderRepository.create({
        userId,
        email: data.senderEmail,
        displayName: data.senderName,
        smtpHost: data.smtpHost || '',
        smtpPort: data.smtpPort || 587,
        smtpUser: data.smtpUser || '',
        smtpPassword: data.smtpPassword || ''
      });
    }

    // 2. Create Campaign record
    const startTimeDate = new Date(data.startTime);
    const campaign = await campaignRepository.create({
      userId,
      name: data.name,
      subject: data.subject,
      body: data.body,
      startTime: startTimeDate,
      delayBetweenEmails: data.delayBetweenEmails,
      hourlyLimit: data.hourlyLimit,
      status: CampaignStatus.SCHEDULED,
      attachments: data.attachments || []
    });

    const emailRecords: Prisma.EmailUncheckedCreateInput[] = [];
    const startTimeMs = startTimeDate.getTime();

    // Deduplicate leads on the backend
    const uniqueLeads = Array.from(new Set(data.leads));

    // 3. Generate Email details and idempotency keys
    for (let i = 0; i < uniqueLeads.length; i++) {
      const recipient = uniqueLeads[i];
      const scheduledAtMs = startTimeMs + (i * data.delayBetweenEmails * 1000);
      const scheduledAt = new Date(scheduledAtMs);
      const emailId = crypto.randomUUID();
      const idempotencyKey = `${campaign.id}:${emailId}`;

      emailRecords.push({
        id: emailId,
        campaignId: campaign.id,
        userId,
        senderId: sender.id,
        recipient,
        subject: data.subject,
        body: data.body,
        scheduledAt,
        status: EmailStatus.SCHEDULED,
        idempotencyKey,
        attachments: data.attachments || []
      });
    }

    // Write emails batch to DB
    await emailRepository.createMany(emailRecords);

    // 4. Create delayed BullMQ jobs
    for (const record of emailRecords) {
      const scheduledAtMs = new Date(record.scheduledAt).getTime();
      const delay = Math.max(0, scheduledAtMs - Date.now());
      const recordIdStr = record.id as string;

      await emailQueue.add(
        `email-job-${record.id}`,
        { emailId: record.id },
        {
          delay,
          attempts: CONFIG.EMAIL_JOB_ATTEMPTS,
          backoff: {
            type: 'exponential',
            delay: CONFIG.EMAIL_JOB_BACKOFF_MS
          },
          jobId: record.id // Explicit job ID in BullMQ supports BullMQ level idempotency
        }
      );

      // Index to Elasticsearch asynchronously
      const savedEmail = await emailRepository.findById(recordIdStr);
      if (savedEmail) {
        await elasticsearchService.indexEmail(savedEmail);
      }
    }

    logger.info(`🚀 Created campaign ${campaign.id} and scheduled ${emailRecords.length} emails.`);
    return campaign;
  }

  async getCampaigns(userId: string) {
    return campaignRepository.findByUserId(userId);
  }

  async getCampaignById(userId: string, id: string) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign || campaign.userId !== userId) {
      return null;
    }
    return campaign;
  }

  async deleteCampaign(userId: string, id: string) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign || campaign.userId !== userId) {
      return null;
    }
    return campaignRepository.delete(id);
  }
}

export const campaignService = new CampaignService();
