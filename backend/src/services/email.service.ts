import { EmailRepository } from '../repositories/email.repository';
import { elasticsearchService } from '../integrations/elasticsearch/elasticsearch.service';
import { logger } from '../utils/logger';

const emailRepository = new EmailRepository();

export class EmailService {
  async getScheduledEmails(userId: string, page: number, limit: number, search?: string) {
    const skip = (page - 1) * limit;
    const emails = await emailRepository.findScheduled(userId, skip, limit, search);
    const total = await emailRepository.countScheduled(userId, search);
    return { total, page, limit, emails };
  }

  async getSentEmails(userId: string, page: number, limit: number, search?: string) {
    const skip = (page - 1) * limit;
    const emails = await emailRepository.findSent(userId, skip, limit, search);
    const total = await emailRepository.countSent(userId, search);
    return { total, page, limit, emails };
  }

  async searchEmails(userId: string, query: string, page: number, limit: number) {
    const skip = (page - 1) * limit;
    try {
      const result = await elasticsearchService.searchEmails(userId, query, skip, limit);
      return {
        total: result.total,
        page,
        limit,
        emails: result.hits,
        source: 'elasticsearch'
      };
    } catch (err) {
      logger.warn(`Elasticsearch failed. Falling back to DB search for query: ${query}`);
      // Fallback search in MySQL (combining both scheduled and sent)
      const skip = (page - 1) * limit;
      const emails = await emailRepository.findSent(userId, skip, limit, query);
      const total = await emailRepository.countSent(userId, query);
      return {
        total,
        page,
        limit,
        emails,
        source: 'database-fallback'
      };
    }
  }

  async getEmailById(userId: string, id: string) {
    const email = await emailRepository.findByIdWithCampaign(id);
    if (!email || email.userId !== userId) {
      return null;
    }
    return email;
  }

  async deleteEmail(userId: string, id: string) {
    const email = await emailRepository.findById(id);
    if (!email || email.userId !== userId) {
      return null;
    }
    return emailRepository.delete(id);
  }
}

export const emailService = new EmailService();
