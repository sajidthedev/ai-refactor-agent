"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const types_1 = require("../../src/services/suggestors/types");
describe('Suggestors Types', () => {
    describe('createSuggestion', () => {
        it('should create a valid suggestion with required fields', () => {
            const suggestion = (0, types_1.createSuggestion)('refactor', 'high', 'Extract method', 'This method is too long and should be extracted', 'Improves code readability and maintainability', 'medium');
            expect(suggestion.id).toBeDefined();
            expect(suggestion.id).toMatch(/^refactor-\d+-[a-z0-9]+$/);
            expect(suggestion.type).toBe('refactor');
            expect(suggestion.priority).toBe('high');
            expect(suggestion.title).toBe('Extract method');
            expect(suggestion.description).toBe('This method is too long and should be extracted');
            expect(suggestion.impact).toBe('Improves code readability and maintainability');
            expect(suggestion.effort).toBe('medium');
        });
        it('should create suggestion with optional fields', () => {
            const suggestion = (0, types_1.createSuggestion)('security', 'critical', 'Fix vulnerability', 'Security issue found', 'Prevents security breach', 'high', {
                line: 42,
                column: 10,
                lineStart: 40,
                lineEnd: 45,
                reasoning: 'SQL injection vulnerability',
                benefits: ['Security', 'Compliance'],
                risks: ['Breaking change'],
                tags: ['security', 'sql'],
            });
            expect(suggestion.line).toBe(42);
            expect(suggestion.column).toBe(10);
            expect(suggestion.lineStart).toBe(40);
            expect(suggestion.lineEnd).toBe(45);
            expect(suggestion.reasoning).toBe('SQL injection vulnerability');
            expect(suggestion.benefits).toEqual(['Security', 'Compliance']);
            expect(suggestion.risks).toEqual(['Breaking change']);
            expect(suggestion.tags).toEqual(['security', 'sql']);
        });
        it('should generate unique IDs for different suggestions', () => {
            const suggestion1 = (0, types_1.createSuggestion)('type1', 'low', 'Title1', 'Desc1', 'Impact1', 'low');
            const suggestion2 = (0, types_1.createSuggestion)('type2', 'high', 'Title2', 'Desc2', 'Impact2', 'high');
            expect(suggestion1.id).not.toBe(suggestion2.id);
            expect(suggestion1.id).toMatch(/^type1-/);
            expect(suggestion2.id).toMatch(/^type2-/);
        });
        it('should handle all priority levels', () => {
            const priorities = [
                'critical',
                'high',
                'medium',
                'low',
            ];
            priorities.forEach((priority) => {
                const suggestion = (0, types_1.createSuggestion)('test', priority, 'Test', 'Test desc', 'Impact', 'low');
                expect(suggestion.priority).toBe(priority);
            });
        });
        it('should handle all effort levels', () => {
            const efforts = ['low', 'medium', 'high'];
            efforts.forEach((effort) => {
                const suggestion = (0, types_1.createSuggestion)('test', 'low', 'Test', 'Test desc', 'Impact', effort);
                expect(suggestion.effort).toBe(effort);
            });
        });
    });
    describe('createArtifact', () => {
        it('should create a valid artifact with required fields', () => {
            const artifact = (0, types_1.createArtifact)('diff', 'Code changes', 'Proposed changes to improve performance', 'diff content here');
            expect(artifact.id).toBeDefined();
            expect(artifact.id).toMatch(/^artifact-\d+-[a-z0-9]+$/);
            expect(artifact.type).toBe('diff');
            expect(artifact.title).toBe('Code changes');
            expect(artifact.description).toBe('Proposed changes to improve performance');
            expect(artifact.content).toBe('diff content here');
        });
        it('should create artifact with optional fields', () => {
            const artifact = (0, types_1.createArtifact)('file', 'New config file', 'Configuration for the application', 'config content', {
                originalContent: 'old config',
                filePath: 'config/app.json',
                language: 'json',
                metadata: { version: '1.0', author: 'system' },
            });
            expect(artifact.originalContent).toBe('old config');
            expect(artifact.filePath).toBe('config/app.json');
            expect(artifact.language).toBe('json');
            expect(artifact.metadata).toEqual({ version: '1.0', author: 'system' });
        });
        it('should handle all artifact types', () => {
            const types = [
                'diff',
                'file',
                'snippet',
                'documentation',
                'config',
            ];
            types.forEach((type) => {
                const artifact = (0, types_1.createArtifact)(type, 'Test', 'Test desc', 'content');
                expect(artifact.type).toBe(type);
            });
        });
        it('should generate unique IDs for different artifacts', () => {
            const artifact1 = (0, types_1.createArtifact)('diff', 'Title1', 'Desc1', 'Content1');
            const artifact2 = (0, types_1.createArtifact)('file', 'Title2', 'Desc2', 'Content2');
            expect(artifact1.id).not.toBe(artifact2.id);
            expect(artifact1.id).toMatch(/^artifact-/);
            expect(artifact2.id).toMatch(/^artifact-/);
        });
    });
    describe('generateSummary', () => {
        it('should generate summary for no suggestions', () => {
            const summary = (0, types_1.generateSummary)([], 0);
            expect(summary).toBe('Found 0 improvement suggestions. Code appears to follow best practices.');
        });
        it('should generate summary with context', () => {
            const summary = (0, types_1.generateSummary)([], 0, 'component.vue');
            expect(summary).toContain('for component.vue');
            expect(summary).toContain('Code appears to follow best practices');
        });
        it('should generate summary for mixed priority suggestions', () => {
            const suggestions = [
                (0, types_1.createSuggestion)('test', 'critical', 'Critical issue', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'critical', 'Another critical', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'high', 'High priority', 'desc', 'impact', 'medium'),
                (0, types_1.createSuggestion)('test', 'medium', 'Medium priority', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'low', 'Low priority', 'desc', 'impact', 'low'),
            ];
            const summary = (0, types_1.generateSummary)(suggestions, 3);
            expect(summary).toContain('Found 5 improvement suggestions');
            expect(summary).toContain('2 critical');
            expect(summary).toContain('1 high');
            expect(summary).toContain('1 medium');
            expect(summary).toContain('1 low');
            expect(summary).toContain('Generated 3 artifacts');
            expect(summary).toContain('Immediate attention recommended for critical issues');
        });
        it('should generate summary for high priority only', () => {
            const suggestions = [
                (0, types_1.createSuggestion)('test', 'high', 'High issue 1', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'high', 'High issue 2', 'desc', 'impact', 'medium'),
                (0, types_1.createSuggestion)('test', 'medium', 'Medium issue', 'desc', 'impact', 'low'),
            ];
            const summary = (0, types_1.generateSummary)(suggestions, 1);
            expect(summary).toContain('Found 3 improvement suggestions');
            expect(summary).toContain('2 high');
            expect(summary).toContain('1 medium');
            expect(summary).not.toContain('critical');
            expect(summary).toContain('High-priority improvements available');
            expect(summary).not.toContain('Immediate attention recommended');
        });
        it('should generate summary for medium and low priority only', () => {
            const suggestions = [
                (0, types_1.createSuggestion)('test', 'medium', 'Medium issue', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'low', 'Low issue 1', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'low', 'Low issue 2', 'desc', 'impact', 'low'),
            ];
            const summary = (0, types_1.generateSummary)(suggestions, 0);
            expect(summary).toContain('Found 3 improvement suggestions');
            expect(summary).toContain('1 medium');
            expect(summary).toContain('2 low');
            expect(summary).not.toContain('critical');
            expect(summary).not.toContain('high');
            expect(summary).not.toContain('Generated');
            expect(summary).not.toContain('attention recommended');
            expect(summary).not.toContain('High-priority');
        });
        it('should handle single priority type', () => {
            const suggestions = [
                (0, types_1.createSuggestion)('test', 'medium', 'Issue 1', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'medium', 'Issue 2', 'desc', 'impact', 'low'),
            ];
            const summary = (0, types_1.generateSummary)(suggestions, 2);
            expect(summary).toContain('Found 2 improvement suggestions');
            expect(summary).toContain('(2 medium priority)');
            expect(summary).toContain('Generated 2 artifacts');
        });
        it('should format priority breakdown correctly', () => {
            const suggestions = [
                (0, types_1.createSuggestion)('test', 'critical', 'Critical', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'high', 'High', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'medium', 'Medium', 'desc', 'impact', 'low'),
                (0, types_1.createSuggestion)('test', 'low', 'Low', 'desc', 'impact', 'low'),
            ];
            const summary = (0, types_1.generateSummary)(suggestions, 0);
            expect(summary).toContain('(1 critical, 1 high, 1 medium, 1 low priority)');
        });
        it('should handle artifacts correctly', () => {
            const suggestions = [
                (0, types_1.createSuggestion)('test', 'low', 'Issue', 'desc', 'impact', 'low'),
            ];
            const summaryWithArtifacts = (0, types_1.generateSummary)(suggestions, 5);
            expect(summaryWithArtifacts).toContain('Generated 5 artifacts with implementation details');
            const summaryNoArtifacts = (0, types_1.generateSummary)(suggestions, 0);
            expect(summaryNoArtifacts).not.toContain('Generated');
        });
    });
});
//# sourceMappingURL=suggestors-types.test.js.map