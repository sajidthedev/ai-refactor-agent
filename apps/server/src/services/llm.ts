import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import { config } from '../env';

// Token counting utility (rough estimation)
function estimateTokens(text: string): number {
  // Rough estimation: ~4 characters per token for English text
  return Math.ceil(text.length / 4);
}

// Text truncation utility to stay within token limits
function truncateToTokenLimit(text: string, maxTokens: number): string {
  const estimatedTokens = estimateTokens(text);
  if (estimatedTokens <= maxTokens) {
    return text;
  }

  // Calculate approximate character limit
  const maxChars = maxTokens * 4;
  const truncated = text.substring(0, maxChars);

  // Try to truncate at a reasonable boundary (sentence, line, or word)
  const sentenceEnd = truncated.lastIndexOf('.');
  const lineEnd = truncated.lastIndexOf('\n');
  const wordEnd = truncated.lastIndexOf(' ');

  const bestEnd = Math.max(sentenceEnd, lineEnd, wordEnd);
  return bestEnd > maxChars * 0.8 ? truncated.substring(0, bestEnd) : truncated;
}

// Simple retry utility
async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt === maxRetries) {
        throw lastError;
      }

      // Exponential backoff with jitter
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

// Minimal OpenAI integration function
export interface RunLLMParams {
  /** System prompt that sets the AI's role and behavior */
  systemPrompt: string;
  /** User prompt containing the actual request/question */
  userPrompt: string;
  /** Temperature for response creativity (0.0 = deterministic, 1.0 = very creative) */
  temperature?: number;
}

/**
 * Minimal OpenAI integration function using GPT-4
 *
 * Features:
 * - Uses latest GPT-4 model (GPT-4 Omni)
 * - Automatic token budgeting with <16K token limit via intelligent truncation
 * - Built-in retry mechanism with exponential backoff (up to 3 retries)
 * - Input validation and error handling
 *
 * @param params - Configuration object with system prompt, user prompt, and optional temperature
 * @returns Promise<string> - The AI's response as a string
 *
 * @example
 * ```typescript
 * const response = await runLLM({
 *   systemPrompt: "You are a helpful coding assistant.",
 *   userPrompt: "Write a TypeScript function to reverse a string.",
 *   temperature: 0.3
 * });
 * ```
 *
 * @throws {Error} When API key is invalid, request fails after retries, or response is empty
 */
export async function runLLM({
  systemPrompt,
  userPrompt,
  temperature = 0.7,
}: RunLLMParams): Promise<string> {
  const client = new OpenAI({
    apiKey: config.OPENAI_API_KEY,
  });

  // Token budgeting: keep total under 16K tokens
  const maxSystemTokens = 4000;
  const maxUserTokens = 10000;

  const truncatedSystemPrompt = truncateToTokenLimit(
    systemPrompt,
    maxSystemTokens
  );
  const truncatedUserPrompt = truncateToTokenLimit(userPrompt, maxUserTokens);

  const totalInputTokens =
    estimateTokens(truncatedSystemPrompt) + estimateTokens(truncatedUserPrompt);

  if (totalInputTokens > 14000) {
    // 16K - 2K reserved
    console.warn(
      `Input tokens (${totalInputTokens}) approaching limit, further truncating user prompt`
    );
    const remainingUserTokens = 14000 - estimateTokens(truncatedSystemPrompt);
    const finalUserPrompt = truncateToTokenLimit(
      userPrompt,
      remainingUserTokens
    );

    return withRetry(async () => {
      const completion = await client.chat.completions.create({
        model: 'gpt-4o', // Latest GPT-4 model (GPT-4 Omni)
        messages: [
          {
            role: 'system',
            content: truncatedSystemPrompt,
          },
          {
            role: 'user',
            content: finalUserPrompt,
          },
        ],
        temperature,
        max_tokens: 4096,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response content from OpenAI');
      }

      return content;
    });
  }

  return withRetry(async () => {
    const completion = await client.chat.completions.create({
      model: 'gpt-4o', // Latest GPT-4 model (GPT-4 Omni)
      messages: [
        {
          role: 'system',
          content: truncatedSystemPrompt,
        },
        {
          role: 'user',
          content: truncatedUserPrompt,
        },
      ],
      temperature,
      max_tokens: 4096,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response content from OpenAI');
    }

    return content;
  });
}

// Core types for LLM operations
export interface CodeFile {
  path: string;
  content: string;
  language?: string;
}

export interface RefactorAnalysisInput {
  files: CodeFile[];
  analysisType:
    | 'security'
    | 'performance'
    | 'maintainability'
    | 'best-practices'
    | 'all';
  contextInfo?: {
    projectType?: string;
    framework?: string;
    description?: string;
  };
}

export interface RefactorSuggestion {
  file: string;
  line: number;
  endLine?: number;
  severity: 'high' | 'medium' | 'low';
  category: 'security' | 'performance' | 'maintainability' | 'style' | 'bug';
  title: string;
  description: string;
  suggestedCode?: string;
  reasoning: string;
  confidence: number; // 0-1
}

export interface RefactorAnalysisOutput {
  suggestions: RefactorSuggestion[];
  summary: {
    totalIssues: number;
    highPriority: number;
    mediumPriority: number;
    lowPriority: number;
    categories: Record<string, number>;
  };
  metadata: {
    provider: string;
    model: string;
    analysisTime: number;
    tokensUsed?: number;
  };
}

export interface DocGenInput {
  files: CodeFile[];
  docType: 'api' | 'readme' | 'technical' | 'user-guide';
  style?: 'formal' | 'casual' | 'technical';
  targetAudience?: 'developers' | 'users' | 'stakeholders';
  contextInfo?: {
    projectName?: string;
    projectDescription?: string;
    version?: string;
  };
}

export interface DocGenOutput {
  documentation: string;
  sections: Array<{
    title: string;
    content: string;
    type:
      | 'overview'
      | 'installation'
      | 'usage'
      | 'api'
      | 'examples'
      | 'contributing';
  }>;
  metadata: {
    provider: string;
    model: string;
    generationTime: number;
    tokensUsed?: number;
  };
}

export interface LLMProvider {
  name: string;
  runRefactorAnalysis(
    input: RefactorAnalysisInput
  ): Promise<RefactorAnalysisOutput>;
  runRefactorAnalysisStream(
    input: RefactorAnalysisInput
  ): AsyncIterable<Partial<RefactorAnalysisOutput>>;
  runDocGen(input: DocGenInput): Promise<DocGenOutput>;
  runDocGenStream(input: DocGenInput): AsyncIterable<Partial<DocGenOutput>>;
}

// Rate limiting implementation
class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRate: number; // tokens per second

  constructor(maxTokens: number = 100, refillRate: number = 10) {
    this.maxTokens = maxTokens;
    this.refillRate = refillRate;
    this.tokens = maxTokens;
    this.lastRefill = Date.now();
  }

  async acquire(tokens: number = 1): Promise<void> {
    this.refill();

    if (this.tokens >= tokens) {
      this.tokens -= tokens;
      return;
    }

    // Wait for tokens to refill
    const waitTime = Math.ceil(
      ((tokens - this.tokens) / this.refillRate) * 1000
    );
    await new Promise((resolve) => setTimeout(resolve, waitTime));

    this.refill();
    if (this.tokens >= tokens) {
      this.tokens -= tokens;
    } else {
      throw new Error('Rate limit exceeded');
    }
  }

  private refill(): void {
    const now = Date.now();
    const timePassed = (now - this.lastRefill) / 1000;
    const tokensToAdd = Math.floor(timePassed * this.refillRate);

    if (tokensToAdd > 0) {
      this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
      this.lastRefill = now;
    }
  }
}

// Prompt builders
export class PromptBuilder {
  static buildRefactorAnalysisPrompt(input: RefactorAnalysisInput): string {
    const { files, analysisType, contextInfo } = input;

    let prompt = `You are an expert code reviewer and software architect. Analyze the provided code for potential improvements and issues.

## Analysis Request
- **Type**: ${analysisType === 'all' ? 'Comprehensive analysis (security, performance, maintainability, best practices)' : analysisType}
- **Project Context**: ${contextInfo?.projectType || 'Unknown'} ${contextInfo?.framework ? `using ${contextInfo.framework}` : ''}
${contextInfo?.description ? `- **Description**: ${contextInfo.description}` : ''}

## Instructions
1. Analyze each file for issues related to the requested analysis type
2. Provide specific, actionable suggestions with exact line numbers
3. Include suggested code improvements where applicable
4. Rate each suggestion's severity (high/medium/low) and confidence (0-1)
5. Focus on practical improvements that add real value

## Output Format
Return a JSON object with this structure:
\`\`\`json
{
  "suggestions": [
    {
      "file": "path/to/file.js",
      "line": 15,
      "endLine": 18,
      "severity": "high",
      "category": "security",
      "title": "Brief issue title",
      "description": "Detailed explanation of the issue",
      "suggestedCode": "// Improved code here",
      "reasoning": "Why this change improves the code",
      "confidence": 0.95
    }
  ]
}
\`\`\`

## Code Files to Analyze:

`;

    files.forEach((file, index) => {
      prompt += `### File ${index + 1}: ${file.path}\n`;
      if (file.language) {
        prompt += `**Language**: ${file.language}\n`;
      }
      prompt += `\`\`\`${file.language || 'text'}\n${file.content}\n\`\`\`\n\n`;
    });

    prompt += `## Analysis Guidelines
- Be specific and actionable
- Consider the project context and framework
- Prioritize high-impact improvements
- Avoid nitpicky style suggestions unless specifically requested
- Include performance implications where relevant
- Consider security best practices
- Think about maintainability and readability

Analyze the code and provide your suggestions in the JSON format specified above.`;

    return prompt;
  }

  static buildDocGenPrompt(input: DocGenInput): string {
    const {
      files,
      docType,
      style = 'technical',
      targetAudience = 'developers',
      contextInfo,
    } = input;

    let prompt = `You are a technical documentation expert. Generate comprehensive, well-structured documentation for the provided codebase.

## Documentation Request
- **Type**: ${docType}
- **Style**: ${style}
- **Target Audience**: ${targetAudience}
${contextInfo?.projectName ? `- **Project**: ${contextInfo.projectName}` : ''}
${contextInfo?.projectDescription ? `- **Description**: ${contextInfo.projectDescription}` : ''}
${contextInfo?.version ? `- **Version**: ${contextInfo.version}` : ''}

## Documentation Guidelines
### For ${docType} documentation:
${this.getDocTypeGuidelines(docType)}

### Style Guidelines (${style}):
${this.getStyleGuidelines(style)}

### Target Audience (${targetAudience}):
${this.getAudienceGuidelines(targetAudience)}

## Code Files:

`;

    files.forEach((file, index) => {
      prompt += `### File ${index + 1}: ${file.path}\n`;
      if (file.language) {
        prompt += `**Language**: ${file.language}\n`;
      }
      prompt += `\`\`\`${file.language || 'text'}\n${file.content}\n\`\`\`\n\n`;
    });

    prompt += `## Output Format
Return a JSON object with this structure:
\`\`\`json
{
  "documentation": "Complete documentation as markdown",
  "sections": [
    {
      "title": "Section Title",
      "content": "Section content in markdown",
      "type": "overview"
    }
  ]
}
\`\`\`

Generate comprehensive, well-structured documentation that follows the guidelines above.`;

    return prompt;
  }

  private static getDocTypeGuidelines(docType: string): string {
    switch (docType) {
      case 'api':
        return '- Document all public APIs, endpoints, methods\n- Include request/response examples\n- Specify parameters, return values, error codes\n- Add authentication and rate limiting info';
      case 'readme':
        return '- Include project overview and purpose\n- Add installation and setup instructions\n- Provide usage examples\n- Include contribution guidelines\n- Add license and contact information';
      case 'technical':
        return '- Explain architecture and design decisions\n- Document data flows and system interactions\n- Include deployment and configuration details\n- Add troubleshooting guides';
      case 'user-guide':
        return '- Focus on user workflows and tasks\n- Include step-by-step instructions\n- Add screenshots or diagrams where helpful\n- Provide FAQ and troubleshooting';
      default:
        return '- Create comprehensive documentation\n- Include relevant examples\n- Structure content logically';
    }
  }

  private static getStyleGuidelines(style: string): string {
    switch (style) {
      case 'formal':
        return '- Use professional, technical language\n- Include precise terminology\n- Structure with clear headings and sections\n- Minimize colloquialisms';
      case 'casual':
        return '- Use friendly, approachable language\n- Include analogies and examples\n- Add humor where appropriate\n- Make it conversational';
      case 'technical':
        return '- Use industry-standard terminology\n- Include technical details and specifications\n- Focus on accuracy and completeness\n- Reference standards and best practices';
      default:
        return '- Use clear, professional language\n- Balance technical accuracy with readability';
    }
  }

  private static getAudienceGuidelines(audience: string): string {
    switch (audience) {
      case 'developers':
        return '- Include technical implementation details\n- Add code examples and snippets\n- Reference development tools and workflows\n- Assume programming knowledge';
      case 'users':
        return '- Focus on practical usage and benefits\n- Minimize technical jargon\n- Include visual aids where helpful\n- Provide clear step-by-step instructions';
      case 'stakeholders':
        return '- Emphasize business value and impact\n- Include high-level overviews\n- Focus on outcomes and benefits\n- Minimize technical implementation details';
      default:
        return '- Balance technical detail with accessibility\n- Include relevant examples for the context';
    }
  }
}

// OpenAI Provider Implementation
class OpenAIProvider implements LLMProvider {
  name = 'openai';
  private client: OpenAI;
  private rateLimiter: RateLimiter;

  constructor() {
    this.client = new OpenAI({
      apiKey: config.OPENAI_API_KEY,
    });
    this.rateLimiter = new RateLimiter(50, 5); // 50 tokens, 5 per second
  }

  async runRefactorAnalysis(
    input: RefactorAnalysisInput
  ): Promise<RefactorAnalysisOutput> {
    await this.rateLimiter.acquire(10);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildRefactorAnalysisPrompt(input);

    try {
      const completion = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content:
              'You are an expert code reviewer. Always respond with valid JSON as requested.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.1,
        max_tokens: 4000,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      // Parse JSON response
      const jsonMatch =
        content.match(/```json\n([\s\S]*?)\n```/) ||
        content.match(/```\n([\s\S]*?)\n```/);
      const jsonContent = jsonMatch ? jsonMatch[1] : content;

      let parsedResponse;
      try {
        if (jsonContent) {
          parsedResponse = JSON.parse(jsonContent);
        } else {
          throw new Error('No JSON content found');
        }
      } catch {
        // Fallback: try to parse the entire content
        parsedResponse = JSON.parse(content);
      }

      const suggestions = parsedResponse.suggestions || [];
      const summary = this.generateSummary(suggestions);

      return {
        suggestions,
        summary,
        metadata: {
          provider: this.name,
          model: 'gpt-4-turbo-preview',
          analysisTime: Date.now() - startTime,
          ...(completion.usage?.total_tokens && {
            tokensUsed: completion.usage.total_tokens,
          }),
        },
      };
    } catch (error) {
      console.error('OpenAI refactor analysis failed:', error);
      throw new Error(`OpenAI analysis failed: ${error}`);
    }
  }

  async *runRefactorAnalysisStream(
    input: RefactorAnalysisInput
  ): AsyncIterable<Partial<RefactorAnalysisOutput>> {
    await this.rateLimiter.acquire(10);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildRefactorAnalysisPrompt(input);

    try {
      const stream = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content:
              'You are an expert code reviewer. Always respond with valid JSON as requested.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.1,
        max_tokens: 4000,
        stream: true,
      });

      let accumulatedContent = '';

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || '';
        accumulatedContent += content;

        // Try to parse partial JSON periodically
        if (content.includes('}') || content.includes(']')) {
          try {
            const jsonMatch =
              accumulatedContent.match(/```json\n([\s\S]*?)\n```/) ||
              accumulatedContent.match(/```\n([\s\S]*?)\n```/);
            const jsonContent = jsonMatch ? jsonMatch[1] : accumulatedContent;

            if (jsonContent) {
              const parsedResponse = JSON.parse(jsonContent);
              const suggestions = parsedResponse.suggestions || [];
              const summary = this.generateSummary(suggestions);

              yield {
                suggestions,
                summary,
                metadata: {
                  provider: this.name,
                  model: 'gpt-4-turbo-preview',
                  analysisTime: Date.now() - startTime,
                },
              };
            }
          } catch {
            // Continue accumulating if JSON isn't complete yet
          }
        }
      }
    } catch (error) {
      console.error('OpenAI streaming analysis failed:', error);
      throw new Error(`OpenAI streaming analysis failed: ${error}`);
    }
  }

  async runDocGen(input: DocGenInput): Promise<DocGenOutput> {
    await this.rateLimiter.acquire(15);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildDocGenPrompt(input);

    try {
      const completion = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content:
              'You are a technical documentation expert. Always respond with valid JSON containing markdown documentation.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 4000,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      // Parse JSON response
      const jsonMatch =
        content.match(/```json\n([\s\S]*?)\n```/) ||
        content.match(/```\n([\s\S]*?)\n```/);
      const jsonContent = jsonMatch ? jsonMatch[1] : content;

      let parsedResponse;
      try {
        if (jsonContent) {
          parsedResponse = JSON.parse(jsonContent);
        } else {
          throw new Error('No JSON content found');
        }
      } catch {
        parsedResponse = JSON.parse(content);
      }

      return {
        documentation: parsedResponse.documentation || '',
        sections: parsedResponse.sections || [],
        metadata: {
          provider: this.name,
          model: 'gpt-4-turbo-preview',
          generationTime: Date.now() - startTime,
          ...(completion.usage?.total_tokens && {
            tokensUsed: completion.usage.total_tokens,
          }),
        },
      };
    } catch (error) {
      console.error('OpenAI doc generation failed:', error);
      throw new Error(`OpenAI doc generation failed: ${error}`);
    }
  }

  async *runDocGenStream(
    input: DocGenInput
  ): AsyncIterable<Partial<DocGenOutput>> {
    await this.rateLimiter.acquire(15);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildDocGenPrompt(input);

    try {
      const stream = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content:
              'You are a technical documentation expert. Always respond with valid JSON containing markdown documentation.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 4000,
        stream: true,
      });

      let accumulatedContent = '';

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || '';
        accumulatedContent += content;

        // Try to parse partial JSON
        if (content.includes('}') || content.includes(']')) {
          try {
            const jsonMatch =
              accumulatedContent.match(/```json\n([\s\S]*?)\n```/) ||
              accumulatedContent.match(/```\n([\s\S]*?)\n```/);
            const jsonContent = jsonMatch ? jsonMatch[1] : accumulatedContent;

            if (jsonContent) {
              const parsedResponse = JSON.parse(jsonContent);

              yield {
                documentation: parsedResponse.documentation || '',
                sections: parsedResponse.sections || [],
                metadata: {
                  provider: this.name,
                  model: 'gpt-4-turbo-preview',
                  generationTime: Date.now() - startTime,
                },
              };
            }
          } catch {
            // Continue if JSON isn't complete
          }
        }
      }
    } catch (error) {
      console.error('OpenAI streaming doc generation failed:', error);
      throw new Error(`OpenAI streaming doc generation failed: ${error}`);
    }
  }

  private generateSummary(suggestions: RefactorSuggestion[]) {
    const summary = {
      totalIssues: suggestions.length,
      highPriority: suggestions.filter((s) => s.severity === 'high').length,
      mediumPriority: suggestions.filter((s) => s.severity === 'medium').length,
      lowPriority: suggestions.filter((s) => s.severity === 'low').length,
      categories: {} as Record<string, number>,
    };

    suggestions.forEach((suggestion) => {
      summary.categories[suggestion.category] =
        (summary.categories[suggestion.category] || 0) + 1;
    });

    return summary;
  }
}

// Gemini Provider Implementation
class GeminiProvider implements LLMProvider {
  name = 'gemini';
  private client: GoogleGenerativeAI;
  private rateLimiter: RateLimiter;

  constructor() {
    this.client = new GoogleGenerativeAI(config.GEMINI_API_KEY);
    this.rateLimiter = new RateLimiter(30, 3); // 30 tokens, 3 per second
  }

  async runRefactorAnalysis(
    input: RefactorAnalysisInput
  ): Promise<RefactorAnalysisOutput> {
    await this.rateLimiter.acquire(10);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildRefactorAnalysisPrompt(input);

    try {
      const model = this.client.getGenerativeModel({ model: 'gemini-1.5-pro' });

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 4000,
        },
      });

      const content = result.response.text();
      if (!content) {
        throw new Error('No response from Gemini');
      }

      // Parse JSON response
      const jsonMatch =
        content.match(/```json\n([\s\S]*?)\n```/) ||
        content.match(/```\n([\s\S]*?)\n```/);
      const jsonContent = jsonMatch ? jsonMatch[1] : content;

      let parsedResponse;
      try {
        if (jsonContent) {
          parsedResponse = JSON.parse(jsonContent);
        } else {
          throw new Error('No JSON content found');
        }
      } catch {
        parsedResponse = JSON.parse(content);
      }

      const suggestions = parsedResponse.suggestions || [];
      const summary = this.generateSummary(suggestions);

      return {
        suggestions,
        summary,
        metadata: {
          provider: this.name,
          model: 'gemini-1.5-pro',
          analysisTime: Date.now() - startTime,
          // Note: Gemini usage metadata may not be available in all SDK versions
        },
      };
    } catch (error) {
      console.error('Gemini refactor analysis failed:', error);
      throw new Error(`Gemini analysis failed: ${error}`);
    }
  }

  async *runRefactorAnalysisStream(
    input: RefactorAnalysisInput
  ): AsyncIterable<Partial<RefactorAnalysisOutput>> {
    await this.rateLimiter.acquire(10);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildRefactorAnalysisPrompt(input);

    try {
      const model = this.client.getGenerativeModel({ model: 'gemini-1.5-pro' });

      const result = await model.generateContentStream({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 4000,
        },
      });

      let accumulatedContent = '';

      for await (const chunk of result.stream) {
        const content = chunk.text();
        accumulatedContent += content;

        // Try to parse partial JSON
        if (content.includes('}') || content.includes(']')) {
          try {
            const jsonMatch =
              accumulatedContent.match(/```json\n([\s\S]*?)\n```/) ||
              accumulatedContent.match(/```\n([\s\S]*?)\n```/);
            const jsonContent = jsonMatch ? jsonMatch[1] : accumulatedContent;

            if (jsonContent) {
              const parsedResponse = JSON.parse(jsonContent);
              const suggestions = parsedResponse.suggestions || [];
              const summary = this.generateSummary(suggestions);

              yield {
                suggestions,
                summary,
                metadata: {
                  provider: this.name,
                  model: 'gemini-1.5-pro',
                  analysisTime: Date.now() - startTime,
                },
              };
            }
          } catch {
            // Continue if JSON isn't complete
          }
        }
      }
    } catch (error) {
      console.error('Gemini streaming analysis failed:', error);
      throw new Error(`Gemini streaming analysis failed: ${error}`);
    }
  }

  async runDocGen(input: DocGenInput): Promise<DocGenOutput> {
    await this.rateLimiter.acquire(15);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildDocGenPrompt(input);

    try {
      const model = this.client.getGenerativeModel({ model: 'gemini-1.5-pro' });

      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4000,
        },
      });

      const content = result.response.text();
      if (!content) {
        throw new Error('No response from Gemini');
      }

      // Parse JSON response
      const jsonMatch =
        content.match(/```json\n([\s\S]*?)\n```/) ||
        content.match(/```\n([\s\S]*?)\n```/);
      const jsonContent = jsonMatch ? jsonMatch[1] : content;

      let parsedResponse;
      try {
        if (jsonContent) {
          parsedResponse = JSON.parse(jsonContent);
        } else {
          throw new Error('No JSON content found');
        }
      } catch {
        parsedResponse = JSON.parse(content);
      }

      return {
        documentation: parsedResponse.documentation || '',
        sections: parsedResponse.sections || [],
        metadata: {
          provider: this.name,
          model: 'gemini-1.5-pro',
          generationTime: Date.now() - startTime,
          // Note: Gemini usage metadata may not be available in all SDK versions
        },
      };
    } catch (error) {
      console.error('Gemini doc generation failed:', error);
      throw new Error(`Gemini doc generation failed: ${error}`);
    }
  }

  async *runDocGenStream(
    input: DocGenInput
  ): AsyncIterable<Partial<DocGenOutput>> {
    await this.rateLimiter.acquire(15);

    const startTime = Date.now();
    const prompt = PromptBuilder.buildDocGenPrompt(input);

    try {
      const model = this.client.getGenerativeModel({ model: 'gemini-1.5-pro' });

      const result = await model.generateContentStream({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4000,
        },
      });

      let accumulatedContent = '';

      for await (const chunk of result.stream) {
        const content = chunk.text();
        accumulatedContent += content;

        // Try to parse partial JSON
        if (content.includes('}') || content.includes(']')) {
          try {
            const jsonMatch =
              accumulatedContent.match(/```json\n([\s\S]*?)\n```/) ||
              accumulatedContent.match(/```\n([\s\S]*?)\n```/);
            const jsonContent = jsonMatch ? jsonMatch[1] : accumulatedContent;

            if (jsonContent) {
              const parsedResponse = JSON.parse(jsonContent);

              yield {
                documentation: parsedResponse.documentation || '',
                sections: parsedResponse.sections || [],
                metadata: {
                  provider: this.name,
                  model: 'gemini-1.5-pro',
                  generationTime: Date.now() - startTime,
                },
              };
            }
          } catch {
            // Continue if JSON isn't complete
          }
        }
      }
    } catch (error) {
      console.error('Gemini streaming doc generation failed:', error);
      throw new Error(`Gemini streaming doc generation failed: ${error}`);
    }
  }

  private generateSummary(suggestions: RefactorSuggestion[]) {
    const summary = {
      totalIssues: suggestions.length,
      highPriority: suggestions.filter((s) => s.severity === 'high').length,
      mediumPriority: suggestions.filter((s) => s.severity === 'medium').length,
      lowPriority: suggestions.filter((s) => s.severity === 'low').length,
      categories: {} as Record<string, number>,
    };

    suggestions.forEach((suggestion) => {
      summary.categories[suggestion.category] =
        (summary.categories[suggestion.category] || 0) + 1;
    });

    return summary;
  }
}

// Main LLM Service
export class LLMService {
  private provider: LLMProvider;

  constructor(providerName?: string) {
    const selectedProvider = providerName || config.LLM_PROVIDER || 'openai';

    switch (selectedProvider.toLowerCase()) {
      case 'openai':
        this.provider = new OpenAIProvider();
        break;
      case 'gemini':
        this.provider = new GeminiProvider();
        break;
      default:
        throw new Error(`Unsupported LLM provider: ${selectedProvider}`);
    }
  }

  async runRefactorAnalysis(
    input: RefactorAnalysisInput
  ): Promise<RefactorAnalysisOutput> {
    return this.provider.runRefactorAnalysis(input);
  }

  async *runRefactorAnalysisStream(
    input: RefactorAnalysisInput
  ): AsyncIterable<Partial<RefactorAnalysisOutput>> {
    yield* this.provider.runRefactorAnalysisStream(input);
  }

  async runDocGen(input: DocGenInput): Promise<DocGenOutput> {
    return this.provider.runDocGen(input);
  }

  async *runDocGenStream(
    input: DocGenInput
  ): AsyncIterable<Partial<DocGenOutput>> {
    yield* this.provider.runDocGenStream(input);
  }

  getProviderName(): string {
    return this.provider.name;
  }
}

// Export everything
export { GeminiProvider, OpenAIProvider, RateLimiter };

// Default export
export default LLMService;
