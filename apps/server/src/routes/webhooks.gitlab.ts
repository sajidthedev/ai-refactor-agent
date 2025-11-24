import { Request, Response, Router } from 'express';
import { prisma } from '../database';
import { config } from '../env';
import { addAnalysisJob, AnalysisJobData } from '../jobs/queue';
import {
  createWebhookSecurityMiddleware,
  WebhookSecurity,
} from '../middleware/security';

const router = Router();

// GitLab webhook event interfaces
interface GitLabProject {
  id: number;
  name: string;
  path_with_namespace: string;
  default_branch: string;
  visibility: string;
  namespace: {
    name: string;
    path: string;
    kind: string;
  };
  web_url: string;
}

interface GitLabCommit {
  id: string;
  message: string;
  timestamp: string;
  url: string;
  author: {
    name: string;
    email: string;
  };
}

interface GitLabUser {
  id: number;
  name: string;
  username: string;
  email: string;
}

interface GitLabPushPayload {
  object_kind: 'push';
  event_name: 'push';
  before: string;
  after: string;
  ref: string;
  checkout_sha: string;
  message: string | null;
  user_id: number;
  user_name: string;
  user_username: string;
  user_email: string;
  project_id: number;
  project: GitLabProject;
  commits: GitLabCommit[];
  total_commits_count: number;
}

interface GitLabMergeRequest {
  id: number;
  iid: number;
  title: string;
  description: string;
  state: string;
  created_at: string;
  updated_at: string;
  target_branch: string;
  source_branch: string;
  source_project_id: number;
  target_project_id: number;
  author_id: number;
  assignee_id: number | null;
  last_commit: {
    id: string;
    message: string;
    timestamp: string;
    url: string;
    author: {
      name: string;
      email: string;
    };
  };
  work_in_progress: boolean;
  url: string;
  source: GitLabProject;
  target: GitLabProject;
  last_commit_sha: string;
}

interface GitLabMergeRequestPayload {
  object_kind: 'merge_request';
  event_type: 'merge_request';
  user: GitLabUser;
  project: GitLabProject;
  object_attributes: GitLabMergeRequest;
  labels: Array<{
    id: number;
    title: string;
    color: string;
    project_id: number;
    created_at: string;
    updated_at: string;
  }>;
  changes: {
    [key: string]: {
      previous: any;
      current: any;
    };
  };
}

/**
 * Verify GitLab webhook token
 * GitLab uses a simple token-based authentication
 * For enhanced security, consider implementing HMAC-SHA256 verification
 */
function verifyGitLabToken(token: string): boolean {
  return WebhookSecurity.verifyGitLabToken(
    token,
    config.GITLAB_WEBHOOK_TOKEN || ''
  );
}

/**
 * Find repository in database by GitLab project
 */
async function findRepositoryByGitLab(gitlabProject: GitLabProject) {
  return await prisma.repository.findFirst({
    where: {
      provider: 'gitlab',
      externalId: gitlabProject.id.toString(),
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
      jobId: `gitlab-webhook-analysis-${analysis.id}`,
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
 * Handle GitLab push events
 */
async function handlePushEvent(payload: GitLabPushPayload): Promise<void> {
  console.log(
    `📨 Received GitLab push event for ${payload.project.path_with_namespace}`
  );

  // Check if this is a push to the default branch
  const defaultBranchRef = `refs/heads/${payload.project.default_branch}`;
  if (payload.ref !== defaultBranchRef) {
    console.log(`⏭️ Skipping push to non-default branch: ${payload.ref}`);
    return;
  }

  // Find repository in database
  const repository = await findRepositoryByGitLab(payload.project);
  if (!repository) {
    console.log(
      `⚠️ Repository ${payload.project.path_with_namespace} not found in database`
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
    `gitlab-push-${payload.user_username}`,
    repository
  );
}

/**
 * Handle GitLab merge request events
 */
async function handleMergeRequestEvent(
  payload: GitLabMergeRequestPayload
): Promise<void> {
  const action = payload.object_attributes.state;
  console.log(
    `📨 Received GitLab merge request event: ${action} for MR !${payload.object_attributes.iid}`
  );

  // Only handle opened and updated events
  // GitLab doesn't have "synchronize" like GitHub, but "updated" covers new commits
  if (!['opened', 'updated'].includes(action)) {
    console.log(`⏭️ Skipping merge request action: ${action}`);
    return;
  }

  // Skip work in progress (draft) MRs
  if (payload.object_attributes.work_in_progress) {
    console.log(
      `⏭️ Skipping work in progress merge request !${payload.object_attributes.iid}`
    );
    return;
  }

  // Find repository in database
  const repository = await findRepositoryByGitLab(payload.project);
  if (!repository) {
    console.log(
      `⚠️ Repository ${payload.project.path_with_namespace} not found in database`
    );
    return;
  }

  // Get the head commit SHA
  const commitSha = payload.object_attributes.last_commit_sha;
  if (!commitSha) {
    console.log(`⚠️ No head commit SHA in merge request event`);
    return;
  }

  await createAnalysisForCommit(
    repository.id,
    commitSha,
    `gitlab-mr-${action}-${payload.user.username}`,
    repository
  );
}

/**
 * POST /webhooks/gitlab
 * Handle GitLab webhook events
 */
router.post(
  '/gitlab',
  ...createWebhookSecurityMiddleware('gitlab'),
  async (req: Request, res: Response) => {
    try {
      // Get webhook headers
      const event = req.headers['x-gitlab-event'] as string;
      const token = req.headers['x-gitlab-token'] as string;

      // Validate headers
      if (!event) {
        console.log('❌ Missing X-Gitlab-Event header');
        return res.status(400).json({
          error: 'Missing required headers',
        });
      }

      // Verify webhook token
      if (!verifyGitLabToken(token)) {
        console.log('❌ GitLab webhook token verification failed');
        return res.status(401).json({
          error: 'Invalid token',
        });
      }

      console.log(`🔐 GitLab webhook token verified for event: ${event}`);

      // Get payload (should already be parsed as JSON)
      const payload = req.body;

      // Handle different event types
      switch (event) {
        case 'Push Hook':
          if (payload.object_kind === 'push') {
            await handlePushEvent(payload as GitLabPushPayload);
          } else {
            console.log(
              `⚠️ Unexpected object_kind for Push Hook: ${payload.object_kind}`
            );
          }
          break;

        case 'Merge Request Hook':
          if (payload.object_kind === 'merge_request') {
            await handleMergeRequestEvent(payload as GitLabMergeRequestPayload);
          } else {
            console.log(
              `⚠️ Unexpected object_kind for Merge Request Hook: ${payload.object_kind}`
            );
          }
          break;

        case 'System Hook':
          console.log('🔧 Received GitLab system hook event');
          break;

        default:
          console.log(`⏭️ Ignoring GitLab webhook event: ${event}`);
          break;
      }

      // Always respond with 200 OK to acknowledge receipt
      return res.status(200).json({
        success: true,
        event,
        message: 'Webhook processed successfully',
      });
    } catch (error) {
      console.error('❌ Error processing GitLab webhook:', error);

      // Always respond with 200 to prevent GitLab from retrying
      return res.status(200).json({
        success: false,
        error: 'Internal server error',
        message: 'Webhook processing failed but acknowledged',
      });
    }
  }
);

/**
 * GET /webhooks/gitlab/health
 * Health check endpoint for GitLab webhook service
 */
router.get('/gitlab/health', (_req: Request, res: Response) => {
  res.status(200).json({
    service: 'GitLab Webhooks',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    config: {
      webhookTokenConfigured: !!config.GITLAB_WEBHOOK_TOKEN,
      databaseConnected: true, // Could add actual DB health check here
    },
  });
});

export default router;
