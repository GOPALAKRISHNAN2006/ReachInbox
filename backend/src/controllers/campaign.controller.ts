import { Request, Response, NextFunction } from 'express';
import { campaignService } from '../services/campaign.service';
import { CreateCampaignSchema } from '../utils/validation';
import { logger } from '../utils/logger';

export class CampaignController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      console.log('--- Incoming Create Campaign Request ---');
      console.log('req.body:', req.body);
      console.log('req.files:', req.files);
      console.log('req.headers["content-type"]:', req.headers['content-type']);
      
      const userId = (req.user as any).id;

      const body = { ...req.body };
      if (typeof body.leads === 'string') {
        try {
          body.leads = JSON.parse(body.leads);
        } catch (e) {
          // Ignore, zod will catch it
        }
      }

      const parsed = CreateCampaignSchema.safeParse(body);
      if (!parsed.success) {
        console.error('Validation failed for campaign creation:', parsed.error.format());
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: parsed.error.format()
        });
      }

      let attachments: any[] = [];
      if (req.files && Array.isArray(req.files)) {
        attachments = req.files.map(f => ({
          filename: f.originalname,
          contentType: f.mimetype,
          content: f.buffer
        }));
      }

      const campaign = await campaignService.createCampaign(userId, { ...parsed.data, attachments });
      return res.status(201).json({ success: true, campaign });
    } catch (err) {
      logger.error({ err: err }, 'Create campaign error:');
      return next(err);
    }
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const campaigns = await campaignService.getCampaigns(userId);
      return res.json({ success: true, campaigns });
    } catch (err) {
      logger.error({ err: err }, 'List campaigns error:');
      return next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const { id } = req.params;
      const campaign = await campaignService.getCampaignById(userId, id);
      if (!campaign) {
        return res.status(404).json({ success: false, message: 'Campaign not found' });
      }
      return res.json({ success: true, campaign });
    } catch (err) {
      logger.error({ err: err }, 'Get campaign by id error:');
      return next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;
      const { id } = req.params;
      const deleted = await campaignService.deleteCampaign(userId, id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Campaign not found' });
      }
      return res.json({ success: true, message: 'Campaign deleted successfully' });
    } catch (err) {
      logger.error({ err: err }, 'Delete campaign error:');
      return next(err);
    }
  }
}

export const campaignController = new CampaignController();
