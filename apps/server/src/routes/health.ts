import { Router, Request, Response } from 'express';
import { validateRequest, healthSchemas } from '../middleware/validation';

const router = Router();

/**
 * Health check endpoint
 * GET /health
 * Returns a simple health status
 */
router.get('/', 
  validateRequest({ query: healthSchemas.query }),
  (req: Request, res: Response) => {
    const detailed = Boolean(req.query.detailed);
    
    if (detailed) {
      res.status(200).json({
        ok: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.version,
        environment: process.env.NODE_ENV || 'development',
      });
    } else {
      res.status(200).json({ ok: true });
    }
  }
);

// Alias for backward compatibility
router.get('/health', 
  validateRequest({ query: healthSchemas.query }),
  (req: Request, res: Response) => {
    const detailed = Boolean(req.query.detailed);
    
    if (detailed) {
      res.status(200).json({
        ok: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.version,
        environment: process.env.NODE_ENV || 'development',
      });
    } else {
      res.status(200).json({ ok: true });
    }
  }
);

export default router;