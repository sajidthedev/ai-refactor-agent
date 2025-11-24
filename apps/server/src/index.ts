import cors from 'cors';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config, isDevelopment } from './env';
import { AuthenticatedRequest, bearerTokenAuth } from './middleware/auth';
import { WebhookSecurity } from './middleware/security';
import analysesRoutes from './routes/analyses';
import healthRoutes from './routes/health';
import reposRoutes from './routes/repos';
import githubWebhooksRoutes from './routes/webhooks.github';
import gitlabWebhooksRoutes from './routes/webhooks.gitlab';

// Load environment variables first
dotenv.config();

const app = express();
const PORT = config.PORT;

// Security headers with Helmet
app.use(
  helmet({
    // Configure CSP for your dashboard origin
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", config.PUBLIC_DASHBOARD_ORIGIN],
        scriptSrc: ["'self'", config.PUBLIC_DASHBOARD_ORIGIN],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", config.PUBLIC_DASHBOARD_ORIGIN],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    // Additional security headers
    crossOriginEmbedderPolicy: false, // Allow embedding for webhooks
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true,
    },
  })
);

// Trust proxy for rate limiting and IP detection
app.set('trust proxy', 1);

// CORS configuration
app.use(
  cors({
    origin: [
      config.PUBLIC_DASHBOARD_ORIGIN,
      /^https:\/\/.*\.github\.com$/,
      /^https:\/\/.*\.gitlab\.com$/,
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    maxAge: 86400, // 24 hours
  })
);

// Logging middleware
app.use(morgan('combined'));

// Request size limits for different routes
const standardSizeLimit = '1mb';
const webhookSizeLimit = '5mb';

// Rate limiting for API routes (not webhooks)
const apiRateLimit = WebhookSecurity.rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100, // Maximum 100 requests per 15 minutes per IP
  keyGenerator: (req) => `api:${req.ip || 'unknown'}`,
});

// Special handling for webhooks - must come before express.json()
app.use(
  '/webhooks/github',
  express.raw({
    type: 'application/json',
    limit: webhookSizeLimit,
  })
);

app.use(
  '/webhooks/gitlab',
  express.json({
    limit: webhookSizeLimit,
  })
);

// Standard JSON parsing for all other routes with size limit
app.use(
  express.json({
    limit: standardSizeLimit,
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: standardSizeLimit,
  })
);

// Routes with rate limiting for API endpoints
app.use('/api', apiRateLimit); // Apply rate limiting to all API routes
app.use('/api/health', healthRoutes); // Health endpoint - no auth required
app.use('/api/repos', bearerTokenAuth, reposRoutes); // Protected repository routes
app.use('/api/repos', bearerTokenAuth, analysesRoutes); // Protected repo-specific analysis routes (POST /api/repos/:id/analyses, GET /api/repos/:id/analyses)
app.use('/api/analyses', bearerTokenAuth, analysesRoutes); // Protected analysis detail routes (GET /api/analyses/:id)
app.use('/webhooks', githubWebhooksRoutes); // Mount GitHub webhook routes (not under /api for GitHub webhook compatibility)
app.use('/webhooks', gitlabWebhooksRoutes); // Mount GitLab webhook routes (not under /api for GitLab webhook compatibility)

// API routes placeholder
app.get(
  '/api',
  bearerTokenAuth,
  (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      message: 'AI Refactor Agent API',
      version: '1.0.0',
      endpoints: {
        health: '/api/health',
        repositories: {
          connect: 'POST /api/repos/connect',
          list: 'GET /api/repos',
          details: 'GET /api/repos/:id',
        },
        analyses: {
          create: 'POST /api/repos/:id/analyses',
          list: 'GET /api/repos/:id/analyses',
          details: 'GET /api/analyses/:id',
        },
        webhooks: {
          github: 'POST /webhooks/github',
          githubHealth: 'GET /webhooks/github/health',
          gitlab: 'POST /webhooks/gitlab',
          gitlabHealth: 'GET /webhooks/gitlab/health',
        },
        api: '/api',
      },
    });
  }
);

// 404 handler
app.use('*', (req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
  });
});

// Global error handler
app.use(
  (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
    console.error('Error:', err);

    res.status(500).json({
      error: 'Internal Server Error',
      message: isDevelopment ? err.message : 'Something went wrong',
      ...(isDevelopment && { stack: err.stack }),
      timestamp: new Date().toISOString(),
    });
  }
);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(
    `📊 Health check available at http://localhost:${PORT}/api/health`
  );
  console.log(
    `🪝 GitHub webhooks endpoint: http://localhost:${PORT}/webhooks/github`
  );
  console.log(
    `🪝 GitLab webhooks endpoint: http://localhost:${PORT}/webhooks/gitlab`
  );
  console.log(`🌍 Environment: ${config.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  process.exit(0);
});

export default app;
