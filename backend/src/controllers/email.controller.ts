import { Request, Response, NextFunction } from 'express';
import { emailService } from '../services/email.service';
import { QueryEmailsSchema } from '../utils/validation';
import { logger } from '../utils/logger';

export class EmailController {
  async getScheduled(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const parsed = QueryEmailsSchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid query parameters',
          errors: parsed.error.format()
        });
      }

      const { page, limit, search } = parsed.data;
      const result = await emailService.getScheduledEmails(userId, page, limit, search);
      return res.json({ success: true, ...result });
    } catch (err) {
      logger.error({ err: err }, 'Get scheduled emails error:');
      return next(err);
    }
  }

  async getSent(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const parsed = QueryEmailsSchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid query parameters',
          errors: parsed.error.format()
        });
      }

      const { page, limit, search } = parsed.data;
      const result = await emailService.getSentEmails(userId, page, limit, search);
      return res.json({ success: true, ...result });
    } catch (err) {
      logger.error({ err: err }, 'Get sent emails error:');
      return next(err);
    }
  }

  async search(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const q = req.query.q as string;
      if (!q) {
        return res.status(400).json({ success: false, message: 'Search query q is required' });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await emailService.searchEmails(userId, q, page, limit);
      return res.json({ success: true, ...result });
    } catch (err) {
      logger.error({ err: err }, 'Search emails error:');
      return next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const { id } = req.params;
      const email = await emailService.getEmailById(userId, id);
      if (!email) {
        return res.status(404).json({ success: false, message: 'Email not found' });
      }
      return res.json({ success: true, email });
    } catch (err) {
      logger.error({ err: err }, 'Get email by id error:');
      return next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const { id } = req.params;
      const deleted = await emailService.deleteEmail(userId, id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Email not found' });
      }
      return res.json({ success: true, message: 'Email deleted successfully' });
    } catch (err) {
      logger.error({ err: err }, 'Delete email error:');
      return next(err);
    }
  }
}

export const emailController = new EmailController();
