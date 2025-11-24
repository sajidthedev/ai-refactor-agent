// Export GitHub service
export { GitHubService, githubApp } from './github-simple';
export type {
  GitHubRepository,
  GitHubFile,
  GitHubFileContent,
} from './github-simple';

// Export GitLab service
export { GitLabService, gitlabApi } from './gitlab-simple';
export type {
  GitLabRepository,
  GitLabFile,
  GitLabFileContent,
} from './gitlab-simple';

// Export LLM service
export { default as LLMService, PromptBuilder } from './llm';
export type {
  CodeFile,
  RefactorAnalysisInput,
  RefactorSuggestion,
  RefactorAnalysisOutput,
  DocGenInput,
  DocGenOutput,
  LLMProvider,
} from './llm';

// Import services for internal use
import { GitLabService } from './gitlab-simple';

// Unified provider types
export type Provider = 'github' | 'gitlab';

export interface UnifiedRepository {
  provider: Provider;
  id: number;
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  private: boolean;
  cloneUrl: string;
  webUrl?: string;
  installationId?: number; // GitHub only
}

export interface UnifiedCommit {
  provider: Provider;
  sha: string;
  message: string;
  author: {
    name: string;
    email: string;
    date: string;
  };
  url: string;
}

export interface UnifiedFile {
  provider: Provider;
  filename: string;
  status: 'added' | 'modified' | 'removed' | 'renamed';
  additions?: number;
  deletions?: number;
  changes?: number;
  patch?: string;
  previousFilename?: string;
}

/**
 * Unified provider service that abstracts GitHub and GitLab operations
 */
export class ProviderService {
  /**
   * Fetch repository metadata from any provider
   */
  static async fetchRepository(
    provider: Provider,
    repositoryId: number,
    installationId?: number
  ): Promise<UnifiedRepository> {
    switch (provider) {
      case 'github':
        if (!installationId) {
          throw new Error('Installation ID required for GitHub');
        }
        // Note: This would need owner/repo parsing from repositoryId
        throw new Error(
          'GitHub repository fetch not implemented - need owner/repo'
        );

      case 'gitlab':
        const gitlabRepo =
          await GitLabService.fetchProjectMetadata(repositoryId);
        return {
          provider: 'gitlab',
          id: gitlabRepo.id,
          name: gitlabRepo.name,
          fullName: gitlabRepo.pathWithNamespace,
          owner: gitlabRepo.pathWithNamespace.split('/')[0] || 'unknown',
          defaultBranch: gitlabRepo.defaultBranch,
          private: gitlabRepo.visibility === 'private',
          cloneUrl: gitlabRepo.httpUrlToRepo,
          webUrl: gitlabRepo.httpUrlToRepo,
        };

      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  /**
   * Get commit from any provider (not implemented yet)
   */
  static async getCommit(
    _provider: Provider,
    _repositoryId: number,
    _commitSha: string,
    _installationId?: number
  ): Promise<UnifiedCommit> {
    throw new Error(`Commit fetching not implemented`);
  }

  /**
   * List changed files from any provider
   */
  static async listChangedFiles(
    provider: Provider,
    repositoryId: number,
    commitSha: string,
    installationId?: number
  ): Promise<UnifiedFile[]> {
    switch (provider) {
      case 'github':
        if (!installationId) {
          throw new Error('Installation ID required for GitHub');
        }
        // Note: This would need owner/repo parsing
        throw new Error(
          'GitHub changed files not implemented - need owner/repo'
        );

      case 'gitlab':
        const gitlabFiles = await GitLabService.listChangedFilesForCommit(
          repositoryId,
          commitSha
        );
        return gitlabFiles.map(
          (file): UnifiedFile => ({
            provider: 'gitlab',
            filename: file.new_path,
            status: file.new_file
              ? 'added'
              : file.deleted_file
                ? 'removed'
                : 'modified',
            ...(file.renamed_file &&
              file.old_path && { previousFilename: file.old_path }),
            ...(file.diff && { patch: file.diff }),
          })
        );

      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }
}
