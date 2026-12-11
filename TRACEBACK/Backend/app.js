const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const { getDBStatus } = require('./config/db');
const { getAIConfig } = require('./config/aiProvider');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const investigationRoutes = require('./routes/investigationRoutes');
const evidenceRoutes = require('./routes/evidenceRoutes');
const logRoutes = require('./routes/logRoutes');
const aiRoutes = require('./routes/aiRoutes');
const reportRoutes = require('./routes/reportRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

function buildAllowedOrigins() {
  const isProd = process.env.NODE_ENV === 'production';
  const configured = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (isProd) {
    return new Set(configured);
  }

  return new Set([
    ...configured,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
}

function createCorsOptions() {
  const allowedOrigins = buildAllowedOrigins();

  return {
    origin(origin, callback) {
      // Allow same-origin or non-browser CLI/server-to-server calls without Origin header
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      const err = new Error(`CORS policy blocked origin: ${origin}`);
      err.statusCode = 403;
      return callback(err, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true,
    optionsSuccessStatus: 204,
  };
}

function enforceHttpsInProduction(req, res, next) {
  if (process.env.NODE_ENV === 'production') {
    const proto = req.headers['x-forwarded-proto'];
    if (proto && proto !== 'https') {
      const host = req.headers.host;
      if (host) {
        return res.redirect(301, `https://${host}${req.originalUrl}`);
      }
      return res.status(403).json({
        success: false,
        message: 'HTTPS is required in production.',
      });
    }
  }
  return next();
}

function createApp() {
  const app = express();

  // Trust Render reverse proxy
  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(enforceHttpsInProduction);

  const corsOptions = createCorsOptions();
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use('/api', apiLimiter);

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'TRACEBACK API',
      health: '/api/health',
    });
  });

  app.get('/api/health', (_req, res) => {
    const aiConfig = getAIConfig();
    res.status(200).json({
      success: true,
      service: 'TRACEBACK API',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
      database: getDBStatus(),
      aiProvider: {
        configured: aiConfig.configured,
        model: aiConfig.model,
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/investigations', investigationRoutes);
  app.use('/api/evidence', evidenceRoutes);
  app.use('/api/logs', logRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
module.exports.buildAllowedOrigins = buildAllowedOrigins;
module.exports.createCorsOptions = createCorsOptions;
