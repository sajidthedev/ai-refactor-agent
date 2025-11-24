import express from 'express';
import request from 'supertest';
import { WebhookSecurity } from '../../src/middleware/security';
import { validateRequest, repoSchemas } from '../../src/middleware/validation';
import crypto from 'crypto';

describe('Security Middleware', () => {
  describe('WebhookSecurity', () => {
    it('should verify GitHub signature correctly', () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret';
      const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
      
      const result = WebhookSecurity.verifyGitHubSignature(
        payload,
        `sha256=${signature}`,
        secret
      );
      
      expect(result).toBe(true);
    });

    it('should handle constant time comparison', () => {
      const result1 = WebhookSecurity.verifyGitHubSignature('test', 'sha256=invalid', 'secret');
      const result2 = WebhookSecurity.verifyGitHubSignature('test', 'sha256=different', 'secret');
      
      expect(result1).toBe(false);
      expect(result2).toBe(false);
    });

    it('should verify GitLab token correctly', () => {
      const token = 'test-token';
      const result = WebhookSecurity.verifyGitLabToken(token, token);
      expect(result).toBe(true);
      
      const invalidResult = WebhookSecurity.verifyGitLabToken(token, 'different-token');
      expect(invalidResult).toBe(false);
    });
  });

  describe('Rate Limiting', () => {
    it('should create rate limiting middleware', () => {
      const middleware = WebhookSecurity.rateLimit({
        windowMs: 15 * 60 * 1000,
        maxRequests: 100
      });
      expect(typeof middleware).toBe('function');
    });
  });

  describe('Request Size Validation', () => {
    it('should create request size validation middleware', () => {
      const middleware = WebhookSecurity.validateRequestSize(1024 * 1024); // 1MB
      expect(typeof middleware).toBe('function');
    });
  });

  describe('IP Allowlist', () => {
    it('should create IP allowlist middleware', () => {
      const middleware = WebhookSecurity.ipAllowlist(['192.168.1.1', '10.0.0.1']);
      expect(typeof middleware).toBe('function');
    });
  });
});

describe('Validation Middleware', () => {
  describe('Repository Schema Validation', () => {
    it('should validate repository connection schema', async () => {
      const app = express();
      app.use(express.json());
      
      app.post('/test', 
        validateRequest({ body: repoSchemas.connect }),
        (_req, res) => res.json({ success: true })
      );

      // Valid request
      const validPayload = {
        provider: 'github',
        repoUrl: 'https://github.com/owner/repo',
        accessToken: 'token123'
      };

      await request(app)
        .post('/test')
        .send(validPayload)
        .expect(200);

      // Invalid provider
      const invalidPayload = {
        provider: 'invalid',
        repoUrl: 'https://github.com/owner/repo'
      };

      await request(app)
        .post('/test')
        .send(invalidPayload)
        .expect(400);
    });

    it('should validate UUID parameters', async () => {
      const app = express();
      app.use(express.json());
      
      app.get('/test/:id', 
        validateRequest({ params: repoSchemas.params }),
        (_req, res) => res.json({ success: true })
      );

      // Valid UUID
      const validUuid = '123e4567-e89b-12d3-a456-426614174000';
      await request(app)
        .get(`/test/${validUuid}`)
        .expect(200);

      // Invalid UUID
      await request(app)
        .get('/test/invalid-uuid')
        .expect(400);
    });
  });

  describe('Error Handling', () => {
    it('should return structured validation errors', async () => {
      const app = express();
      app.use(express.json());
      
      app.post('/test', 
        validateRequest({ body: repoSchemas.connect }),
        (_req, res) => res.json({ success: true })
      );

      const response = await request(app)
        .post('/test')
        .send({ provider: 'invalid' })
        .expect(400);

      expect(response.body).toMatchObject({
        error: 'Validation failed',
        details: expect.any(Array),
        timestamp: expect.any(String)
      });
    });
  });
});

describe('Security Headers', () => {
  it('should be configured with helmet', () => {
    // This test ensures helmet types are available
    const helmet = require('helmet');
    expect(typeof helmet).toBe('function');
    expect(typeof helmet.contentSecurityPolicy).toBe('function');
    expect(typeof helmet.hsts).toBe('function');
  });
});