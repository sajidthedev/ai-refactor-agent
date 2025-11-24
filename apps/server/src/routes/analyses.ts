import { Request, Response, Router } from 'express';
import { prisma } from '../database';
import { addAnalysisJob, AnalysisJobData } from '../jobs/queue';
import { analysisSchemas, validateRequest } from '../middleware/validation';
import { applyUnifiedDiff, previewDiff, validateDiff } from '../utils/diff';

const router = Router();

// Type definitions for request/response bodies
interface CreateAnalysisRequest {
  commitSha?: string;
}

interface CreateAnalysisResponse {
  success: boolean;
  analysis?: {
    id: string;
    repositoryId: string;
    commitSha: string;
    status: string;
    createdAt: string;
  };
  error?: string;
}

interface ListAnalysesResponse {
  analyses: Array<{
    id: string;
    commitSha: string;
    status: string;
    summary?: string;
    createdAt: string;
    updatedAt: string;
    suggestionsCount: number;
    docArtifactsCount: number;
  }>;
}

interface AnalysisDetailResponse {
  analysis: {
    id: string;
    repositoryId: string;
    commitSha: string;
    status: string;
    summary?: string;
    createdAt: string;
    updatedAt: string;
    repository: {
      id: string;
      name: string;
      provider: string;
      defaultBranch: string;
    };
    suggestions: Array<{
      id: string;
      filePath: string;
      startLine: number;
      endLine: number;
      kind: string;
      title: string;
      description: string;
      diff: string;
      severity: string;
    }>;
    docArtifacts: Array<{
      id: string;
      filePath: string;
      format: string;
      content: string;
    }>;
  };
}

interface ErrorResponse {
  error: string;
}

interface ApplyDiffRequest {
  suggestionId: string;
  dryRun?: boolean;
}

interface ApplyDiffResponse {
  success: boolean;
  suggestion?: {
    id: string;
    filePath: string;
    title: string;
    description: string;
  };
  originalContent?: string;
  patchedContent?: string;
  diff?: string;
  preview?: {
    hunks: Array<{
      oldStart: number;
      oldLines: number;
      newStart: number;
      newLines: number;
      lines: Array<{
        type: 'context' | 'add' | 'remove';
        content: string;
        lineNumber?: number;
      }>;
    }>;
  };
  error?: string;
}

/**
 * POST /repos/:id/analyses
 * Create a new analysis for a repository
 */
router.post(
  '/:id/analyses',
  validateRequest({
    params: analysisSchemas.repoParams,
    body: analysisSchemas.create,
  }),
  async (
    req: Request<{ id: string }, CreateAnalysisResponse, CreateAnalysisRequest>,
    res: Response<CreateAnalysisResponse>
  ) => {
    try {
      const repositoryId = req.params.id;
      const { commitSha } = req.body;

      // Validate repository exists
      const repository = await prisma.repository.findUnique({
        where: { id: repositoryId },
      });

      if (!repository) {
        return res.status(404).json({
          success: false,
          error: 'Repository not found',
        });
      }

      // Use provided commitSha or default to HEAD
      const analysisCommitSha = commitSha || 'HEAD';

      // Check if analysis already exists for this commit
      const existingAnalysis = await prisma.analysis.findFirst({
        where: {
          repositoryId,
          commitSha: analysisCommitSha,
        },
      });

      if (existingAnalysis) {
        return res.status(409).json({
          success: false,
          error: 'Analysis already exists for this commit',
          analysis: {
            id: existingAnalysis.id,
            repositoryId: existingAnalysis.repositoryId,
            commitSha: existingAnalysis.commitSha,
            status: existingAnalysis.status,
            createdAt: existingAnalysis.createdAt.toISOString(),
          },
        });
      }

      // Create new analysis record
      const analysis = await prisma.analysis.create({
        data: {
          repositoryId,
          commitSha: analysisCommitSha,
          status: 'queued',
        },
      });

      // Enqueue analysis job
      const jobPayload: AnalysisJobData = {
        repositoryId,
        commitSha: analysisCommitSha,
        branch: repository.defaultBranch,
        analysisType: 'full',
      };

      await addAnalysisJob(jobPayload, {
        priority: 1,
        jobId: `analysis-${analysis.id}`,
      });

      return res.status(201).json({
        success: true,
        analysis: {
          id: analysis.id,
          repositoryId: analysis.repositoryId,
          commitSha: analysis.commitSha,
          status: analysis.status,
          createdAt: analysis.createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Error creating analysis:', error);
      return res.status(500).json({
        success: false,
        error: 'Internal server error while creating analysis',
      });
    }
  }
);

/**
 * GET /repos/:id/analyses
 * List all analyses for a repository
 */
router.get(
  '/:id/analyses',
  validateRequest({
    params: analysisSchemas.repoParams,
    query: analysisSchemas.listQuery,
  }),
  async (req: Request<{ id: string }>, res: Response<ListAnalysesResponse>) => {
    try {
      const repositoryId = req.params.id;

      // Validate repository exists
      const repository = await prisma.repository.findUnique({
        where: { id: repositoryId },
      });

      if (!repository) {
        return res.status(404).json({
          error: 'Repository not found',
        } as any);
      }

      // Fetch analyses with counts
      const analyses = await prisma.analysis.findMany({
        where: { repositoryId },
        include: {
          _count: {
            select: {
              suggestions: true,
              docArtifacts: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const response: ListAnalysesResponse = {
        analyses: analyses.map((analysis) => ({
          id: analysis.id,
          commitSha: analysis.commitSha,
          status: analysis.status,
          ...(analysis.summary && { summary: analysis.summary }),
          createdAt: analysis.createdAt.toISOString(),
          updatedAt: analysis.updatedAt.toISOString(),
          suggestionsCount: analysis._count.suggestions,
          docArtifactsCount: analysis._count.docArtifacts,
        })),
      };

      return res.status(200).json(response);
    } catch (error) {
      console.error('Error fetching analyses:', error);
      return res.status(500).json({
        error: 'Internal server error while fetching analyses',
      } as any);
    }
  }
);

/**
 * GET /analyses/:id
 * Get detailed analysis information with suggestions and doc artifacts
 */
router.get(
  '/:id',
  validateRequest({ params: analysisSchemas.params }),
  async (
    req: Request<{ id: string }>,
    res: Response<AnalysisDetailResponse | ErrorResponse>
  ) => {
    try {
      const analysisId = req.params.id;

      // Fetch analysis with all related data
      const analysis = await prisma.analysis.findUnique({
        where: { id: analysisId },
        include: {
          repository: {
            select: {
              id: true,
              name: true,
              provider: true,
              defaultBranch: true,
            },
          },
          suggestions: {
            orderBy: [
              { severity: 'desc' },
              { filePath: 'asc' },
              { startLine: 'asc' },
            ],
          },
          docArtifacts: {
            orderBy: [{ filePath: 'asc' }, { format: 'asc' }],
          },
        },
      });

      if (!analysis) {
        return res.status(404).json({
          error: 'Analysis not found',
        });
      }

      const response: AnalysisDetailResponse = {
        analysis: {
          id: analysis.id,
          repositoryId: analysis.repositoryId,
          commitSha: analysis.commitSha,
          status: analysis.status,
          ...(analysis.summary && { summary: analysis.summary }),
          createdAt: analysis.createdAt.toISOString(),
          updatedAt: analysis.updatedAt.toISOString(),
          repository: analysis.repository,
          suggestions: analysis.suggestions.map((suggestion) => ({
            id: suggestion.id,
            filePath: suggestion.filePath,
            startLine: suggestion.startLine,
            endLine: suggestion.endLine,
            kind: suggestion.kind,
            title: suggestion.title,
            description: suggestion.description,
            diff: suggestion.diff,
            severity: suggestion.severity,
          })),
          docArtifacts: analysis.docArtifacts.map((artifact) => ({
            id: artifact.id,
            filePath: artifact.filePath,
            format: artifact.format,
            content: artifact.content,
          })),
        },
      };

      return res.status(200).json(response);
    } catch (error) {
      console.error('Error fetching analysis details:', error);
      return res.status(500).json({
        error: 'Internal server error while fetching analysis details',
      });
    }
  }
);

/**
 * POST /analyses/:id/apply-diff
 * Apply a diff from a suggestion in dry-run mode and return the patched content
 */
router.post(
  '/:id/apply-diff',
  validateRequest({
    params: analysisSchemas.params,
    body: analysisSchemas.applyDiff,
  }),
  async (
    req: Request<{ id: string }, ApplyDiffResponse, ApplyDiffRequest>,
    res: Response<ApplyDiffResponse>
  ) => {
    try {
      const analysisId = req.params.id;
      const { suggestionId } = req.body;

      // Find the analysis and verify it exists
      const analysis = await prisma.analysis.findUnique({
        where: { id: analysisId },
        include: {
          repository: true,
          suggestions: {
            where: { id: suggestionId },
          },
        },
      });

      if (!analysis) {
        return res.status(404).json({
          success: false,
          error: 'Analysis not found',
        });
      }

      if (analysis.suggestions.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Suggestion not found in this analysis',
        });
      }

      const suggestion = analysis.suggestions[0];
      if (!suggestion) {
        return res.status(404).json({
          success: false,
          error: 'Suggestion not found',
        });
      }

      // Validate the diff format
      const diffValidation = validateDiff(suggestion.diff);
      if (!diffValidation.valid) {
        return res.status(400).json({
          success: false,
          error: `Invalid diff format: ${diffValidation.error}`,
        });
      }

      // For now, we'll simulate file content since we need repository access
      // In a real implementation, you'd fetch the actual file content from the repository
      let originalContent: string;

      try {
        if (analysis.repository.provider === 'github') {
          // Use repository name which should be in format "owner/repo"
          const repoName = analysis.repository.name;

          if (!repoName.includes('/')) {
            throw new Error('Invalid GitHub repository name format');
          }

          // We need the installation ID to fetch content
          // For now, we'll return a placeholder response
          originalContent = `// File: ${suggestion.filePath}
// This is a placeholder for the original file content
// In a real implementation, this would be fetched from the repository
// at commit ${analysis.commitSha}

// Example content that would be fetched from the repository
console.log('Original content would be here');`;
        } else {
          // For other providers or as fallback
          originalContent = `// File: ${suggestion.filePath}
// Original content placeholder
// Provider: ${analysis.repository.provider}`;
        }
      } catch (error) {
        return res.status(500).json({
          success: false,
          error: `Failed to fetch original file content: ${error instanceof Error ? error.message : 'Unknown error'}`,
        });
      }

      // Apply the diff to the original content
      const diffResult = applyUnifiedDiff(originalContent, suggestion.diff);

      if (!diffResult.success || !diffResult.result) {
        return res.status(400).json({
          success: false,
          error: `Failed to apply diff: ${diffResult.error}`,
          suggestion: {
            id: suggestion.id,
            filePath: suggestion.filePath,
            title: suggestion.title,
            description: suggestion.description,
          },
          originalContent,
          diff: suggestion.diff,
        });
      }

      // Create a preview of the changes
      const preview = previewDiff(originalContent, suggestion.diff);

      // Return the result (always dry-run for now)
      return res.status(200).json({
        success: true,
        suggestion: {
          id: suggestion.id,
          filePath: suggestion.filePath,
          title: suggestion.title,
          description: suggestion.description,
        },
        originalContent,
        patchedContent: diffResult.result,
        diff: suggestion.diff,
        preview: {
          hunks: preview.hunks,
        },
      });
    } catch (error) {
      console.error('Error applying diff:', error);
      return res.status(500).json({
        success: false,
        error: 'Internal server error while applying diff',
      });
    }
  }
);

export default router;
