import { SlackConnection } from '@prisma/client';
import { decrypt } from '../../utils/crypto';
import { redisClient } from '../../services/redis.service';
import { logger } from '../../utils/logger';
import { CONFIG } from '../../config/config';

export class SlackService {
  /**
   * Exchanges OAuth code for access token.
   */
  async exchangeCode(code: string): Promise<any> {
    const params = new URLSearchParams({
      client_id: CONFIG.SLACK_CLIENT_ID,
      client_secret: CONFIG.SLACK_CLIENT_SECRET,
      code,
      redirect_uri: CONFIG.SLACK_REDIRECT_URI
    });

    const response = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    const data = await response.json() as any;
    if (!data.ok) {
      logger.error({ err: data.error }, 'Slack OAuth API call failed:');
      throw new Error(`Slack OAuth failed: ${data.error}`);
    }
    return data;
  }

  /**
   * Posts a message directly to Slack using the configured access token.
   * Bypasses the DB connection — useful when token is set via env var.
   */
  async sendDirectMessage(text: string, channel?: string): Promise<void> {
    const token = CONFIG.SLACK_ACCESS_TOKEN;
    if (!token) {
      logger.warn('No SLACK_ACCESS_TOKEN configured. Skipping direct message.');
      return;
    }

    const targetChannel = channel || CONFIG.SLACK_CHANNEL || '#general';
    try {
      const response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ channel: targetChannel, text, mrkdwn: true })
      });

      const data = await response.json() as any;
      if (!data.ok) {
        logger.error({ err: data.error }, `Slack direct message failed: ${data.error}`);
      } else {
        logger.info(`Slack direct message sent to ${targetChannel}`);
      }
    } catch (err) {
      logger.error({ err }, 'Exception while sending Slack direct message:');
    }
  }

  /**
   * Sends a rate limit alert message to Slack.
   * Falls back to the env-level access token if no DB connection exists.
   * Uses Redis locking to ensure only one alert is sent per hour per sender.
   */
  async sendRateLimitAlert(
    connection: SlackConnection | null,
    senderEmail: string,
    limit: number
  ): Promise<void> {
    const now = new Date();
    const hourWindow = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}-${String(now.getUTCHours()).padStart(2, '0')}`;
    const lockKey = `slack-rate-limit-notified:${senderEmail}:${hourWindow}`;

    // Acquire notification lock for 1 hour (3600 seconds)
    const acquired = await redisClient.set(lockKey, '1', 'EX', 3600, 'NX');
    if (!acquired) {
      logger.info(`Slack alert already sent for ${senderEmail} in window ${hourWindow}. Skipping duplicate.`);
      return;
    }

    const message =
      `⚠️ *Email Rate Limit Reached*\n` +
      `*Sender:* ${senderEmail}\n` +
      `*Hourly Limit:* ${limit} emails/hr\n` +
      `*Window:* ${now.getUTCHours()}:00 – ${(now.getUTCHours() + 1) % 24}:00 UTC\n` +
      `_Queued emails will automatically continue in the next available window._`;

    // Prefer the DB-stored token (per-user OAuth connection)
    if (connection) {
      try {
        const token = decrypt(connection.accessToken);
        await this._postWithToken(token, message, connection);
        return;
      } catch (err) {
        logger.error({ err }, 'Failed to use DB slack token, falling back to env token.');
      }
    }

    // Fallback: use env-level access token
    if (CONFIG.SLACK_ACCESS_TOKEN) {
      await this.sendDirectMessage(message);
    } else {
      logger.warn(`No Slack token available for rate limit alert for ${senderEmail}`);
      // Remove lock so it retries next trigger
      await redisClient.del(lockKey);
    }
  }

  private async _postWithToken(token: string, message: string, connection: SlackConnection): Promise<void> {
    let response;
    if (token.startsWith('https://hooks.slack.com/')) {
      response = await fetch(token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message })
      });
    } else {
      response = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ channel: CONFIG.SLACK_CHANNEL || '#general', text: message, mrkdwn: true })
      });
    }

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json() as any;
    if (!data.ok && data.error) {
      throw new Error(`Slack API error: ${data.error}`);
    }

    logger.info(`Slack rate limit notification sent for ${connection?.userId}`);
  }
}

export const slackService = new SlackService();
