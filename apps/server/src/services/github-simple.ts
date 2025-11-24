import { App } from '@octokit/app';
import { verify } from '@octokit/webhooks-methods';
import { config } from '../env';

// GitHub App instance
const githubApp = new App({
  appId: config.GITHUB_APP_ID,
  privateKey: config.GITHUB_PRIVATE_KEY,
  webhooks: {
    secret: config.GITHUB_WEBHOOK_SECRET,
  },
});

// Simplified types for GitHub operations
export interface GitHubRepository {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  private: boolean;
  cloneUrl: string;
  installationId?: number;
}

export interface GitHubFile {
  filename: string;
  status: 'added' | 'modified' | 'removed' | 'renamed';
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
  previousFilename?: string;
}

export interface GitHubFileContent {
  path: string;
  content: string;
  encoding: 'base64' | 'utf-8';
  sha: string;
  size: number;
}

/**
 * Simplified GitHub Service for basic operations
 */
export class GitHubService {
  /**
   * Verify GitHub webhook signature
   */
  static async verifyWebhookSignature(
    payload: string,
    signature: string
  ): Promise<boolean> {
    try {
      return await verify(config.GITHUB_WEBHOOK_SECRET, payload, signature);
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      return false;
    }
  }

  /**
   * Get installation for repository
   */
  static async getInstallationForRepository(
    owner: string,
    repo: string
  ): Promise<{ installationId: number; permissions: Record<string, string> }> {
    try {
      // Use the app's Octokit instance
      const installation = await githubApp.octokit.request(
        'GET /repos/{owner}/{repo}/installation',
        { owner, repo }
      );

      return {
        installationId: installation.data.id,
        permissions: installation.data.permissions || {},
      };
    } catch (error) {
      console.error(`Failed to get installation for ${owner}/${repo}:`, error);
      throw new Error(
        `GitHub App not installed on repository ${owner}/${repo}`
      );
    }
  }

  /**
   * Fetch repository metadata
   */
  static async fetchRepositoryMetadata(
    installationId: number,
    owner: string,
    repo: string
  ): Promise<GitHubRepository> {
    try {
      const octokit = await githubApp.getInstallationOctokit(installationId);

      const repository = await octokit.request('GET /repos/{owner}/{repo}', {
        owner,
        repo,
      });

      return {
        id: repository.data.id,
        name: repository.data.name,
        fullName: repository.data.full_name,
        owner: repository.data.owner.login,
        defaultBranch: repository.data.default_branch,
        private: repository.data.private,
        cloneUrl: repository.data.clone_url,
        installationId,
      };
    } catch (error) {
      console.error(
        `Failed to fetch repository metadata for ${owner}/${repo}:`,
        error
      );
      throw new Error(`Failed to fetch repository metadata: ${error}`);
    }
  }

  /**
   * List changed files for a commit
   */
  static async listChangedFilesForCommit(
    installationId: number,
    owner: string,
    repo: string,
    commitSha: string
  ): Promise<GitHubFile[]> {
    try {
      const octokit = await githubApp.getInstallationOctokit(installationId);

      const commit = await octokit.request(
        'GET /repos/{owner}/{repo}/commits/{ref}',
        {
          owner,
          repo,
          ref: commitSha,
        }
      );

      return (commit.data.files || []).map(
        (file: any): GitHubFile => ({
          filename: file.filename,
          status: file.status as GitHubFile['status'],
          additions: file.additions,
          deletions: file.deletions,
          changes: file.changes,
          ...(file.patch && { patch: file.patch }),
          ...(file.previous_filename && {
            previousFilename: file.previous_filename,
          }),
        })
      );
    } catch (error) {
      console.error(
        `Failed to list changed files for commit ${commitSha}:`,
        error
      );
      throw new Error(`Failed to list changed files: ${error}`);
    }
  }

  /**
   * Fetch file contents by path and SHA
   */
  static async fetchFileContent(
    installationId: number,
    owner: string,
    repo: string,
    path: string,
    ref: string = 'HEAD'
  ): Promise<GitHubFileContent> {
    try {
      const octokit = await githubApp.getInstallationOctokit(installationId);

      const file = await octokit.request(
        'GET /repos/{owner}/{repo}/contents/{path}',
        {
          owner,
          repo,
          path,
          ref,
        }
      );

      // Handle file content (not directory)
      if ('content' in file.data) {
        const content =
          file.data.encoding === 'base64'
            ? Buffer.from(file.data.content, 'base64').toString('utf-8')
            : file.data.content;

        return {
          path: file.data.path,
          content,
          encoding: 'utf-8',
          sha: file.data.sha,
          size: file.data.size,
        };
      } else {
        throw new Error(`Path ${path} is not a file`);
      }
    } catch (error) {
      console.error(`Failed to fetch file content for ${path}@${ref}:`, error);
      throw new Error(`Failed to fetch file content: ${error}`);
    }
  }

  /**
   * Create a comment on a pull request
   */
  static async createPRComment(
    installationId: number,
    owner: string,
    repo: string,
    pullNumber: number,
    body: string
  ): Promise<{ id: number; url: string }> {
    try {
      const octokit = await githubApp.getInstallationOctokit(installationId);

      const comment = await octokit.request(
        'POST /repos/{owner}/{repo}/issues/{issue_number}/comments',
        {
          owner,
          repo,
          issue_number: pullNumber,
          body,
        }
      );

      return {
        id: comment.data.id,
        url: comment.data.html_url,
      };
    } catch (error) {
      console.error(`Failed to create PR comment on #${pullNumber}:`, error);
      throw new Error(`Failed to create PR comment: ${error}`);
    }
  }

  /**
   * Create a review comment with suggested changes
   */
  static async createPRReviewComment(
    installationId: number,
    owner: string,
    repo: string,
    pullNumber: number,
    commitSha: string,
    path: string,
    line: number,
    body: string,
    suggestion?: string
  ): Promise<{ id: number; url: string }> {
    try {
      const octokit = await githubApp.getInstallationOctokit(installationId);

      // Format body with suggestion if provided
      const commentBody = suggestion
        ? `${body}\n\n\`\`\`suggestion\n${suggestion}\n\`\`\``
        : body;

      const comment = await octokit.request(
        'POST /repos/{owner}/{repo}/pulls/{pull_number}/comments',
        {
          owner,
          repo,
          pull_number: pullNumber,
          commit_id: commitSha,
          path,
          line,
          body: commentBody,
        }
      );

      return {
        id: comment.data.id,
        url: comment.data.html_url,
      };
    } catch (error) {
      console.error(
        `Failed to create review comment on ${path}:${line}:`,
        error
      );
      throw new Error(`Failed to create review comment: ${error}`);
    }
  }

  /**
   * Check if repository has GitHub App installed
   */
  static async isAppInstalled(owner: string, repo: string): Promise<boolean> {
    try {
      await this.getInstallationForRepository(owner, repo);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get repository by owner and name
   */
  static async getRepository(
    owner: string,
    repo: string
  ): Promise<GitHubRepository | null> {
    try {
      const installation = await this.getInstallationForRepository(owner, repo);
      const octokit = await githubApp.getInstallationOctokit(
        installation.installationId
      );

      const repository = await octokit.request('GET /repos/{owner}/{repo}', {
        owner,
        repo,
      });

      return {
        id: repository.data.id,
        name: repository.data.name,
        fullName: repository.data.full_name,
        owner: repository.data.owner.login,
        defaultBranch: repository.data.default_branch,
        private: repository.data.private,
        cloneUrl: repository.data.clone_url,
        installationId: installation.installationId,
      };
    } catch (error) {
      console.error('Error fetching GitHub repository:', error);
      return null;
    }
  }

  /**
   * Get repository by ID
   */
  static async getRepositoryById(
    _repositoryId: number
  ): Promise<GitHubRepository | null> {
    try {
      // Note: GitHub API doesn't have a direct get-by-id endpoint
      // This would typically require iterating through installations
      // For now, we'll return null and rely on URL-based access
      console.warn(
        'getRepositoryById not fully implemented - use repository URL instead'
      );
      return null;
    } catch (error) {
      console.error('Error fetching GitHub repository by ID:', error);
      return null;
    }
  }

  /**
   * Validate repository access
   */
  static async validateRepositoryAccess(fullName: string): Promise<boolean> {
    try {
      const parts = fullName.split('/');
      if (parts.length !== 2) {
        return false;
      }
      const [owner, repo] = parts;
      if (!owner || !repo) {
        return false;
      }
      return await this.isAppInstalled(owner, repo);
    } catch (error) {
      console.error('Error validating GitHub repository access:', error);
      return false;
    }
  }
}

// Export GitHub App instance for webhook handling
export { githubApp };

// Default export
export default GitHubService;
