import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { slackService } from '../integrations/slack/slack.service';
import { SlackConnectionRepository } from '../repositories/slack.repository';
import { encrypt } from '../utils/crypto';
import { CONFIG } from '../config/config';
import { logger } from '../utils/logger';

const slackConnectionRepository = new SlackConnectionRepository();

export class SlackController {
  connect(req: Request, res: Response) {
    const state = crypto.randomBytes(16).toString('hex');
    (req.session as any).slackState = state;

    const slackAuthUrl = `https://slack.com/oauth/v2/authorize?` + new URLSearchParams({
      client_id: CONFIG.SLACK_CLIENT_ID,
      scope: 'incoming-webhook,chat:write,chat:write.public',
      redirect_uri: CONFIG.SLACK_REDIRECT_URI,
      state
    }).toString();

    logger.info('Redirecting user to Slack OAuth authorization page.');
    return res.redirect(slackAuthUrl);
  }

  async callback(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, state, error } = req.query;
      const sessionState = (req.session as any).slackState;

      if (error) {
        logger.error(`Slack OAuth authorization error: ${error}`);
        return res.redirect(`${CONFIG.FRONTEND_URL}/dashboard?slack=error&message=${error}`);
      }

      if (!state || state !== sessionState) {
        logger.error('Slack OAuth state parameter mismatch');
        return res.redirect(`${CONFIG.FRONTEND_URL}/dashboard?slack=error&message=state_mismatch`);
      }

      if (!code) {
        logger.error('Slack OAuth missing authorization code');
        return res.redirect(`${CONFIG.FRONTEND_URL}/dashboard?slack=error&message=missing_code`);
      }

      // Exchange code for tokens
      const data = await slackService.exchangeCode(code as string);
      const userId = (req.user as any).id;

      // Encrypt either the incoming webhook URL (if generated) or the main bot token
      const tokenToStore = data.incoming_webhook?.url || data.access_token;
      if (!tokenToStore) {
        logger.error({ err: data }, 'Slack response missing token or webhook URL:');
        return res.redirect(`${CONFIG.FRONTEND_URL}/dashboard?slack=error&message=no_token_obtained`);
      }

      const encryptedToken = encrypt(tokenToStore);
      const teamId = data.team?.id || 'unknown';
      const teamName = data.team?.name || 'Slack Workspace';

      await slackConnectionRepository.upsertConnection(userId, teamId, teamName, encryptedToken);
      logger.info(`Slack connected successfully for user ${userId} to workspace ${teamName}`);

      return res.redirect(`${CONFIG.FRONTEND_URL}/dashboard?slack=connected`);
    } catch (err) {
      logger.error({ err: err }, 'Error during Slack callback:');
      return res.redirect(`${CONFIG.FRONTEND_URL}/dashboard?slack=error&message=internal_error`);
    }
  }

  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const connection = await slackConnectionRepository.findByUserId(userId);
      if (!connection) {
        return res.json({ connected: false });
      }
      return res.json({ connected: true, teamName: connection.teamName });
    } catch (err) {
      logger.error({ err: err }, 'Get Slack status error:');
      return next(err);
    }
  }

  async disconnect(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const count = await slackConnectionRepository.deleteConnection(userId);
      if (count === 0) {
        return res.status(400).json({ success: false, message: 'No Slack integration found to disconnect' });
      }
      logger.info(`Slack disconnected for user ${userId}`);
      return res.json({ success: true, message: 'Slack disconnected successfully' });
    } catch (err) {
      logger.error({ err: err }, 'Slack disconnect error:');
      return next(err);
    }
  }

  async test(req: Request, res: Response, next: NextFunction) {
    try {
      await slackService.sendDirectMessage('Hello from Outbox! 🚀 This is a test notification.');
      return res.json({ success: true, message: 'Test message sent successfully' });
    } catch (err) {
      logger.error({ err }, 'Slack test error:');
      return next(err);
    }
  }
}

export const slackController = new SlackController();
