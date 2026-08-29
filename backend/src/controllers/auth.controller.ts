import { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import bcrypt from 'bcryptjs';
import { UserRepository } from '../repositories/user.repository';
import { logger } from '../utils/logger';

const userRepository = new UserRepository();

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'All fields are required' });
      }

      const existingUser = await userRepository.findByEmail(email);
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await userRepository.createLocalUser(name, email, passwordHash);

      req.login(user, (err) => {
        if (err) return next(err);
        logger.info(`👤 Local user registered and logged in: ${user.email}`);
        return res.status(201).json({ success: true, user });
      });
    } catch (err: any) {
      logger.error({ err }, 'Registration error:');
      return next(err);
    }
  }

  login(req: Request, res: Response, next: NextFunction) {
    passport.authenticate('local', (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) {
        return res.status(400).json({ success: false, message: info?.message || 'Login failed' });
      }

      req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);
        logger.info(`👤 Local user logged in: ${user.email}`);
        return res.json({ success: true, user });
      });
    })(req, res, next);
  }

  me(req: Request, res: Response) {
    if (req.user) {
      return res.json({ success: true, user: req.user });
    }
    return res.status(401).json({ success: false, message: 'Not authenticated' });
  }

  logout(req: Request, res: Response) {
    req.logout((err) => {
      if (err) {
        logger.error({ err: err }, 'Logout error:');
        return res.status(500).json({ success: false, message: 'Failed to log out' });
      }

      req.session.destroy((destroyErr) => {
        if (destroyErr) {
          logger.error({ err: destroyErr }, 'Session destruction error:');
        }
        res.clearCookie('connect.sid'); // Clear default express-session cookie
        return res.json({ success: true, message: 'Logged out successfully' });
      });
    });
  }
}

export const authController = new AuthController();
