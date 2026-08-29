import { Router } from 'express';
import passport from 'passport';
import { authController } from '../controllers/auth.controller';
import { CONFIG } from '../config/config';

const router = Router();

// Trigger Google login
router.get('/google', (req, res, next) => {
  console.log('🔗 [OAUTH DEBUG] Initiating Google login. GOOGLE_CALLBACK_URL:', CONFIG.GOOGLE_CALLBACK_URL);
  next();
}, passport.authenticate('google', { scope: ['profile', 'email'] }));

// Google callback
router.get(
  '/google/callback',
  passport.authenticate('google', { failureRedirect: `${CONFIG.FRONTEND_URL}/login?auth=failed` }),
  (req, res) => {
    // Successful login: Redirect user back to frontend dashboard
    res.redirect(`${CONFIG.FRONTEND_URL}/dashboard`);
  }
);

// Get authenticated user details
router.get('/me', authController.me);

// Local authentication routes
router.post('/register', authController.register);
router.post('/login', authController.login);

// Log out user
router.post('/logout', authController.logout);

export default router;
