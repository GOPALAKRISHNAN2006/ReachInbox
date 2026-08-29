import { Router } from 'express';
import { slackController } from '../controllers/slack.controller';
import { isAuthenticated } from '../middleware/auth.middleware';

const router = Router();

// Slack Callback is public to allow Slack OAuth redirects
router.get('/callback', slackController.callback);

// Connect, status and disconnect routes are protected
router.get('/connect', isAuthenticated, slackController.connect);
router.get('/status', isAuthenticated, slackController.status);
router.post('/disconnect', isAuthenticated, slackController.disconnect);

// Test route to verify env slack token
router.get('/test', isAuthenticated, slackController.test);

export default router;
