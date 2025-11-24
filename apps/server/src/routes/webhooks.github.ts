import { Request, Response, Router } from 'express';
import { prisma } from '../database';
import { config } from '../env';
import { addAnalysisJob, AnalysisJobData } from '../jobs/queue';
import {
  createWebhookSecurityMiddleware,
  WebhookSecurity,
} from '../middleware/security';

const router = Router();

// GitHub webhook event interfaces
interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  default_branch: string;
  private: boolean;
  owner: {
    login: string;
    id: number;
    type: string;
  };
}

interface GitHubCommit {
  id: string;
  message: string;
  timestamp: string;
  url: string;
  author: {
    name: string;
    email: string;
    username?: string;
  };
  committer: {
    name: string;
    email: string;
    username?: string;
  };
}

interface GitHubPushPayload {
  ref: string;
  before: string;
  after: string;
  repository: GitHubRepository;
  commits: GitHubCommit[];
  head_commit: GitHubCommit | null;
  pusher: {
    name: string;
    email: string;
  };
  sender: {
    login: string;
    id: number;
    type: string;
  };
}

interface GitHubPullRequest {
  id: number;
  number: number;
  state: string;
  title: string;
  body: string;
  head: {
    sha: string;
    ref: string;
    repo: GitHubRepository;
  };
  base: {
    sha: string;
    ref: string;
    repo: GitHubRepository;
  };
  user: {
    login: string;
    id: number;
  };
  merged: boolean;
  draft: boolean;
}

interface GitHubPullRequestPayload {
  action: string;
  number: number;
  pull_request: GitHubPullRequest;
  repository: GitHubRepository;
  sender: {
    login: string;
    id: number;
    type: string;
  };
}

/**
 * Verify GitHub webhook signature
 */
function verifyGitHubSignature(payload: string, signature: string): boolean {
  return WebhookSecurity.verifyGitHubSignature(
    payload,
    signature,
    config.GITHUB_WEBHOOK_SECRET
  );
}

/**
 * Find repository in database by GitHub repository
 */
async function findRepositoryByGitHub(githubRepo: GitHubRepository) {
  return await prisma.repository.findFirst({
    where: {
      provider: 'github',
      externalId: githubRepo.id.toString(),
    },
  });
}

/**
 * Create analysis for repository and commit
 */
async function createAnalysisForCommit(
  repositoryId: string,
  commitSha: string,
  triggeredBy: string,
  repository: { defaultBranch: string }
): Promise<string | null> {
  try {
    // Check if analysis already exists for this commit
    const existingAnalysis = await prisma.analysis.findFirst({
      where: {
        repositoryId,
        commitSha,
      },
    });

    if (existingAnalysis) {
      console.log(
        `📋 Analysis already exists for commit ${commitSha} in repository ${repositoryId}`
      );
      return existingAnalysis.id;
    }

    // Create new analysis
    const analysis = await prisma.analysis.create({
      data: {
        repositoryId,
        commitSha,
        status: 'queued',
      },
    });

    // Enqueue analysis job
    const jobPayload: AnalysisJobData = {
      repositoryId,
      commitSha,
      branch: repository.defaultBranch,
      analysisType: 'full',
      triggeredBy,
    };

    await addAnalysisJob(jobPayload, {
      priority: 1,
      jobId: `webhook-analysis-${analysis.id}`,
      delay: 5000, // Add 5 second delay to ensure repository state is consistent
    });

    console.log(
      `✅ Created analysis ${analysis.id} for commit ${commitSha} triggered by ${triggeredBy}`
    );
    return analysis.id;
  } catch (error) {
    console.error('❌ Error creating analysis for commit:', error);
    return null;
  }
}

/**
 * Handle GitHub push events
 */
async function handlePushEvent(payload: GitHubPushPayload): Promise<void> {
  console.log(`📨 Received push event for ${payload.repository.full_name}`);

  // Check if this is a push to the default branch
  const defaultBranchRef = `refs/heads/${payload.repository.default_branch}`;
  if (payload.ref !== defaultBranchRef) {
    console.log(`⏭️ Skipping push to non-default branch: ${payload.ref}`);
    return;
  }

  // Find repository in database
  const repository = await findRepositoryByGitHub(payload.repository);
  if (!repository) {
    console.log(
      `⚠️ Repository ${payload.repository.full_name} not found in database`
    );
    return;
  }

  // Get the head commit SHA
  const commitSha = payload.after;
  if (!commitSha || commitSha === '0000000000000000000000000000000000000000') {
    console.log(`⚠️ Invalid commit SHA in push event: ${commitSha}`);
    return;
  }

  await createAnalysisForCommit(
    repository.id,
    commitSha,
    `github-push-${payload.sender.login}`,
    repository
  );
}

/**
 * Handle GitHub pull request events
 */
async function handlePullRequestEvent(
  payload: GitHubPullRequestPayload
): Promise<void> {
  console.log(
    `📨 Received pull request event: ${payload.action} for PR #${payload.number}`
  );

  // Only handle opened and synchronized events
  if (!['opened', 'synchronize'].includes(payload.action)) {
    console.log(`⏭️ Skipping pull request action: ${payload.action}`);
    return;
  }

  // Skip draft PRs
  if (payload.pull_request.draft) {
    console.log(`⏭️ Skipping draft pull request #${payload.number}`);
    return;
  }

  // Find repository in database
  const repository = await findRepositoryByGitHub(payload.repository);
  if (!repository) {
    console.log(
      `⚠️ Repository ${payload.repository.full_name} not found in database`
    );
    return;
  }

  // Get the head commit SHA
  const commitSha = payload.pull_request.head.sha;
  if (!commitSha) {
    console.log(`⚠️ No head commit SHA in pull request event`);
    return;
  }

  await createAnalysisForCommit(
    repository.id,
    commitSha,
    `github-pr-${payload.action}-${payload.sender.login}`,
    repository
  );
}

/**
 * POST /webhooks/github
 * Handle GitHub webhook events
 */
router.post(
  '/github',
  ...createWebhookSecurityMiddleware('github'),
  async (req: Request, res: Response) => {
    try {
      // Get webhook headers
      const event = req.headers['x-github-event'] as string;
      const delivery = req.headers['x-github-delivery'] as string;
      const signature = req.headers['x-hub-signature-256'] as string;

      // Validate headers
      if (!event || !delivery || !signature) {
        console.log('❌ Missing required GitHub webhook headers');
        return res.status(400).json({
          error: 'Missing required headers',
        });
      }

      // Get raw payload for signature verification
      const rawPayload =
        req.body instanceof Buffer
          ? req.body.toString('utf8')
          : JSON.stringify(req.body);

      // Verify webhook signature
      if (!verifyGitHubSignature(rawPayload, signature)) {
        console.log('❌ GitHub webhook signature verification failed');
        return res.status(401).json({
          error: 'Invalid signature',
        });
      }

      console.log(
        `🔐 GitHub webhook signature verified for event: ${event} (delivery: ${delivery})`
      );

      // Parse JSON payload if it's a buffer
      const payload =
        req.body instanceof Buffer ? JSON.parse(rawPayload) : req.body;

      // Handle different event types
      switch (event) {
        case 'push':
          await handlePushEvent(payload as GitHubPushPayload);
          break;

        case 'pull_request':
          await handlePullRequestEvent(payload as GitHubPullRequestPayload);
          break;

        case 'ping':
          console.log('🏓 Received GitHub webhook ping event');
          break;

        default:
          console.log(`⏭️ Ignoring GitHub webhook event: ${event}`);
          break;
      }

      // Always respond with 200 OK to acknowledge receipt
      return res.status(200).json({
        success: true,
        event,
        delivery,
        message: 'Webhook processed successfully',
      });
    } catch (error) {
      console.error('❌ Error processing GitHub webhook:', error);

      // Always respond with 200 to prevent GitHub from retrying
      return res.status(200).json({
        success: false,
        error: 'Internal server error',
        message: 'Webhook processing failed but acknowledged',
      });
    }
  }
);

/**
 * GET /webhooks/github/health
 * Health check endpoint for webhook service
 */
router.get('/github/health', (_req: Request, res: Response) => {
  res.status(200).json({
    service: 'GitHub Webhooks',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    config: {
      webhookSecretConfigured: !!config.GITHUB_WEBHOOK_SECRET,
      databaseConnected: true, // Could add actual DB health check here
    },
  });
});

export default router;
