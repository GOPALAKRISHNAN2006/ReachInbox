import { Router } from 'express';
import { campaignController } from '../controllers/campaign.controller';
import { isAuthenticated } from '../middleware/auth.middleware';

const router = Router();

// Protect all campaign routes
router.use(isAuthenticated);

router.post('/', campaignController.create);
router.get('/', campaignController.list);
router.get('/:id', campaignController.getById);
router.delete('/:id', campaignController.delete);

export default router;
