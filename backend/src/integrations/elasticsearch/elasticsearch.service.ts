import { Client } from '@elastic/elasticsearch';
import { CONFIG } from '../../config/config';
import { logger } from '../../utils/logger';
import { Email } from '@prisma/client';

export class ElasticsearchService {
  private client: Client | null = null;

  constructor() {
    try {
      this.client = new Client({
        node: CONFIG.ELASTICSEARCH_URL
      });
    } catch (err) {
      logger.error({ err: err }, 'Failed to instantiate Elasticsearch client:');
    }
  }

  async ping(): Promise<boolean> {
    if (!this.client) return false;
    try {
      await this.client.ping();
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Initializes the 'emails' index with correct mappings.
   */
  async initIndex(): Promise<void> {
    if (!this.client) return;
    try {
      const existsResponse = await this.client.indices.exists({ index: 'emails' });
      const exists = typeof existsResponse === 'boolean' ? existsResponse : existsResponse;
      
      if (!exists) {
        await this.client.indices.create({
          index: 'emails',
          body: {
            mappings: {
              properties: {
                id: { type: 'keyword' },
                campaignId: { type: 'keyword' },
                userId: { type: 'keyword' },
                recipient: { type: 'text' },
                subject: { type: 'text' },
                body: { type: 'text' },
                status: { type: 'keyword' },
                scheduledAt: { type: 'date' },
                sentAt: { type: 'date' },
                createdAt: { type: 'date' }
              }
            }
          }
        });
        logger.info("🔍 Created Elasticsearch index 'emails'");
      }
    } catch (err) {
      logger.error({ err: err }, "❌ Failed to initialize Elasticsearch index 'emails':");
    }
  }

  /**
   * Indexes or updates an email document.
   */
  async indexEmail(email: Email): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.index({
        index: 'emails',
        id: email.id,
        body: {
          id: email.id,
          campaignId: email.campaignId,
          userId: email.userId,
          recipient: email.recipient,
          subject: email.subject,
          body: email.body,
          status: email.status,
          scheduledAt: email.scheduledAt.toISOString(),
          sentAt: email.sentAt ? email.sentAt.toISOString() : null,
          createdAt: email.createdAt.toISOString()
        }
      });
      logger.debug(`Elasticsearch: Indexed email ${email.id}`);
    } catch (err) {
      logger.error({ err: err }, `Elasticsearch: Failed to index email ${email.id}:`);
    }
  }

  /**
   * Searches indexed emails for a specific user.
   */
  async searchEmails(
    userId: string,
    query: string,
    skip: number = 0,
    limit: number = 10
  ): Promise<{ total: number; hits: any[] }> {
    if (!this.client) {
      return { total: 0, hits: [] };
    }

    try {
      const response = await this.client.search({
        index: 'emails',
        from: skip,
        size: limit,
        body: {
          query: {
            bool: {
              must: [
                { term: { userId } },
                {
                  multi_match: {
                    query,
                    fields: ['recipient', 'subject', 'body', 'status'],
                    fuzziness: 'AUTO'
                  }
                }
              ]
            }
          }
        }
      });

      const totalValue = response.hits.total;
      const total = typeof totalValue === 'number' ? totalValue : (totalValue as any)?.value || 0;
      const hits = response.hits.hits.map((h: any) => h._source);

      return { total, hits };
    } catch (err) {
      logger.error({ err: err }, `Elasticsearch: Search query '${query}' failed:`);
      throw err;
    }
  }
}

export const elasticsearchService = new ElasticsearchService();
