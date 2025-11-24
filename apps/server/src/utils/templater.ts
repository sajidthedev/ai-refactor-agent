/**
 * Template context interface for injecting dynamic content into prompts
 */
export interface TemplateContext {
  // Repository metadata
  repository?: {
    name: string;
    provider: 'github' | 'gitlab';
    defaultBranch: string;
    url?: string;
    description?: string;
    language?: string;
    isPrivate?: boolean;
  };

  // File context
  file?: {
    path: string;
    name: string;
    extension: string;
    directory: string;
    relativePath: string;
    size?: number;
    lastModified?: string;
  };

  // Code context
  code?: {
    content: string;
    language: string;
    lineCount: number;
    startLine?: number;
    endLine?: number;
    selectedContent?: string;
  };

  // Analysis context
  analysis?: {
    id: string;
    commitSha: string;
    branch: string;
    triggeredBy?: string;
    techStack?: string[];
    framework?: string;
  };

  // Additional custom variables
  custom?: Record<string, string | number | boolean>;
}

/**
 * Template variable resolver for different variable types
 */
class TemplateVariableResolver {
  /**
   * Resolve repository-related variables
   */
  static resolveRepository(context: TemplateContext): Record<string, string> {
    const repo = context.repository;
    if (!repo) return {};

    return {
      REPO_NAME: repo.name,
      REPO_PROVIDER: repo.provider,
      REPO_DEFAULT_BRANCH: repo.defaultBranch,
      REPO_URL: repo.url || '',
      REPO_DESCRIPTION: repo.description || '',
      REPO_LANGUAGE: repo.language || '',
      REPO_VISIBILITY: repo.isPrivate ? 'private' : 'public',
    };
  }

  /**
   * Resolve file-related variables
   */
  static resolveFile(context: TemplateContext): Record<string, string> {
    const file = context.file;
    if (!file) return {};

    return {
      FILE_PATH: file.path,
      FILE_NAME: file.name,
      FILE_EXTENSION: file.extension,
      FILE_DIRECTORY: file.directory,
      FILE_RELATIVE_PATH: file.relativePath,
      FILE_SIZE: file.size?.toString() || '',
      FILE_LAST_MODIFIED: file.lastModified || '',
    };
  }

  /**
   * Resolve code-related variables
   */
  static resolveCode(context: TemplateContext): Record<string, string> {
    const code = context.code;
    if (!code) return {};

    return {
      CODE_CONTENT: code.content,
      CODE_LANGUAGE: code.language,
      CODE_LINE_COUNT: code.lineCount.toString(),
      CODE_START_LINE: code.startLine?.toString() || '1',
      CODE_END_LINE: code.endLine?.toString() || code.lineCount.toString(),
      CODE_SELECTED: code.selectedContent || code.content,
    };
  }

  /**
   * Resolve analysis-related variables
   */
  static resolveAnalysis(context: TemplateContext): Record<string, string> {
    const analysis = context.analysis;
    if (!analysis) return {};

    return {
      ANALYSIS_ID: analysis.id,
      ANALYSIS_COMMIT_SHA: analysis.commitSha,
      ANALYSIS_BRANCH: analysis.branch,
      ANALYSIS_TRIGGERED_BY: analysis.triggeredBy || '',
      ANALYSIS_TECH_STACK: analysis.techStack?.join(', ') || '',
      ANALYSIS_FRAMEWORK: analysis.framework || '',
    };
  }

  /**
   * Resolve custom variables
   */
  static resolveCustom(context: TemplateContext): Record<string, string> {
    const custom = context.custom;
    if (!custom) return {};

    const resolved: Record<string, string> = {};
    for (const [key, value] of Object.entries(custom)) {
      resolved[key.toUpperCase()] = String(value);
    }

    return resolved;
  }

  /**
   * Resolve all context variables
   */
  static resolveAll(context: TemplateContext): Record<string, string> {
    return {
      ...this.resolveRepository(context),
      ...this.resolveFile(context),
      ...this.resolveCode(context),
      ...this.resolveAnalysis(context),
      ...this.resolveCustom(context),
    };
  }
}

/**
 * Small templater for injecting dynamic content into prompt templates
 */
export class PromptTemplater {
  /**
   * Replace template variables in a string
   * Supports both {VARIABLE} and {{VARIABLE}} syntax
   */
  static replaceVariables(
    template: string,
    variables: Record<string, string>
  ): string {
    let result = template;

    // Replace {VARIABLE} syntax
    for (const [key, value] of Object.entries(variables)) {
      const singleBracePattern = new RegExp(`\\{${key}\\}`, 'g');
      const doubleBracePattern = new RegExp(`\\{\\{${key}\\}\\}`, 'g');

      result = result.replace(singleBracePattern, value);
      result = result.replace(doubleBracePattern, value);
    }

    return result;
  }

  /**
   * Process a template with full context injection
   */
  static processTemplate(template: string, context: TemplateContext): string {
    const variables = TemplateVariableResolver.resolveAll(context);
    return this.replaceVariables(template, variables);
  }

  /**
   * Create a file context from file path and content
   */
  static createFileContext(
    filePath: string,
    content: string
  ): NonNullable<TemplateContext['file']> {
    const normalizedPath = filePath.replace(/\\/g, '/');
    const pathParts = normalizedPath.split('/');
    const fileName = pathParts[pathParts.length - 1];
    if (!fileName) {
      throw new Error('Invalid file path');
    }
    const extension = fileName.includes('.')
      ? fileName.split('.').pop() || ''
      : '';
    const directory = pathParts.slice(0, -1).join('/');

    return {
      path: filePath,
      name: fileName,
      extension,
      directory,
      relativePath: normalizedPath,
      size: content.length,
      lastModified: new Date().toISOString(),
    };
  }

  /**
   * Create a code context from content and language
   */
  static createCodeContext(
    content: string,
    language: string,
    selectedContent?: string
  ): NonNullable<TemplateContext['code']> {
    const lines = content.split('\n');

    return {
      content,
      language,
      lineCount: lines.length,
      ...(selectedContent && { selectedContent }),
    };
  }

  /**
   * Create a repository context from repository data
   */
  static createRepositoryContext(repoData: {
    name: string;
    provider: 'github' | 'gitlab';
    defaultBranch: string;
    url?: string;
    description?: string;
    language?: string;
    isPrivate?: boolean;
  }): TemplateContext['repository'] {
    return repoData;
  }

  /**
   * Create an analysis context
   */
  static createAnalysisContext(analysisData: {
    id: string;
    commitSha: string;
    branch: string;
    triggeredBy?: string;
    techStack?: string[];
    framework?: string;
  }): TemplateContext['analysis'] {
    return analysisData;
  }

  /**
   * Build a complete template context from individual components
   */
  static buildContext(options: {
    repository?: Parameters<typeof PromptTemplater.createRepositoryContext>[0];
    file?: { path: string; content: string };
    code?: { content: string; language: string; selectedContent?: string };
    analysis?: Parameters<typeof PromptTemplater.createAnalysisContext>[0];
    custom?: Record<string, string | number | boolean>;
  }): TemplateContext {
    const context: TemplateContext = {};

    if (options.repository) {
      const repoContext = this.createRepositoryContext(options.repository);
      if (repoContext) {
        context.repository = repoContext;
      }
    }

    if (options.file) {
      context.file = PromptTemplater.createFileContext(
        options.file.path,
        options.file.content
      );
    }

    if (options.code) {
      context.code = PromptTemplater.createCodeContext(
        options.code.content,
        options.code.language,
        options.code.selectedContent
      );
    }

    if (options.analysis) {
      const analysisContext = this.createAnalysisContext(options.analysis);
      if (analysisContext) {
        context.analysis = analysisContext;
      }
    }

    if (options.custom) {
      context.custom = options.custom;
    }

    return context;
  }

  /**
   * Get available variables from a context
   */
  static getAvailableVariables(context: TemplateContext): string[] {
    const variables = TemplateVariableResolver.resolveAll(context);
    return Object.keys(variables).sort();
  }

  /**
   * Find unused variables in a template
   */
  static findUnusedVariables(
    template: string,
    context: TemplateContext
  ): string[] {
    const availableVariables = this.getAvailableVariables(context);
    const usedVariables = new Set<string>();

    // Find variables used in template
    const variablePattern = /\{\{?([A-Z_][A-Z0-9_]*)\}?\}/g;
    let match;

    while ((match = variablePattern.exec(template)) !== null) {
      const variable = match[1];
      if (variable) {
        usedVariables.add(variable);
      }
    }

    return availableVariables.filter(
      (variable) => !usedVariables.has(variable)
    );
  }

  /**
   * Find missing variables in a template
   */
  static findMissingVariables(
    template: string,
    context: TemplateContext
  ): string[] {
    const availableVariables = new Set(this.getAvailableVariables(context));
    const missingVariables = new Set<string>();

    // Find variables used in template
    const variablePattern = /\{\{?([A-Z_][A-Z0-9_]*)\}?\}/g;
    let match;

    while ((match = variablePattern.exec(template)) !== null) {
      const variable = match[1];
      if (variable && !availableVariables.has(variable)) {
        missingVariables.add(variable);
      }
    }

    return Array.from(missingVariables).sort();
  }

  /**
   * Validate a template against a context
   */
  static validateTemplate(
    template: string,
    context: TemplateContext
  ): {
    valid: boolean;
    missingVariables: string[];
    unusedVariables: string[];
    availableVariables: string[];
  } {
    const missingVariables = this.findMissingVariables(template, context);
    const unusedVariables = this.findUnusedVariables(template, context);
    const availableVariables = this.getAvailableVariables(context);

    return {
      valid: missingVariables.length === 0,
      missingVariables,
      unusedVariables,
      availableVariables,
    };
  }
}

export default PromptTemplater;
