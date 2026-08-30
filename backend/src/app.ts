import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import session from 'express-session';
import passport from 'passport';
import { CONFIG } from './config/config';

import authRoutes from './routes/auth.routes';
import campaignRoutes from './routes/campaign.routes';
import emailRoutes from './routes/email.routes';
import slackRoutes from './routes/slack.routes';

// For Bull Board
import { ExpressAdapter } from '@bull-board/express';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { emailQueue } from './queues/email.queue';
import { isAuthenticated } from './middleware/auth.middleware';

export const app: Express = express();
app.set('trust proxy', 1);

// Security and utility middlewares
app.use(helmet());
app.use(cors({
  origin: CONFIG.FRONTEND_URL,
  credentials: true,
}));
app.use(express.json());

// Session setup
app.use(session({
  secret: CONFIG.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: CONFIG.NODE_ENV === 'production',
    sameSite: CONFIG.NODE_ENV === 'production' ? 'none' : 'lax',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 1 day
  }
}));

// Passport initialization
app.use(passport.initialize());
app.use(passport.session());

// Initialize Google OAuth & Local Strategies
import { initPassport } from './integrations/auth/passport.setup';
initPassport();

// Bull Board Setup
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');
createBullBoard({
  queues: [new BullMQAdapter(emailQueue) as any],
  serverAdapter: serverAdapter,
});

import path from 'path';

// Routes
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/auth', authRoutes);
app.use('/api/campaigns', isAuthenticated, campaignRoutes);
app.use('/api/emails', isAuthenticated, emailRoutes);
app.use('/integrations/slack', isAuthenticated, slackRoutes);

// Bull Board UI Route (protected)
app.use('/admin/queues', isAuthenticated, serverAdapter.getRouter());

// Health Check
import { prisma } from './services/db.service';
import { redisClient } from './services/redis.service';
import { elasticsearchService } from './integrations/elasticsearch/elasticsearch.service';

app.get('/health', async (req: Request, res: Response) => {
  let database = 'disconnected';
  let redis = 'disconnected';
  let elasticsearch = 'disconnected';
  let isAllConnected = true;

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
  } catch (err) {
    isAllConnected = false;
  }

  try {
    await redisClient.ping();
    redis = 'connected';
  } catch (err) {
    isAllConnected = false;
  }

  try {
    const isElasticAlive = await elasticsearchService.ping();
    if (isElasticAlive) {
      elasticsearch = 'connected';
    } else {
      isAllConnected = false;
    }
  } catch (err) {
    isAllConnected = false;
  }

  res.status(isAllConnected ? 200 : 500).json({
    status: isAllConnected ? 'ok' : 'error',
    database,
    redis,
    elasticsearch
  });
});

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});
