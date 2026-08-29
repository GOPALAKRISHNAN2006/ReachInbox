import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcryptjs';
import { CONFIG } from '../../config/config';
import { UserRepository } from '../../repositories/user.repository';
import { logger } from '../../utils/logger';

const userRepository = new UserRepository();

export const initPassport = () => {
  // 1. Google OAuth Strategy
  if (CONFIG.GOOGLE_CLIENT_ID && CONFIG.GOOGLE_CLIENT_SECRET) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: CONFIG.GOOGLE_CLIENT_ID,
          clientSecret: CONFIG.GOOGLE_CLIENT_SECRET,
          callbackURL: CONFIG.GOOGLE_CALLBACK_URL,
          scope: ['profile', 'email']
        },
        async (accessToken, refreshToken, profile, done) => {
          try {
            const email = profile.emails?.[0]?.value;
            if (!email) {
              logger.error({ err: profile }, 'Google profile missing email:');
              return done(new Error('No email found in Google profile'));
            }

            const avatarUrl = profile.photos?.[0]?.value || undefined;
            const user = await userRepository.upsertGoogleUser(
              profile.id,
              profile.displayName,
              email,
              avatarUrl
            );

            logger.info(`👤 Google User authenticated/synced: ${user.email}`);
            return done(null, user);
          } catch (err: any) {
            logger.error({ err: err }, 'Error in Google Strategy Callback:');
            return done(err);
          }
        }
      )
    );
  } else {
    logger.warn('⚠️ Google Client ID or Secret is missing. Google OAuth strategy is not initialized.');
  }

  // 2. Local Authentication Strategy
  passport.use(
    new LocalStrategy(
      {
        usernameField: 'email',
        passwordField: 'password'
      },
      async (email: string, password: string, done: any) => {
        try {
          const user = await userRepository.findByEmail(email);
          if (!user) {
            return done(null, false, { message: 'Invalid email or password' });
          }

          if (!user.passwordHash) {
            return done(null, false, { message: 'This account was registered via Google OAuth' });
          }

          const isMatch = await bcrypt.compare(password, user.passwordHash);
          if (!isMatch) {
            return done(null, false, { message: 'Invalid email or password' });
          }

          return done(null, user);
        } catch (err) {
          return done(err);
        }
      }
    )
  );

  // 3. Serialization / Deserialization
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await userRepository.findById(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });
};
