import { Request, Response, Router } from 'express';
import { prisma } from '../database';
import { repoSchemas, validateRequest } from '../middleware/validation';
import { GitHubRepository, GitHubService } from '../services/github-simple';
import GitLabService, { GitLabRepository } from '../services/gitlab-simple';

const router = Router();

// Types for request/response
interface ConnectRepoRequest {
  provider: 'github' | 'gitlab';
  repoUrl?: string;
  ids?: string[];
  accessToken?: string;
}

interface ConnectRepoResponse {
  success: boolean;
  repository?: {
    id: string;
    name: string;
    provider: string;
    externalId: string;
  };
  error?: string;
}

interface ListReposResponse {
  repositories: Array<{
    id: string;
    name: string;
    provider: string;
    externalId: string;
    defaultBranch: string;
    createdAt: string;
    updatedAt: string;
    analysesCount: number;
  }>;
  total: number;
}

interface RepoDetailsResponse {
  id: string;
  name: string;
  provider: string;
  externalId: string;
  defaultBranch: string;
  createdAt: string;
  updatedAt: string;
  analyses: Array<{
    id: string;
    commitSha: string;
    status: string;
    summary?: string;
    createdAt: string;
  }>;
}

/**
 * POST /repos/connect
 * Save repository and validate access
 */
router.post(
  '/connect',
  validateRequest({ body: repoSchemas.connect }),
  async (
    req: Request<{}, ConnectRepoResponse, ConnectRepoRequest>,
    res: Response<ConnectRepoResponse>
  ) => {
    try {
      const { provider, repoUrl, ids, accessToken } = req.body;

      // Request is already validated by middleware, so we can proceed directly

      // Handle repository URL parsing or direct ID usage
      let repositoryData: {
        name: string;
        externalId: string;
        defaultBranch: string;
      } | null = null;

      if (provider === 'github') {
        repositoryData = await validateAndFetchGitHubRepo(
          repoUrl,
          ids,
          accessToken
        );
      } else if (provider === 'gitlab') {
        repositoryData = await validateAndFetchGitLabRepo(
          repoUrl,
          ids,
          accessToken
        );
      }

      if (!repositoryData) {
        return res.status(400).json({
          success: false,
          error: 'Failed to validate repository or access denied',
        });
      }

      // Check if repository already exists
      const existingRepo = await prisma.repository.findUnique({
        where: {
          provider_externalId: {
            provider,
            externalId: repositoryData.externalId,
          },
        },
      });

      if (existingRepo) {
        return res.status(200).json({
          success: true,
          repository: {
            id: existingRepo.id,
            name: existingRepo.name,
            provider: existingRepo.provider,
            externalId: existingRepo.externalId,
          },
        });
      }

      // Create new repository record
      const newRepo = await prisma.repository.create({
        data: {
          provider,
          externalId: repositoryData.externalId,
          name: repositoryData.name,
          defaultBranch: repositoryData.defaultBranch,
          accessToken: accessToken || null,
        },
      });

      return res.status(201).json({
        success: true,
        repository: {
          id: newRepo.id,
          name: newRepo.name,
          provider: newRepo.provider,
          externalId: newRepo.externalId,
        },
      });
    } catch (error) {
      console.error('Error connecting repository:', error);
      return res.status(500).json({
        success: false,
        error: 'Internal server error while connecting repository',
      });
    }
  }
);

/**
 * GET /repos
 * List all connected repositories
 */
router.get('/', async (_req: Request, res: Response<ListReposResponse>) => {
  try {
    const repositories = await prisma.repository.findMany({
      include: {
        _count: {
          select: {
            analyses: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const response: ListReposResponse = {
      repositories: repositories.map((repo) => ({
        id: repo.id,
        name: repo.name,
        provider: repo.provider,
        externalId: repo.externalId,
        defaultBranch: repo.defaultBranch,
        createdAt: repo.createdAt.toISOString(),
        updatedAt: repo.updatedAt.toISOString(),
        analysesCount: repo._count.analyses,
      })),
      total: repositories.length,
    };

    res.status(200).json(response);
  } catch (error) {
    console.error('Error listing repositories:', error);
    res.status(500).json({
      repositories: [],
      total: 0,
    });
  }
});

/**
 * GET /repos/:id
 * Fetch repository details with analyses
 */
router.get(
  '/:id',
  validateRequest({ params: repoSchemas.params }),
  async (req: Request<{ id: string }>, res: Response<RepoDetailsResponse>) => {
    try {
      const { id } = req.params;

      const repository = await prisma.repository.findUnique({
        where: { id },
        include: {
          analyses: {
            orderBy: {
              createdAt: 'desc',
            },
            take: 20, // Limit to recent analyses
          },
        },
      });

      if (!repository) {
        return res.status(404).json({
          error: 'Repository not found',
        } as any);
      }

      const response: RepoDetailsResponse = {
        id: repository.id,
        name: repository.name,
        provider: repository.provider,
        externalId: repository.externalId,
        defaultBranch: repository.defaultBranch,
        createdAt: repository.createdAt.toISOString(),
        updatedAt: repository.updatedAt.toISOString(),
        analyses: repository.analyses.map((analysis) => ({
          id: analysis.id,
          commitSha: analysis.commitSha,
          status: analysis.status,
          ...(analysis.summary && { summary: analysis.summary }),
          createdAt: analysis.createdAt.toISOString(),
        })),
      };

      return res.status(200).json(response);
    } catch (error) {
      console.error('Error fetching repository details:', error);
      return res.status(500).json({
        error: 'Internal server error while fetching repository details',
      } as any);
    }
  }
);

/**
 * Validate and fetch GitHub repository information
 */
async function validateAndFetchGitHubRepo(
  repoUrl?: string,
  ids?: string[],
  accessToken?: string
): Promise<{ name: string; externalId: string; defaultBranch: string } | null> {
  try {
    let repoData: GitHubRepository | null = null;

    if (repoUrl) {
      // Parse repository URL (e.g., "https://github.com/owner/repo")
      const urlMatch = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (!urlMatch) {
        throw new Error('Invalid GitHub repository URL');
      }

      const [, owner, repo] = urlMatch;
      if (!owner || !repo) {
        throw new Error('Invalid GitHub repository URL format');
      }
      repoData = await GitHubService.getRepository(owner, repo);
    } else if (ids && ids.length > 0) {
      // Use provided repository ID
      const idStr = ids[0];
      if (!idStr) {
        throw new Error('Invalid repository ID');
      }
      repoData = await GitHubService.getRepositoryById(parseInt(idStr));
    }

    if (!repoData) {
      return null;
    }

    // Validate access by attempting to fetch repository details
    const hasAccess = await GitHubService.validateRepositoryAccess(
      repoData.fullName
    );
    if (!hasAccess) {
      return null;
    }

    // Use access token if provided (for future use)
    if (accessToken) {
      console.log('Access token provided for GitHub repository access');
    }

    return {
      name: repoData.fullName,
      externalId: repoData.id.toString(),
      defaultBranch: repoData.defaultBranch,
    };
  } catch (error) {
    console.error('GitHub repository validation error:', error);
    return null;
  }
}

/**
 * Validate and fetch GitLab repository information
 */
async function validateAndFetchGitLabRepo(
  repoUrl?: string,
  ids?: string[],
  accessToken?: string
): Promise<{ name: string; externalId: string; defaultBranch: string } | null> {
  try {
    let repoData: GitLabRepository | null = null;

    if (repoUrl) {
      // Parse repository URL (e.g., "https://gitlab.com/owner/repo")
      const urlMatch = repoUrl.match(/gitlab\.com\/([^/]+\/[^/]+)/);
      if (!urlMatch) {
        throw new Error('Invalid GitLab repository URL');
      }

      const [, projectPath] = urlMatch;
      if (!projectPath) {
        throw new Error('Invalid GitLab repository URL format');
      }
      repoData = await GitLabService.getProjectByPath(projectPath);
    } else if (ids && ids.length > 0) {
      // Use provided repository ID
      const idStr = ids[0];
      if (!idStr) {
        throw new Error('Invalid project ID');
      }
      repoData = await GitLabService.getProject(parseInt(idStr));
    }

    if (!repoData) {
      return null;
    }

    // Validate access by attempting to fetch project details
    const hasAccess = await GitLabService.validateProjectAccess(repoData.id);
    if (!hasAccess) {
      return null;
    }

    // Use access token if provided (for future use)
    if (accessToken) {
      console.log('Access token provided for GitLab repository access');
    }

    return {
      name: repoData.pathWithNamespace,
      externalId: repoData.id.toString(),
      defaultBranch: repoData.defaultBranch,
    };
  } catch (error) {
    console.error('GitLab repository validation error:', error);
    return null;
  }
}

export default router;
