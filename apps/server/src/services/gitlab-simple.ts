import { Gitlab } from '@gitbeaker/node';
import { config } from '../env';

// GitLab instance with explicit any type to avoid portability issues
const gitlabApi: any = new Gitlab({
  token: config.GITLAB_PERSONAL_TOKEN,
  // Default to GitLab.com if no custom host needed
  host: 'https://gitlab.com',
});

// Simplified types for GitLab operations
export interface GitLabRepository {
  id: number;
  name: string;
  pathWithNamespace: string;
  defaultBranch: string;
  visibility: 'private' | 'internal' | 'public';
  httpUrlToRepo: string;
  sshUrlToRepo: string;
}

export interface GitLabFile {
  old_path?: string;
  new_path: string;
  a_mode?: string;
  b_mode?: string;
  new_file: boolean;
  renamed_file: boolean;
  deleted_file: boolean;
  diff?: string;
}

export interface GitLabFileContent {
  file_name: string;
  file_path: string;
  size: number;
  encoding: string;
  content: string;
  content_sha256: string;
  ref: string;
  blob_id: string;
  commit_id: string;
  last_commit_id: string;
}

/**
 * Simplified GitLab Service for basic operations
 */
export class GitLabService {
  /**
   * Fetch project metadata
   */
  static async fetchProjectMetadata(
    projectId: string | number
  ): Promise<GitLabRepository> {
    try {
      const project = await gitlabApi.Projects.show(projectId);

      return {
        id: project.id,
        name: project.name,
        pathWithNamespace: project.path_with_namespace,
        defaultBranch: project.default_branch || 'main',
        visibility: project.visibility as GitLabRepository['visibility'],
        httpUrlToRepo: project.http_url_to_repo,
        sshUrlToRepo: project.ssh_url_to_repo,
      };
    } catch (error) {
      console.error(
        `Failed to fetch project metadata for ${projectId}:`,
        error
      );
      throw new Error(`Failed to fetch project metadata: ${error}`);
    }
  }

  /**
   * List changed files for a commit
   */
  static async listChangedFilesForCommit(
    projectId: string | number,
    commitSha: string
  ): Promise<GitLabFile[]> {
    try {
      const commit = await gitlabApi.Commits.show(projectId, commitSha);
      const diffs = (commit['diffs'] as any[]) || [];

      return diffs.map(
        (diff: any): GitLabFile => ({
          old_path: diff.old_path,
          new_path: diff.new_path || diff.old_path,
          a_mode: diff.a_mode,
          b_mode: diff.b_mode,
          new_file: diff.new_file || false,
          renamed_file: diff.renamed_file || false,
          deleted_file: diff.deleted_file || false,
          diff: diff.diff,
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
    projectId: string | number,
    filePath: string,
    ref: string = 'HEAD'
  ): Promise<GitLabFileContent> {
    try {
      const file = await gitlabApi.RepositoryFiles.show(
        projectId,
        filePath,
        ref
      );

      // Decode base64 content if needed
      const content =
        file.encoding === 'base64'
          ? Buffer.from(file.content, 'base64').toString('utf-8')
          : file.content;

      return {
        ...file,
        content,
      };
    } catch (error) {
      console.error(
        `Failed to fetch file content for ${filePath}@${ref}:`,
        error
      );
      throw new Error(`Failed to fetch file content: ${error}`);
    }
  }

  /**
   * Create a note on a merge request
   */
  static async createMRNote(
    projectId: string | number,
    mergeRequestIid: number,
    body: string
  ): Promise<{ id: number; web_url?: string }> {
    try {
      const note = await gitlabApi.MergeRequestNotes.create(
        projectId,
        mergeRequestIid,
        body
      );

      const webUrl = note['web_url'] as string | undefined;
      return {
        id: note.id,
        ...(webUrl && { web_url: webUrl }),
      };
    } catch (error) {
      console.error(`Failed to create MR note on !${mergeRequestIid}:`, error);
      throw new Error(`Failed to create MR note: ${error}`);
    }
  }

  /**
   * Create a discussion on a merge request (with optional suggestion)
   */
  static async createMRDiscussion(
    projectId: string | number,
    mergeRequestIid: number,
    body: string,
    position?: {
      base_sha: string;
      start_sha: string;
      head_sha: string;
      old_path: string;
      new_path: string;
      old_line?: number;
      new_line?: number;
    }
  ): Promise<{ id: string; web_url?: string }> {
    try {
      const discussion = await gitlabApi.MergeRequestDiscussions.create(
        projectId,
        mergeRequestIid,
        body,
        position ? { position } : {}
      );

      const webUrl = discussion['web_url'] as string | undefined;
      return {
        id: discussion.id,
        ...(webUrl && { web_url: webUrl }),
      };
    } catch (error) {
      console.error(
        `Failed to create MR discussion on !${mergeRequestIid}:`,
        error
      );
      throw new Error(`Failed to create MR discussion: ${error}`);
    }
  }

  /**
   * Create a suggestion comment on merge request
   */
  static async createMRSuggestion(
    projectId: string | number,
    mergeRequestIid: number,
    filePath: string,
    oldLine: number,
    newLine: number,
    suggestion: string,
    baseCommitSha: string,
    headCommitSha: string
  ): Promise<{ id: string; web_url?: string }> {
    try {
      const body = `\`\`\`suggestion:-${oldLine}+${newLine}\n${suggestion}\n\`\`\``;

      const position = {
        base_sha: baseCommitSha,
        start_sha: baseCommitSha,
        head_sha: headCommitSha,
        old_path: filePath,
        new_path: filePath,
        old_line: oldLine,
        new_line: newLine,
      };

      return await this.createMRDiscussion(
        projectId,
        mergeRequestIid,
        body,
        position
      );
    } catch (error) {
      console.error(`Failed to create suggestion on ${filePath}:`, error);
      throw new Error(`Failed to create suggestion: ${error}`);
    }
  }

  /**
   * Get merge request changes/diffs
   */
  static async getMRChanges(
    projectId: string | number,
    mergeRequestIid: number
  ): Promise<GitLabFile[]> {
    try {
      const changes = await gitlabApi.MergeRequests.changes(
        projectId,
        mergeRequestIid
      );

      const changesList = changes.changes || [];
      return changesList.map(
        (change: any): GitLabFile => ({
          old_path: change.old_path,
          new_path: change.new_path || change.old_path,
          a_mode: change.a_mode,
          b_mode: change.b_mode,
          new_file: change.new_file || false,
          renamed_file: change.renamed_file || false,
          deleted_file: change.deleted_file || false,
          diff: change.diff,
        })
      );
    } catch (error) {
      console.error(`Failed to get MR changes for !${mergeRequestIid}:`, error);
      throw new Error(`Failed to get MR changes: ${error}`);
    }
  }

  /**
   * Verify webhook token (using signing secret as fallback)
   */
  static verifyWebhookToken(token: string): boolean {
    // Since we don't have a specific GitLab webhook secret, use the signing secret
    return token === config.SIGNING_SECRET;
  }

  /**
   * Check if project exists and is accessible
   */
  static async isProjectAccessible(
    projectId: string | number
  ): Promise<boolean> {
    try {
      await this.fetchProjectMetadata(projectId);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get project by path (namespace/project-name)
   */
  static async getProjectByPath(
    projectPath: string
  ): Promise<GitLabRepository | null> {
    try {
      const project = await gitlabApi.Projects.show(projectPath);

      return {
        id: project.id,
        name: project.name,
        pathWithNamespace: project.path_with_namespace,
        defaultBranch: project.default_branch,
        visibility: project.visibility,
        httpUrlToRepo: project.http_url_to_repo,
        sshUrlToRepo: project.ssh_url_to_repo,
      };
    } catch (error) {
      console.error('Error fetching GitLab project by path:', error);
      return null;
    }
  }

  /**
   * Get project by ID
   */
  static async getProject(projectId: number): Promise<GitLabRepository | null> {
    try {
      const project = await gitlabApi.Projects.show(projectId);

      return {
        id: project.id,
        name: project.name,
        pathWithNamespace: project.path_with_namespace,
        defaultBranch: project.default_branch,
        visibility: project.visibility,
        httpUrlToRepo: project.http_url_to_repo,
        sshUrlToRepo: project.ssh_url_to_repo,
      };
    } catch (error) {
      console.error('Error fetching GitLab project by ID:', error);
      return null;
    }
  }

  /**
   * Validate project access
   */
  static async validateProjectAccess(projectId: number): Promise<boolean> {
    try {
      return await this.isProjectAccessible(projectId);
    } catch (error) {
      console.error('Error validating GitLab project access:', error);
      return false;
    }
  }
}

// Export GitLab API instance for direct access if needed
export { gitlabApi };

// Default export
export default GitLabService;
