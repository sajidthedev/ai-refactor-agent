import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

/**
 * Generic validation middleware factory
 */
export function validateRequest<
  TBody extends z.ZodTypeAny = z.ZodTypeAny,
  TQuery extends z.ZodTypeAny = z.ZodTypeAny,
  TParams extends z.ZodTypeAny = z.ZodTypeAny,
>(schema: { body?: TBody; query?: TQuery; params?: TParams }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Validate request body
      if (schema.body) {
        req.body = schema.body.parse(req.body);
      }

      // Validate query parameters
      if (schema.query) {
        req.query = schema.query.parse(req.query);
      }

      // Validate route parameters
      if (schema.params) {
        req.params = schema.params.parse(req.params);
      }

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));

        res.status(400).json({
          error: 'Validation failed',
          details: errors,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Pass other errors to global error handler
      next(error);
    }
  };
}

// Common validation schemas
export const commonSchemas = {
  // UUID validation
  uuid: z.string().uuid('Invalid UUID format'),

  // Pagination
  pagination: z.object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 1))
      .pipe(z.number().int().min(1).max(1000)),
    limit: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : 20))
      .pipe(z.number().int().min(1).max(100)),
  }),

  // Date range
  dateRange: z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  }),
};

// Repository route schemas
export const repoSchemas = {
  connect: z
    .object({
      provider: z.enum(['github', 'gitlab'], {
        errorMap: () => ({ message: 'Provider must be "github" or "gitlab"' }),
      }),
      repoUrl: z
        .string()
        .url('Invalid repository URL')
        .refine(
          (url) => url.includes('github.com') || url.includes('gitlab.com'),
          'URL must be from GitHub or GitLab'
        )
        .optional(),
      ids: z
        .array(z.string().min(1, 'Repository ID cannot be empty'))
        .min(1, 'At least one repository ID is required')
        .max(10, 'Cannot connect more than 10 repositories at once')
        .optional(),
      accessToken: z
        .string()
        .min(1, 'Access token cannot be empty')
        .max(500, 'Access token too long')
        .optional(),
    })
    .refine((data) => data.repoUrl || (data.ids && data.ids.length > 0), {
      message: 'Either repoUrl or ids must be provided',
      path: ['repoUrl', 'ids'],
    }),

  params: z.object({
    id: commonSchemas.uuid,
  }),
};

// Analysis route schemas
export const analysisSchemas = {
  create: z.object({
    commitSha: z
      .string()
      .regex(/^[a-f0-9]{40}$/, 'Invalid commit SHA format')
      .optional(),
    branch: z
      .string()
      .min(1, 'Branch name cannot be empty')
      .max(255, 'Branch name too long')
      .regex(/^[a-zA-Z0-9/_.-]+$/, 'Branch name contains invalid characters')
      .optional(),
    analysisType: z
      .enum(['full', 'incremental', 'diff'], {
        errorMap: () => ({
          message: 'Analysis type must be "full", "incremental", or "diff"',
        }),
      })
      .default('full'),
    options: z
      .object({
        includeTests: z.boolean().default(true),
        maxFiles: z.number().int().min(1).max(1000).default(100),
        excludePatterns: z
          .array(z.string().min(1))
          .max(20, 'Too many exclude patterns')
          .default([]),
      })
      .default({}),
  }),

  params: z.object({
    id: commonSchemas.uuid,
  }),

  repoParams: z.object({
    id: commonSchemas.uuid,
  }),

  listQuery: z.object({
    ...commonSchemas.pagination.shape,
    status: z
      .enum(['queued', 'running', 'completed', 'failed', 'cancelled'])
      .optional(),
    ...commonSchemas.dateRange.shape,
  }),

  applyDiff: z.object({
    suggestionId: commonSchemas.uuid,
    dryRun: z.boolean().default(true),
  }),
};

// Webhook schemas
export const webhookSchemas = {
  github: z.object({
    // GitHub webhook payload is validated by signature, not schema
    // This is a minimal validation for structure
  }),

  gitlab: z.object({
    // GitLab webhook payload validation
    object_kind: z.string().optional(),
    event_name: z.string().optional(),
  }),
};

// Health check schemas
export const healthSchemas = {
  query: z.object({
    detailed: z
      .string()
      .optional()
      .transform((val) => val === 'true')
      .pipe(z.boolean()),
  }),
};
