import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { apiResponse } from './utils/apiResponse.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

import './models/index.js';
import authRoutes from './routes/authRoutes.js';

const app = express();

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Cross-Origin Resource Sharing
const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const allowedOrigins = [
  ...new Set([
    ...envOrigins,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
  ]),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman, server-to-server)
      if (!origin) {
        return callback(null, true);
      }
      const normalizedOrigin = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      // Enforce allowlist in production once CLIENT_URL is configured; keep dev permissive
      if (process.env.NODE_ENV === 'production' && envOrigins.length > 0) {
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Quiet request logging: log all requests only when LOG_REQUESTS=true, otherwise log errors only
if (process.env.NODE_ENV !== 'test') {
  if (process.env.LOG_REQUESTS === 'true') {
    app.use(morgan('dev'));
  } else {
    app.use(
      morgan('short', {
        skip: (req, res) => res.statusCode < 400,
      })
    );
  }
}

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

import path from 'path';
import { fileURLToPath } from 'url';
import grievanceRoutes from './routes/grievanceRoutes.js';
import officerRoutes from './routes/officerRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import publicRoutes from './routes/publicRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Health Check Route (Publicly accessible without authentication)
app.get('/api/health', (req, res) => {
  return apiResponse(res, 200, 'SevaTrack Municipal Grievance API is operational', {
    status: 'UP',
    version: '1.0.0',
    service: 'SevaTrack API',
    timestamp: new Date().toISOString(),
    aiEngine: process.env.AI_PROVIDER || 'rule'
  });
});

// Static uploads directory for grievance attachments
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Mount API Routes
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/grievances', grievanceRoutes);
app.use('/api/officer', officerRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 Handler for undefined routes
app.use(notFound);

// Centralized Error Handler
app.use(errorHandler);

export default app;
