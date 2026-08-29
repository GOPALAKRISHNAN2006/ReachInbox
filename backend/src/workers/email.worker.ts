import { Worker, Job } from 'bullmq';
import { getRedisConnection } from '../services/redis.service';
import { EmailRepository } from '../repositories/email.repository';
import { SenderRepository } from '../repositories/sender.repository';
import { SlackConnectionRepository } from '../repositories/slack.repository';
import { CampaignRepository } from '../repositories/campaign.repository';
import { etherealService } from '../integrations/email/ethereal.service';
import { rateLimiterService } from '../services/rate-limiter.service';
import { slackService } from '../integrations/slack/slack.service';
import { elasticsearchService } from '../integrations/elasticsearch/elasticsearch.service';
import { emailQueue } from '../queues/email.queue';
import { logger } from '../utils/logger';
import { CONFIG } from '../config/config';
import { EmailStatus, CampaignStatus } from '@prisma/client';

const emailRepository = new EmailRepository();
const senderRepository = new SenderRepository();
const slackConnectionRepository = new SlackConnectionRepository();
const campaignRepository = new CampaignRepository();

export const initWorker = () => {
  logger.info(`⚙️ Initializing Worker with concurrency = ${CONFIG.WORKER_CONCURRENCY}`);

  const worker = new Worker(
    'email-scheduler',
    async (job: Job<{ emailId: string }>) => {
      const { emailId } = job.data;
      logger.info(`📥 Processing email job ${job.id} for emailId: ${emailId}`);

      // 1. Fetch email details
      const email = await emailRepository.findById(emailId);
      if (!email) {
        logger.warn(`Email record ${emailId} not found in DB. Skipping job.`);
        return;
      }

      // Check current state (Avoid processing SENT or CANCELLED emails)
      if (email.status === EmailStatus.SENT) {
        logger.info(`Email ${emailId} is already SENT. Skipping job.`);
        return;
      }
      if (email.status === EmailStatus.CANCELLED) {
        logger.info(`Email ${emailId} is CANCELLED. Skipping job.`);
        return;
      }

      // 2. Fetch sender details
      const sender = await senderRepository.findById(email.senderId);
      if (!sender) {
        logger.error(`Sender profile ${email.senderId} not found. Failing email.`);
        await emailRepository.update(emailId, {
          status: EmailStatus.FAILED,
          failureReason: 'SMTP sender profile not found'
        });
        return;
      }

      // 3. Fetch campaign details
      const campaign = await campaignRepository.findById(email.campaignId);
      if (!campaign) {
        logger.error(`Campaign ${email.campaignId} not found. Failing email.`);
        await emailRepository.update(emailId, {
          status: EmailStatus.FAILED,
          failureReason: 'Campaign profile not found'
        });
        return;
      }

      const hourlyLimit = campaign.hourlyLimit || CONFIG.MAX_EMAILS_PER_HOUR;

      // 4. Rate limiting check (Distributed check-and-increment)
      const isAllowed = await rateLimiterService.acquireToken(sender.id, hourlyLimit);
      if (!isAllowed) {
        logger.warn(`⚠️ Rate limit reached for sender: ${sender.email}. Rescheduling email: ${emailId}`);

        // Reschedule to the start of the next hour
        const delayMs = rateLimiterService.getDelayUntilNextWindow();

        // Send alert to Slack (uses DB token if available, else env SLACK_ACCESS_TOKEN fallback)
        const slackConn = await slackConnectionRepository.findByUserId(email.userId);
        await slackService.sendRateLimitAlert(slackConn, sender.email, hourlyLimit);

        // Add back to the BullMQ queue as a delayed job
        await emailQueue.add(
          `email-job-${emailId}`,
          { emailId },
          { delay: delayMs }
        );

        logger.info(`Job for email ${emailId} rescheduled with delay of ${delayMs}ms.`);
        return;
      }

      // 5. Claim email atomically (Idempotency)
      const isClaimed = await emailRepository.transitionToProcessing(emailId);
      if (!isClaimed) {
        logger.warn(`Email ${emailId} is not in SCHEDULED status (could already be in PROCESSING/SENT/FAILED). Skipping.`);
        return;
      }

      // 6. Send the Email
      try {
        const result = await etherealService.sendEmail(
          sender,
          email.recipient,
          email.subject,
          email.body,
          email.attachments ? (email.attachments as any[]) : []
        );

        // 7. Update status to SENT
        const updatedEmail = await emailRepository.update(emailId, {
          status: EmailStatus.SENT,
          sentAt: new Date(),
          messageId: result.messageId,
          failureReason: null
        });

        // 8. Sync with Elasticsearch
        await elasticsearchService.indexEmail(updatedEmail);

        // Update campaign status if all emails are complete
        if ((campaign as any).emails) {
          const allProcessed = (campaign as any).emails.every((e: any) => {
            const status = e.id === emailId ? EmailStatus.SENT : e.status;
            return status === EmailStatus.SENT || status === EmailStatus.FAILED || status === EmailStatus.CANCELLED;
          });
          if (allProcessed) {
            await campaignRepository.updateStatus(campaign.id, CampaignStatus.COMPLETED);
          }
        }

        logger.info(`✅ Successfully sent email ${emailId} to ${email.recipient}`);
      } catch (err: any) {
        logger.error({ err: err }, `❌ Failed to send email ${emailId}:`);

        const currentAttempts = email.attempts + 1; // +1 since transitionToProcessing incremented it
        const maxAttempts = CONFIG.EMAIL_JOB_ATTEMPTS;

        if (currentAttempts < maxAttempts) {
          // Revert status to SCHEDULED so worker can retry
          await emailRepository.update(emailId, {
            status: EmailStatus.SCHEDULED,
            failureReason: err.message || 'SMTP sending error'
          });

          // Re-throw to trigger BullMQ's automatic retry backoff config
          throw err;
        } else {
          // Mark permanently failed
          const failedEmail = await emailRepository.update(emailId, {
            status: EmailStatus.FAILED,
            failureReason: err.message || 'Exceeded maximum attempts'
          });

          await elasticsearchService.indexEmail(failedEmail);
          logger.error(`❌ Email ${emailId} failed permanently after ${maxAttempts} attempts`);
        }
      }
    },
    {
      connection: getRedisConnection(),
      concurrency: CONFIG.WORKER_CONCURRENCY
    }
  );

  worker.on('error', (err) => {
    logger.error({ err: err }, 'Worker global error:');
  });

  worker.on('failed', (job, err) => {
    logger.error({ err: err }, `Worker job ${job?.id} failed:`);
  });

  return worker;
};
