import * as crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';

/**
 * Enhanced webhook signature verification with constant-time comparison
 */
export class WebhookSecurity {
  /**
   * Verify GitHub webhook signature using HMAC-SHA256
   */
  static verifyGitHubSignature(
    payload: string,
    signature: string,
    secret: string
  ): boolean {
    if (!signature || !secret) {
      return false;
    }

    try {
      // GitHub sends signature as 'sha256=<hash>'
      const expectedSignature = signature.replace('sha256=', '');

      // Calculate the expected signature
      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(payload, 'utf8');
      const calculatedSignature = hmac.digest('hex');

      // Use constant-time comparison to prevent timing attacks
      return this.constantTimeCompare(
        Buffer.from(expectedSignature, 'hex'),
        Buffer.from(calculatedSignature, 'hex')
      );
    } catch (error) {
      console.error('Error verifying GitHub signature:', error);
      return false;
    }
  }

  /**
   * Verify GitLab webhook signature using HMAC-SHA256
   * GitLab can optionally send X-Gitlab-Token or use secret token for HMAC
   */
  static verifyGitLabSignature(
    payload: string,
    token: string | undefined,
    secret: string | undefined
  ): boolean {
    // If no secret is configured, fall back to simple token comparison
    if (!secret && token) {
      return this.verifyGitLabToken(token, secret || '');
    }

    // If secret is configured, verify HMAC signature
    if (secret && token) {
      try {
        // Calculate expected signature
        const hmac = crypto.createHmac('sha256', secret);
        hmac.update(payload, 'utf8');
        const calculatedSignature = hmac.digest('hex');

        // GitLab sends token directly (not prefixed)
        return this.constantTimeCompare(
          Buffer.from(token, 'hex'),
          Buffer.from(calculatedSignature, 'hex')
        );
      } catch (error) {
        console.error('Error verifying GitLab HMAC signature:', error);
        return false;
      }
    }

    return false;
  }

  /**
   * Verify GitLab webhook token (simple token-based auth)
   */
  static verifyGitLabToken(
    receivedToken: string,
    expectedToken: string
  ): boolean {
    if (!receivedToken || !expectedToken) {
      return false;
    }

    // Use constant-time comparison to prevent timing attacks
    return this.constantTimeCompare(
      Buffer.from(receivedToken, 'utf8'),
      Buffer.from(expectedToken, 'utf8')
    );
  }

  /**
   * Constant-time comparison to prevent timing attacks
   */
  static constantTimeCompare(a: Buffer, b: Buffer): boolean {
    if (a.length !== b.length) {
      return false;
    }

    try {
      return crypto.timingSafeEqual(a, b);
    } catch (error) {
      // If buffers have different lengths, crypto.timingSafeEqual will throw
      return false;
    }
  }

  /**
   * Rate limiting helper - simple in-memory implementation
   * For production, consider using Redis-based rate limiting
   */
  private static rateLimitStore = new Map<
    string,
    { count: number; resetTime: number }
  >();

  /**
   * Simple rate limiting middleware
   */
  static rateLimit(options: {
    windowMs: number;
    maxRequests: number;
    keyGenerator?: (req: Request) => string;
  }) {
    const {
      windowMs,
      maxRequests,
      keyGenerator = (req) => req.ip || 'unknown',
    } = options;

    return (req: Request, res: Response, next: NextFunction): void => {
      const key = keyGenerator(req);
      const now = Date.now();
      const windowStart = now - windowMs;

      // Clean up old entries
      for (const [k, v] of this.rateLimitStore.entries()) {
        if (v.resetTime < windowStart) {
          this.rateLimitStore.delete(k);
        }
      }

      // Get or create rate limit entry
      let entry = this.rateLimitStore.get(key);
      if (!entry || entry.resetTime < windowStart) {
        entry = { count: 0, resetTime: now + windowMs };
        this.rateLimitStore.set(key, entry);
      }

      // Check rate limit
      if (entry.count >= maxRequests) {
        res.status(429).json({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded',
          retryAfter: Math.ceil((entry.resetTime - now) / 1000),
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Increment counter
      entry.count++;

      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': maxRequests.toString(),
        'X-RateLimit-Remaining': (maxRequests - entry.count).toString(),
        'X-RateLimit-Reset': Math.ceil(entry.resetTime / 1000).toString(),
      });

      next();
    };
  }

  /**
   * IP allowlist middleware for webhooks
   * Note: For production, consider using a proper CIDR library for IP range validation
   */
  static ipAllowlist(allowedIPs: string[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const clientIP = req.ip || req.connection.remoteAddress || 'unknown';

      // For development, allow localhost
      const developmentIPs = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
      const allAllowedIPs = [...allowedIPs, ...developmentIPs];

      // Simple IP check (for CIDR ranges, you'd need a proper library like 'ip-range-check')
      const isAllowed = allAllowedIPs.some((allowedIP) => {
        // For now, just exact match. In production, implement CIDR matching
        return clientIP === allowedIP || clientIP.includes(allowedIP);
      });

      if (!isAllowed) {
        console.warn(`⚠️ Blocked request from unauthorized IP: ${clientIP}`);
        res.status(403).json({
          error: 'Forbidden',
          message: 'IP address not allowed',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      next();
    };
  }

  /**
   * Request size validation middleware
   */
  static validateRequestSize(maxSizeBytes: number) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const contentLength = req.get('Content-Length');

      if (contentLength && parseInt(contentLength, 10) > maxSizeBytes) {
        res.status(413).json({
          error: 'Payload Too Large',
          message: `Request size exceeds maximum allowed size of ${maxSizeBytes} bytes`,
          maxSize: maxSizeBytes,
          receivedSize: parseInt(contentLength, 10),
          timestamp: new Date().toISOString(),
        });
        return;
      }

      next();
    };
  }
}

/**
 * Security middleware factory for webhooks
 */
export function createWebhookSecurityMiddleware(provider: 'github' | 'gitlab') {
  return [
    // Rate limiting for webhooks
    WebhookSecurity.rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 100, // Maximum 100 webhooks per 15 minutes per IP
      keyGenerator: (req) => `webhook:${provider}:${req.ip || 'unknown'}`,
    }),

    // Request size validation
    WebhookSecurity.validateRequestSize(5 * 1024 * 1024), // 5MB max for webhooks

    // IP allowlist (GitHub/GitLab webhook IPs - simplified for demo)
    provider === 'github'
      ? WebhookSecurity.ipAllowlist([
          // For production, use actual GitHub webhook IP ranges
          // These are examples - check GitHub's webhook documentation for current IPs
          '192.30.252',
          '185.199.108',
          '140.82.112',
        ])
      : WebhookSecurity.ipAllowlist([
          // For production, use actual GitLab webhook IP ranges
          // These are examples - check GitLab's webhook documentation for current IPs
          '35.231.145',
          '35.243.134',
        ]),
  ];
}
