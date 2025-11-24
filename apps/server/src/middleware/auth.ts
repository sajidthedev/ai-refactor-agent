import { Request, Response, NextFunction } from 'express';
import { config } from '../env';

export interface AuthenticatedRequest extends Request {
  isAuthenticated?: boolean;
}

/**
 * Bearer token authentication middleware
 * Validates the Authorization header against the SIGNING_SECRET
 */
export const bearerTokenAuth = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authorization header is required',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authorization header must start with "Bearer "',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  const token = authHeader.substring(7); // Remove "Bearer " prefix

  if (!token) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Bearer token is required',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Validate token against SIGNING_SECRET
  if (token !== config.SIGNING_SECRET) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid bearer token',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Mark request as authenticated
  req.isAuthenticated = true;
  next();
};

/**
 * Optional auth middleware that doesn't fail if no token is provided
 * Useful for endpoints that have both public and private functionality
 */
export const optionalAuth = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.isAuthenticated = false;
    next();
    return;
  }

  const token = authHeader.substring(7);

  if (token === config.SIGNING_SECRET) {
    req.isAuthenticated = true;
  } else {
    req.isAuthenticated = false;
  }

  next();
};

/**
 * Middleware to check if request is authenticated (for use after optionalAuth)
 */
export const requireAuth = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.isAuthenticated) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication required for this endpoint',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  next();
};
