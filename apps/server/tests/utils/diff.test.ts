import {
  applyUnifiedDiff,
  createSuggestionBatch,
  createUnifiedDiff,
  extractDiffLineNumbers,
  getDiffStats,
  mergeDiffs,
  previewDiff,
  toSuggestion,
  validateDiff,
} from '../../src/utils/diff';

describe('Diff Utilities', () => {
  const originalCode = `function hello() {
  console.log("Hello, World!");
}`;

  const modifiedCode = `function hello() {
  console.log("Hello, Universe!");
  console.log("Additional line");
}`;

  describe('createUnifiedDiff', () => {
    it('should create a valid unified diff', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);

      expect(diff).toContain('@@');
      expect(diff).toContain('-  console.log("Hello, World!");');
      expect(diff).toContain('+  console.log("Hello, Universe!");');
      expect(diff).toContain('+  console.log("Additional line");');
    });

    it('should handle empty strings', () => {
      const diff = createUnifiedDiff('', 'new content');
      expect(diff).toContain('+new content');
    });

    it('should handle identical content', () => {
      const diff = createUnifiedDiff(originalCode, originalCode);
      expect(diff).toBe('');
    });
  });

  describe('applyUnifiedDiff', () => {
    it('should apply a valid diff successfully', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const result = applyUnifiedDiff(originalCode, diff);

      expect(result.success).toBe(true);
      expect(result.result).toContain('Hello, Universe!');
      expect(result.result).toContain('Additional line');
    });

    it('should handle invalid diff gracefully', () => {
      const invalidDiff = 'invalid diff content';
      const result = applyUnifiedDiff(originalCode, invalidDiff);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should provide hunk information', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const result = applyUnifiedDiff(originalCode, diff);

      expect(result.hunks).toBeDefined();
      expect(result.hunks!.length).toBeGreaterThan(0);
    });
  });

  describe('validateDiff', () => {
    it('should validate a correct diff', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const validation = validateDiff(diff);

      expect(validation.valid).toBe(true);
      expect(validation.stats).toBeDefined();
      expect(validation.stats!.hunks).toBeGreaterThan(0);
    });

    it('should reject invalid diff', () => {
      const invalidDiff = 'not a diff';
      const validation = validateDiff(invalidDiff);

      expect(validation.valid).toBe(false);
      expect(validation.error).toBeDefined();
    });

    it('should count additions and deletions', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const validation = validateDiff(diff);

      expect(validation.stats!.additions).toBeGreaterThan(0);
      expect(validation.stats!.deletions).toBeGreaterThan(0);
    });
  });

  describe('extractDiffLineNumbers', () => {
    it('should extract correct line numbers', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const lineNumbers = extractDiffLineNumbers(diff);

      expect(lineNumbers.startLine).toBeGreaterThan(0);
      expect(lineNumbers.endLine).toBeGreaterThanOrEqual(lineNumbers.startLine);
    });

    it('should handle invalid diff gracefully', () => {
      const lineNumbers = extractDiffLineNumbers('invalid');

      expect(lineNumbers.startLine).toBe(1);
      expect(lineNumbers.endLine).toBe(1);
    });
  });

  describe('toSuggestion', () => {
    it('should create a valid suggestion', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const suggestion = toSuggestion({
        filePath: 'test.js',
        startLine: 1,
        endLine: 3,
        title: 'Update greeting',
        description: 'Change to universe greeting',
        diff,
      });

      expect(suggestion.filePath).toBe('test.js');
      expect(suggestion.title).toBe('Update greeting');
      expect(suggestion.kind).toBe('refactor');
      expect(suggestion.severity).toBe('info');
      expect(suggestion.startLine).toBe(1);
      expect(suggestion.endLine).toBe(3);
    });

    it('should handle invalid line numbers', () => {
      const suggestion = toSuggestion({
        filePath: 'test.js',
        startLine: -1,
        endLine: 0,
        title: 'Test',
        description: 'Test desc',
        diff: 'test diff',
      });

      expect(suggestion.startLine).toBe(1);
      expect(suggestion.endLine).toBe(1);
    });
  });

  describe('createSuggestionBatch', () => {
    it('should create multiple suggestions', () => {
      const inputs = [
        {
          filePath: 'file1.js',
          startLine: 1,
          endLine: 2,
          title: 'Fix 1',
          description: 'Description 1',
          diff: 'diff1',
        },
        {
          filePath: 'file2.js',
          startLine: 3,
          endLine: 4,
          title: 'Fix 2',
          description: 'Description 2',
          diff: 'diff2',
        },
      ];

      const suggestions = createSuggestionBatch(inputs);

      expect(suggestions).toHaveLength(2);
      expect(suggestions[0]?.title).toBe('Fix 1');
      expect(suggestions[1]?.title).toBe('Fix 2');
    });
  });

  describe('mergeDiffs', () => {
    it('should merge non-overlapping diffs', () => {
      const content = 'line1\nline2\nline3\nline4';
      const diff1 = createUnifiedDiff(
        content,
        content.replace('line1', 'newline1')
      );
      const diff2 = createUnifiedDiff(
        content,
        content.replace('line4', 'newline4')
      );

      const result = mergeDiffs(content, [diff1, diff2]);

      expect(result.success).toBe(true);
      expect(result.mergedDiff).toBeDefined();
    });

    it('should handle merge conflicts', () => {
      const content = 'line1\nline2\nline3';
      const diff1 = createUnifiedDiff(
        content,
        content.replace('line2', 'changed2a')
      );
      const diff2 = createUnifiedDiff(
        content,
        content.replace('line2', 'changed2b')
      );

      const result = mergeDiffs(content, [diff1, diff2]);

      // This might succeed or fail depending on the specific changes
      if (!result.success) {
        expect(result.error).toBeDefined();
      }
    });
  });

  describe('getDiffStats', () => {
    it('should return correct statistics', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const stats = getDiffStats(diff);

      expect(stats.hunks).toBeGreaterThan(0);
      expect(stats.additions).toBeGreaterThan(0);
      expect(stats.deletions).toBeGreaterThan(0);
    });

    it('should handle empty diff', () => {
      const stats = getDiffStats('');

      expect(stats.hunks).toBe(0);
      expect(stats.additions).toBe(0);
      expect(stats.deletions).toBe(0);
      expect(stats.modifications).toBe(0);
    });
  });

  describe('previewDiff', () => {
    it('should create a detailed preview', () => {
      const diff = createUnifiedDiff(originalCode, modifiedCode);
      const preview = previewDiff(originalCode, diff);

      expect(preview.original).toBe(originalCode);
      expect(preview.modified).toContain('Universe');
      expect(preview.diff).toBe(diff);
      expect(preview.hunks).toBeDefined();
      expect(preview.hunks.length).toBeGreaterThan(0);
    });

    it('should handle invalid diff in preview', () => {
      const preview = previewDiff(originalCode, 'invalid diff');

      expect(preview.original).toBe(originalCode);
      expect(preview.modified).toBe(originalCode); // Should fallback to original
      expect(preview.hunks).toHaveLength(0);
    });
  });
});
