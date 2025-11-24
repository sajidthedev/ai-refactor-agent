import express from 'express';
import request from 'supertest';
import analysesRoutes from '../../src/routes/analyses';

// Mock dependencies
jest.mock('../../src/database', () => ({
  prisma: {
    analysis: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock('../../src/utils/diff', () => ({
  validateDiff: jest.fn(),
  applyUnifiedDiff: jest.fn(),
  previewDiff: jest.fn(),
}));

describe('POST /analyses/:id/apply-diff', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/analyses', analysesRoutes);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should return 404 if analysis is not found', async () => {
    const { prisma } = require('../../src/database');
    prisma.analysis.findUnique.mockResolvedValue(null);

    const response = await request(app)
      .post('/analyses/123e4567-e89b-12d3-a456-426614174000/apply-diff')
      .send({
        suggestionId: '456e7890-e89b-12d3-a456-426614174000',
      });

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('Analysis not found');
  });

  it('should return 404 if suggestion is not found', async () => {
    const { prisma } = require('../../src/database');
    prisma.analysis.findUnique.mockResolvedValue({
      id: '123e4567-e89b-12d3-a456-426614174000',
      repositoryId: 'repo-id',
      commitSha: 'abc123',
      status: 'completed',
      repository: {
        provider: 'github',
        name: 'owner/repo',
      },
      suggestions: [], // Empty array - no suggestions found
    });

    const response = await request(app)
      .post('/analyses/123e4567-e89b-12d3-a456-426614174000/apply-diff')
      .send({
        suggestionId: '456e7890-e89b-12d3-a456-426614174000',
      });

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('Suggestion not found');
  });

  it('should return 400 if diff is invalid', async () => {
    const { prisma } = require('../../src/database');
    const { validateDiff } = require('../../src/utils/diff');

    prisma.analysis.findUnique.mockResolvedValue({
      id: '123e4567-e89b-12d3-a456-426614174000',
      repositoryId: 'repo-id',
      commitSha: 'abc123',
      status: 'completed',
      repository: {
        provider: 'github',
        name: 'owner/repo',
      },
      suggestions: [
        {
          id: '456e7890-e89b-12d3-a456-426614174000',
          filePath: 'src/test.js',
          title: 'Test suggestion',
          description: 'Test description',
          diff: 'invalid-diff-content',
        },
      ],
    });

    validateDiff.mockReturnValue({
      valid: false,
      error: 'Invalid diff format',
    });

    const response = await request(app)
      .post('/analyses/123e4567-e89b-12d3-a456-426614174000/apply-diff')
      .send({
        suggestionId: '456e7890-e89b-12d3-a456-426614174000',
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('Invalid diff format');
  });

  it('should successfully apply diff and return patched content', async () => {
    const { prisma } = require('../../src/database');
    const {
      validateDiff,
      applyUnifiedDiff,
      previewDiff,
    } = require('../../src/utils/diff');

    const mockAnalysis = {
      id: '123e4567-e89b-12d3-a456-426614174000',
      repositoryId: 'repo-id',
      commitSha: 'abc123',
      status: 'completed',
      repository: {
        provider: 'github',
        name: 'owner/repo',
      },
      suggestions: [
        {
          id: '456e7890-e89b-12d3-a456-426614174000',
          filePath: 'src/test.js',
          title: 'Add JSDoc comments',
          description: 'Add documentation to function',
          diff: `--- a/src/test.js
+++ b/src/test.js
@@ -1,3 +1,6 @@
+/**
+ * Test function
+ */
 function test() {
   console.log('test');
 }`,
        },
      ],
    };

    const mockDiffResult = {
      success: true,
      result: `/**
 * Test function
 */
function test() {
  console.log('test');
}`,
    };

    const mockPreview = {
      hunks: [
        {
          oldStart: 1,
          oldLines: 3,
          newStart: 1,
          newLines: 6,
          lines: [
            { type: 'add', content: '/**', lineNumber: 1 },
            { type: 'add', content: ' * Test function', lineNumber: 2 },
            { type: 'add', content: ' */', lineNumber: 3 },
            { type: 'context', content: 'function test() {', lineNumber: 4 },
            {
              type: 'context',
              content: "  console.log('test');",
              lineNumber: 5,
            },
            { type: 'context', content: '}', lineNumber: 6 },
          ],
        },
      ],
    };

    prisma.analysis.findUnique.mockResolvedValue(mockAnalysis);
    validateDiff.mockReturnValue({ valid: true });
    applyUnifiedDiff.mockReturnValue(mockDiffResult);
    previewDiff.mockReturnValue(mockPreview);

    const response = await request(app)
      .post('/analyses/123e4567-e89b-12d3-a456-426614174000/apply-diff')
      .send({
        suggestionId: '456e7890-e89b-12d3-a456-426614174000',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.suggestion).toMatchObject({
      id: '456e7890-e89b-12d3-a456-426614174000',
      filePath: 'src/test.js',
      title: 'Add JSDoc comments',
      description: 'Add documentation to function',
    });
    expect(response.body.originalContent).toContain('// File: src/test.js');
    expect(response.body.patchedContent).toContain('Test function');
    expect(response.body.diff).toBeDefined();
    expect(response.body.preview).toBeDefined();
    expect(response.body.preview.hunks).toHaveLength(1);
  });

  it('should handle GitLab repositories', async () => {
    const { prisma } = require('../../src/database');
    const {
      validateDiff,
      applyUnifiedDiff,
      previewDiff,
    } = require('../../src/utils/diff');

    prisma.analysis.findUnique.mockResolvedValue({
      id: '123e4567-e89b-12d3-a456-426614174000',
      repositoryId: 'repo-id',
      commitSha: 'abc123',
      status: 'completed',
      repository: {
        provider: 'gitlab',
        name: 'group/project',
      },
      suggestions: [
        {
          id: '456e7890-e89b-12d3-a456-426614174000',
          filePath: 'src/test.js',
          title: 'Test suggestion',
          description: 'Test description',
          diff: 'mock-diff',
        },
      ],
    });

    validateDiff.mockReturnValue({ valid: true });
    applyUnifiedDiff.mockReturnValue({
      success: true,
      result: 'patched content',
    });
    previewDiff.mockReturnValue({ hunks: [] });

    const response = await request(app)
      .post('/analyses/123e4567-e89b-12d3-a456-426614174000/apply-diff')
      .send({
        suggestionId: '456e7890-e89b-12d3-a456-426614174000',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.originalContent).toContain('Provider: gitlab');
  });
});
