import { Request, Response, NextFunction } from 'express';
import { campaignService } from '../services/campaign.service';
import { CreateCampaignSchema } from '../utils/validation';
import { logger } from '../utils/logger';

export class CampaignController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req.user as any).id;

      const parsed = CreateCampaignSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: parsed.error.format()
        });
      }

      const campaign = await campaignService.createCampaign(userId, parsed.data);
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
