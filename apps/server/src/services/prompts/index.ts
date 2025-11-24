import * as fs from 'fs';
import * as path from 'path';
import PromptTemplater, { TemplateContext } from '../../utils/templater';

/**
 * Prompt template manager for loading and processing LLM prompts
 */
export class PromptTemplateManager {
  private static promptsDir = __dirname; // This is already the prompts directory
  private static cache = new Map<string, string>();

  /**
   * Load a prompt template from file
   * @param templateName - Name of the template file (without .txt extension)
   * @returns The prompt template content
   */
  static loadTemplate(templateName: string): string {
    // Check cache first
    if (this.cache.has(templateName)) {
      return this.cache.get(templateName)!;
    }

    const templatePath = path.join(this.promptsDir, `${templateName}.txt`);

    try {
      const content = fs.readFileSync(templatePath, 'utf-8');
      this.cache.set(templateName, content);
      return content;
    } catch (error) {
      throw new Error(
        `Failed to load prompt template '${templateName}': ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Process a user prompt template by replacing placeholders
   * @param templateName - Name of the template file
   * @param variables - Variables to replace in the template
   * @returns Processed prompt with variables replaced
   */
  static processTemplate(
    templateName: string,
    variables: Record<string, string>
  ): string {
    let template = this.loadTemplate(templateName);

    // Replace variables in the format {VARIABLE_NAME}
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{${key.toUpperCase()}}`;
      template = template.replace(new RegExp(placeholder, 'g'), value);
    }

    return template;
  }

  /**
   * Process a template with full context using the templater
   * @param templateName - Name of the template file
   * @param context - Template context with repository, file, code, and analysis data
   * @returns Processed prompt with context variables replaced
   */
  static processTemplateWithContext(
    templateName: string,
    context: TemplateContext
  ): string {
    const template = this.loadTemplate(templateName);
    return PromptTemplater.processTemplate(template, context);
  }

  /**
   * Get the system prompt for refactoring
   * @returns Refactoring system prompt
   */
  static getRefactorSystemPrompt(): string {
    return this.loadTemplate('refactor.system');
  }

  /**
   * Get Vue.js refactoring user prompt with code content
   * @param codeContent - The Vue.js code to analyze
   * @returns Processed Vue refactoring prompt
   */
  static getVueRefactorPrompt(codeContent: string): string {
    return this.processTemplate('refactor.user.vue', {
      CODE_CONTENT: codeContent,
    });
  }

  /**
   * Get Node.js/Express refactoring user prompt with code content
   * @param codeContent - The Node.js code to analyze
   * @returns Processed Node.js refactoring prompt
   */
  static getNodeRefactorPrompt(codeContent: string): string {
    return this.processTemplate('refactor.user.node', {
      CODE_CONTENT: codeContent,
    });
  }

  /**
   * Get documentation generation user prompt with code content
   * @param codeContent - The code to document
   * @returns Processed documentation prompt
   */
  static getDocsPrompt(codeContent: string): string {
    return this.processTemplate('docs.user', {
      CODE_CONTENT: codeContent,
    });
  }

  /**
   * Create a custom refactoring prompt for specific frameworks
   * @param framework - The framework/technology (e.g., 'react', 'angular', 'python')
   * @param codeContent - The code to analyze
   * @param customInstructions - Additional specific instructions
   * @returns Custom refactoring prompt
   */
  static createCustomRefactorPrompt(
    framework: string,
    codeContent: string,
    customInstructions?: string
  ): string {
    const systemPrompt = this.getRefactorSystemPrompt();
    const additionalInstructions = customInstructions
      ? `\n\n## Additional Instructions:\n${customInstructions}`
      : '';

    return `${systemPrompt}

## Framework Focus: ${framework.charAt(0).toUpperCase() + framework.slice(1)}
${additionalInstructions}

## Code to Analyze:

${codeContent}

Please provide specific, actionable refactoring suggestions with exact unified diff patches for the ${framework} code above.`;
  }

  /**
   * Enhanced method to create context-aware refactoring prompts
   * @param context - Full template context with repository, file, code, and analysis data
   * @param customInstructions - Additional specific instructions
   * @returns Context-aware refactoring prompt
   */
  static createContextualRefactorPrompt(
    context: TemplateContext,
    customInstructions?: string
  ): string {
    const systemPrompt = this.getRefactorSystemPrompt();
    const framework =
      context.analysis?.framework || context.code?.language || 'general';
    const additionalInstructions = customInstructions
      ? `\n\n## Additional Instructions:\n${customInstructions}`
      : '';

    // Create enhanced template with context variables
    const enhancedTemplate = `${systemPrompt}

## Analysis Context:
- Repository: {REPO_NAME} ({REPO_PROVIDER})
- File: {FILE_RELATIVE_PATH}
- Language: {CODE_LANGUAGE}
- Framework: ${framework}
- Branch: {ANALYSIS_BRANCH}
- Commit: {ANALYSIS_COMMIT_SHA}

## Framework Focus: ${framework.charAt(0).toUpperCase() + framework.slice(1)}
${additionalInstructions}

## Code to Analyze:
File: {FILE_RELATIVE_PATH} ({CODE_LINE_COUNT} lines)

{CODE_CONTENT}

Please provide specific, actionable refactoring suggestions with exact unified diff patches for the {CODE_LANGUAGE} code above.`;

    return PromptTemplater.processTemplate(enhancedTemplate, context);
  }

  /**
   * Enhanced documentation prompt with full context
   * @param context - Full template context
   * @returns Context-aware documentation prompt
   */
  static createContextualDocsPrompt(context: TemplateContext): string {
    const baseTemplate = this.loadTemplate('docs.user');

    // Create enhanced template with context variables
    const enhancedTemplate = `## Repository Context:
- Repository: {REPO_NAME} ({REPO_PROVIDER})
- File: {FILE_RELATIVE_PATH}
- Language: {CODE_LANGUAGE}
- Lines: {CODE_LINE_COUNT}

${baseTemplate}`;

    return PromptTemplater.processTemplate(enhancedTemplate, context);
  }

  /**
   * Clear the template cache (useful for development/testing)
   */
  static clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get all available template names
   * @returns Array of available template names
   */
  static getAvailableTemplates(): string[] {
    try {
      const files = fs.readdirSync(this.promptsDir);
      return files
        .filter((file) => file.endsWith('.txt'))
        .map((file) => file.replace('.txt', ''));
    } catch (error) {
      console.warn('Could not read prompts directory:', error);
      return [];
    }
  }

  /**
   * Validate that all required templates exist
   * @returns Object with validation results
   */
  static validateTemplates(): {
    valid: boolean;
    missing: string[];
    available: string[];
  } {
    const requiredTemplates = [
      'refactor.system',
      'refactor.user.vue',
      'refactor.user.node',
      'docs.user',
    ];

    const available = PromptTemplateManager.getAvailableTemplates();
    const missing = requiredTemplates.filter(
      (template) => !available.includes(template)
    );

    return {
      valid: missing.length === 0,
      missing,
      available,
    };
  }
}

// Export convenience functions for common use cases
export const getRefactorSystemPrompt =
  PromptTemplateManager.getRefactorSystemPrompt;
export const getVueRefactorPrompt = PromptTemplateManager.getVueRefactorPrompt;
export const getNodeRefactorPrompt =
  PromptTemplateManager.getNodeRefactorPrompt;
export const getDocsPrompt = PromptTemplateManager.getDocsPrompt;

// Export enhanced context-aware functions
export const createContextualRefactorPrompt =
  PromptTemplateManager.createContextualRefactorPrompt;
export const createContextualDocsPrompt =
  PromptTemplateManager.createContextualDocsPrompt;
export const processTemplateWithContext =
  PromptTemplateManager.processTemplateWithContext;

// Export for external template validation
export const validatePromptTemplates = PromptTemplateManager.validateTemplates;

// Re-export templater types and utilities
export { TemplateContext, PromptTemplater } from '../../utils/templater';

export default PromptTemplateManager;
