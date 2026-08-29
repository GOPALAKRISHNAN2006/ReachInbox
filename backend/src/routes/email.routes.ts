import { Router } from 'express';
import { emailController } from '../controllers/email.controller';
import { isAuthenticated } from '../middleware/auth.middleware';

const router = Router();

// Protect all email routes
router.use(isAuthenticated);

router.get('/scheduled', emailController.getScheduled);
router.get('/sent', emailController.getSent);
router.get('/search', emailController.search);
router.get('/:id', emailController.getById);
router.delete('/:id', emailController.delete);

export default router;
