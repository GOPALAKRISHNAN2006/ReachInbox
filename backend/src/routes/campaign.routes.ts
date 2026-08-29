import { Router } from 'express';
import { campaignController } from '../controllers/campaign.controller';
import { isAuthenticated } from '../middleware/auth.middleware';
import multer from 'multer';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Protect all campaign routes
router.use(isAuthenticated);

router.post('/', upload.array('attachments'), campaignController.create);
router.get('/', campaignController.list);
router.get('/:id', campaignController.getById);
router.delete('/:id', campaignController.delete);

export default router;
