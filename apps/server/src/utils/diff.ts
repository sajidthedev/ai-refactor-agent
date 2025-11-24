import { createPatch, applyPatch, ParsedDiff, parsePatch } from 'diff';

/**
 * Interface for suggestion objects
 */
export interface SuggestionData {
  filePath: string;
  startLine: number;
  endLine: number;
  kind: 'refactor' | 'docs';
  title: string;
  description: string;
  diff: string;
  severity: 'info' | 'warn' | 'error';
}

/**
 * Interface for creating suggestions
 */
export interface CreateSuggestionInput {
  filePath: string;
  startLine: number;
  endLine: number;
  title: string;
  description: string;
  diff: string;
  kind?: 'refactor' | 'docs';
  severity?: 'info' | 'warn' | 'error';
}

/**
 * Interface for diff application result
 */
export interface DiffApplicationResult {
  success: boolean;
  result?: string;
  error?: string;
  hunks?: Array<{
    oldStart: number;
    oldLines: number;
    newStart: number;
    newLines: number;
    lines: string[];
  }>;
}

/**
 * Interface for diff preview
 */
export interface DiffPreview {
  original: string;
  modified: string;
  diff: string;
  hunks: Array<{
    oldStart: number;
    oldLines: number;
    newStart: number;
    newLines: number;
    lines: Array<{
      type: 'context' | 'add' | 'remove';
      content: string;
      lineNumber?: number;
    }>;
  }>;
}

/**
 * Create a unified diff patch from old and new strings
 */
export function createUnifiedDiff(
  oldStr: string,
  newStr: string,
  oldFileName: string = 'a/file',
  newFileName: string = 'b/file',
  options?: {
    context?: number;
  }
): string {
  const context = options?.context ?? 3;

  return createPatch(oldFileName, oldStr, newStr, oldFileName, newFileName, {
    context,
  });
}

/**
 * Apply a unified diff patch to a string
 */
export function applyUnifiedDiff(
  originalStr: string,
  diffPatch: string,
  options?: {
    fuzzFactor?: number;
    compareLine?: (
      lineNumber: number,
      line: string,
      operation: string,
      patchContent: string
    ) => boolean;
  }
): DiffApplicationResult {
  try {
    // Parse the diff to extract hunk information
    const parsedDiffs = parsePatch(diffPatch);
    if (parsedDiffs.length === 0 || !parsedDiffs[0]) {
      return {
        success: false,
        error: 'No valid diff hunks found',
      };
    }

    const parsed = parsedDiffs[0];
    const hunks =
      parsed.hunks?.map((hunk) => ({
        oldStart: hunk.oldStart,
        oldLines: hunk.oldLines,
        newStart: hunk.newStart,
        newLines: hunk.newLines,
        lines: hunk.lines,
      })) || [];

    // Apply the patch
    const result = applyPatch(originalStr, diffPatch, options);

    if (result === false) {
      return {
        success: false,
        error: 'Failed to apply patch - content may have changed',
        hunks,
      };
    }

    return {
      success: true,
      result: result as string,
      hunks,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Unknown error applying diff',
    };
  }
}

/**
 * Create a preview of what the diff would look like when applied
 */
export function previewDiff(
  originalStr: string,
  diffPatch: string
): DiffPreview {
  const applicationResult = applyUnifiedDiff(originalStr, diffPatch);
  const modified = applicationResult.success
    ? applicationResult.result!
    : originalStr;

  // Parse the diff to create a detailed preview
  const parsedDiffs = parsePatch(diffPatch);
  const hunks =
    parsedDiffs.length > 0 && parsedDiffs[0]?.hunks
      ? parsedDiffs[0].hunks.map((hunk) => {
          const lines = hunk.lines.map((line, index) => {
            const type =
              line[0] === '+' ? 'add' : line[0] === '-' ? 'remove' : 'context';
            return {
              type: type as 'context' | 'add' | 'remove',
              content: line.substring(1), // Remove the +/- prefix
              lineNumber:
                type === 'remove'
                  ? hunk.oldStart + index
                  : type === 'add'
                    ? hunk.newStart + index
                    : hunk.oldStart + index,
            };
          });

          return {
            oldStart: hunk.oldStart,
            oldLines: hunk.oldLines,
            newStart: hunk.newStart,
            newLines: hunk.newLines,
            lines,
          };
        })
      : [];

  return {
    original: originalStr,
    modified,
    diff: diffPatch,
    hunks,
  };
}

/**
 * Extract line numbers from a unified diff
 */
export function extractDiffLineNumbers(diffPatch: string): {
  startLine: number;
  endLine: number;
} {
  try {
    const parsedDiffs = parsePatch(diffPatch);
    if (
      parsedDiffs.length === 0 ||
      !parsedDiffs[0]?.hunks ||
      parsedDiffs[0].hunks.length === 0
    ) {
      return { startLine: 1, endLine: 1 };
    }

    const hunks = parsedDiffs[0].hunks;
    const firstHunk = hunks[0];
    const lastHunk = hunks[hunks.length - 1];

    if (!firstHunk || !lastHunk) {
      return { startLine: 1, endLine: 1 };
    }

    const startLine = firstHunk.oldStart;
    const endLine = lastHunk.oldStart + lastHunk.oldLines - 1;

    return {
      startLine: Math.max(1, startLine),
      endLine: Math.max(startLine, endLine),
    };
  } catch (error) {
    console.warn('Failed to extract line numbers from diff:', error);
    return { startLine: 1, endLine: 1 };
  }
}

/**
 * Validate that a diff patch is well-formed
 */
export function validateDiff(diffPatch: string): {
  valid: boolean;
  error?: string;
  stats?: {
    hunks: number;
    additions: number;
    deletions: number;
  };
} {
  try {
    const parsedDiffs = parsePatch(diffPatch);
    if (parsedDiffs.length === 0 || !parsedDiffs[0]) {
      return {
        valid: false,
        error: 'No valid diff content found',
      };
    }

    const diff = parsedDiffs[0];
    let additions = 0;
    let deletions = 0;

    diff.hunks?.forEach((hunk) => {
      hunk.lines.forEach((line) => {
        if (line[0] === '+') additions++;
        if (line[0] === '-') deletions++;
      });
    });

    return {
      valid: true,
      stats: {
        hunks: diff.hunks?.length || 0,
        additions,
        deletions,
      },
    };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Invalid diff format',
    };
  }
}

/**
 * Create a suggestion object from diff and metadata
 */
export function toSuggestion(input: CreateSuggestionInput): SuggestionData {
  const {
    filePath,
    startLine,
    endLine,
    title,
    description,
    diff,
    kind = 'refactor',
    severity = 'info',
  } = input;

  // Validate the diff
  const validation = validateDiff(diff);
  if (!validation.valid) {
    console.warn(`Invalid diff for suggestion "${title}":`, validation.error);
  }

  // Ensure line numbers are valid
  const validStartLine = Math.max(1, startLine);
  const validEndLine = Math.max(validStartLine, endLine);

  return {
    filePath,
    startLine: validStartLine,
    endLine: validEndLine,
    kind,
    title,
    description,
    diff,
    severity,
  };
}

/**
 * Create multiple suggestions from a batch of diffs
 */
export function createSuggestionBatch(
  suggestions: CreateSuggestionInput[]
): SuggestionData[] {
  return suggestions.map((suggestion) => toSuggestion(suggestion));
}

/**
 * Merge multiple diffs for the same file into a single diff
 * Note: This is a simple implementation that works for non-overlapping changes
 */
export function mergeDiffs(
  originalContent: string,
  diffs: string[]
): {
  success: boolean;
  mergedDiff?: string;
  error?: string;
} {
  try {
    let currentContent = originalContent;

    // Apply each diff sequentially
    for (const diff of diffs) {
      const result = applyUnifiedDiff(currentContent, diff);
      if (!result.success) {
        return {
          success: false,
          error: `Failed to merge diff: ${result.error}`,
        };
      }
      currentContent = result.result!;
    }

    // Create a single diff from original to final
    const mergedDiff = createUnifiedDiff(originalContent, currentContent);

    return {
      success: true,
      mergedDiff,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Unknown error merging diffs',
    };
  }
}

/**
 * Get diff statistics
 */
export function getDiffStats(diffPatch: string): {
  hunks: number;
  additions: number;
  deletions: number;
  modifications: number;
} {
  const validation = validateDiff(diffPatch);
  if (!validation.valid || !validation.stats) {
    return { hunks: 0, additions: 0, deletions: 0, modifications: 0 };
  }

  const { hunks, additions, deletions } = validation.stats;
  return {
    hunks,
    additions,
    deletions,
    modifications: Math.min(additions, deletions), // Lines that are both added and removed
  };
}

// Export all utility functions
export { createPatch, applyPatch, parsePatch, type ParsedDiff };
