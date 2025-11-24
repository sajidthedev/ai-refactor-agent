// Shared types for all suggestors
export interface Suggestion {
  id: string;
  type: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  reasoning?: string;
  impact: string;
  effort: 'low' | 'medium' | 'high';
  line?: number;
  column?: number;
  lineStart?: number;
  lineEnd?: number;
  benefits?: string[];
  risks?: string[];
  tags?: string[];
}

export interface DocArtifact {
  id: string;
  type: 'diff' | 'file' | 'snippet' | 'documentation' | 'config';
  title: string;
  description: string;
  content: string;
  originalContent?: string;
  filePath?: string;
  language?: string;
  metadata?: Record<string, any>;
}

export interface SuggestorResult {
  suggestions: Suggestion[];
  artifacts: DocArtifact[];
  summary: string;
}

// Common utility functions
export function createSuggestion(
  type: string,
  priority: Suggestion['priority'],
  title: string,
  description: string,
  impact: string,
  effort: Suggestion['effort'],
  options?: Partial<Suggestion>
): Suggestion {
  return {
    id: `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type,
    priority,
    title,
    description,
    impact,
    effort,
    ...options,
  };
}

export function createArtifact(
  type: DocArtifact['type'],
  title: string,
  description: string,
  content: string,
  options?: Partial<DocArtifact>
): DocArtifact {
  return {
    id: `artifact-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type,
    title,
    description,
    content,
    ...options,
  };
}

export function generateSummary(
  suggestions: Suggestion[],
  artifactCount: number,
  context?: string
): string {
  const totalSuggestions = suggestions.length;
  const criticalCount = suggestions.filter(
    (s) => s.priority === 'critical'
  ).length;
  const highCount = suggestions.filter((s) => s.priority === 'high').length;
  const mediumCount = suggestions.filter((s) => s.priority === 'medium').length;
  const lowCount = suggestions.filter((s) => s.priority === 'low').length;

  let summary = `Found ${totalSuggestions} improvement suggestions`;

  if (context) {
    summary += ` for ${context}`;
  }

  if (totalSuggestions === 0) {
    return `${summary}. Code appears to follow best practices.`;
  }

  const priorityBreakdown = [];
  if (criticalCount > 0) priorityBreakdown.push(`${criticalCount} critical`);
  if (highCount > 0) priorityBreakdown.push(`${highCount} high`);
  if (mediumCount > 0) priorityBreakdown.push(`${mediumCount} medium`);
  if (lowCount > 0) priorityBreakdown.push(`${lowCount} low`);

  if (priorityBreakdown.length > 0) {
    summary += ` (${priorityBreakdown.join(', ')} priority)`;
  }

  if (artifactCount > 0) {
    summary += `. Generated ${artifactCount} artifacts with implementation details`;
  }

  if (criticalCount > 0) {
    summary += '. Immediate attention recommended for critical issues';
  } else if (highCount > 0) {
    summary += '. High-priority improvements available';
  }

  return `${summary}.`;
}
