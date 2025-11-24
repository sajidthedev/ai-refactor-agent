"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const templater_1 = require("../../src/utils/templater");
describe('PromptTemplater', () => {
    const mockRepository = {
        name: 'test-repo',
        provider: 'github',
        defaultBranch: 'main',
        url: 'https://github.com/test/repo',
        description: 'Test repository',
        language: 'TypeScript',
        isPrivate: false,
    };
    const mockFileContent = `function hello() {
  console.log("Hello, World!");
}`;
    describe('replaceVariables', () => {
        it('should replace single brace variables', () => {
            const template = 'Hello {NAME}, welcome to {PROJECT}!';
            const variables = { NAME: 'John', PROJECT: 'MyApp' };
            const result = templater_1.PromptTemplater.replaceVariables(template, variables);
            expect(result).toBe('Hello John, welcome to MyApp!');
        });
        it('should replace double brace variables', () => {
            const template = 'Hello {{NAME}}, welcome to {{PROJECT}}!';
            const variables = { NAME: 'John', PROJECT: 'MyApp' };
            const result = templater_1.PromptTemplater.replaceVariables(template, variables);
            expect(result).toBe('Hello John, welcome to MyApp!');
        });
        it('should handle mixed brace syntax', () => {
            const template = 'Project: {PROJECT}, Repo: {{REPO_NAME}}';
            const variables = { PROJECT: 'MyApp', REPO_NAME: 'my-repo' };
            const result = templater_1.PromptTemplater.replaceVariables(template, variables);
            expect(result).toBe('Project: MyApp, Repo: my-repo');
        });
        it('should leave unmatched variables unchanged', () => {
            const template = 'Hello {NAME}, {UNKNOWN} variable';
            const variables = { NAME: 'John' };
            const result = templater_1.PromptTemplater.replaceVariables(template, variables);
            expect(result).toBe('Hello John, {UNKNOWN} variable');
        });
    });
    describe('createFileContext', () => {
        it('should create correct file context', () => {
            const filePath = 'src/utils/helper.ts';
            const content = 'export const helper = () => {};';
            const context = templater_1.PromptTemplater.createFileContext(filePath, content);
            expect(context.path).toBe(filePath);
            expect(context.name).toBe('helper.ts');
            expect(context.extension).toBe('ts');
            expect(context.directory).toBe('src/utils');
            expect(context.size).toBe(content.length);
        });
        it('should handle Windows paths', () => {
            const filePath = 'src\\components\\Button.vue';
            const content = '<template></template>';
            const context = templater_1.PromptTemplater.createFileContext(filePath, content);
            expect(context.relativePath).toBe('src/components/Button.vue');
            expect(context.name).toBe('Button.vue');
            expect(context.extension).toBe('vue');
        });
        it('should handle files without extension', () => {
            const filePath = 'README';
            const content = '# My Project';
            const context = templater_1.PromptTemplater.createFileContext(filePath, content);
            expect(context.name).toBe('README');
            expect(context.extension).toBe('');
        });
        it('should throw on invalid path', () => {
            expect(() => {
                templater_1.PromptTemplater.createFileContext('', 'content');
            }).toThrow('Invalid file path');
        });
    });
    describe('createCodeContext', () => {
        it('should create correct code context', () => {
            const content = 'function test() {\n  return true;\n}';
            const language = 'javascript';
            const context = templater_1.PromptTemplater.createCodeContext(content, language);
            expect(context.content).toBe(content);
            expect(context.language).toBe(language);
            expect(context.lineCount).toBe(3);
        });
        it('should handle selected content', () => {
            const content = 'line1\nline2\nline3';
            const selectedContent = 'line2';
            const context = templater_1.PromptTemplater.createCodeContext(content, 'text', selectedContent);
            expect(context.selectedContent).toBe(selectedContent);
        });
        it('should count lines correctly', () => {
            const content = 'line1\nline2\nline3\n';
            const context = templater_1.PromptTemplater.createCodeContext(content, 'text');
            expect(context.lineCount).toBe(4);
        });
    });
    describe('buildContext', () => {
        it('should build complete context', () => {
            const context = templater_1.PromptTemplater.buildContext({
                repository: mockRepository,
                file: { path: 'test.js', content: mockFileContent },
                code: { content: mockFileContent, language: 'javascript' },
                analysis: {
                    id: 'analysis-123',
                    commitSha: 'abc123',
                    branch: 'feature-branch',
                    techStack: ['React', 'TypeScript'],
                },
                custom: { VERSION: '1.0.0', DEBUG: true },
            });
            expect(context.repository).toBeDefined();
            expect(context.file).toBeDefined();
            expect(context.code).toBeDefined();
            expect(context.analysis).toBeDefined();
            expect(context.custom).toBeDefined();
        });
        it('should handle partial context', () => {
            const context = templater_1.PromptTemplater.buildContext({
                repository: mockRepository,
                custom: { APP_NAME: 'TestApp' },
            });
            expect(context.repository).toBeDefined();
            expect(context.file).toBeUndefined();
            expect(context.code).toBeUndefined();
            expect(context.analysis).toBeUndefined();
            expect(context.custom).toBeDefined();
        });
    });
    describe('processTemplate', () => {
        it('should process template with full context', () => {
            const template = `Repository: {REPO_NAME}
File: {FILE_NAME}
Language: {CODE_LANGUAGE}
Lines: {CODE_LINE_COUNT}`;
            const context = {
                repository: mockRepository,
                file: templater_1.PromptTemplater.createFileContext('test.js', mockFileContent),
                code: templater_1.PromptTemplater.createCodeContext(mockFileContent, 'javascript'),
            };
            const result = templater_1.PromptTemplater.processTemplate(template, context);
            expect(result).toContain('Repository: test-repo');
            expect(result).toContain('File: test.js');
            expect(result).toContain('Language: javascript');
            expect(result).toContain('Lines: 3');
        });
        it('should handle missing context gracefully', () => {
            const template = 'Repo: {REPO_NAME}, Unknown: {UNKNOWN_VAR}';
            const context = {
                repository: mockRepository,
            };
            const result = templater_1.PromptTemplater.processTemplate(template, context);
            expect(result).toContain('Repo: test-repo');
            expect(result).toContain('Unknown: {UNKNOWN_VAR}');
        });
    });
    describe('validateTemplate', () => {
        it('should validate template successfully', () => {
            const template = 'Repo: {REPO_NAME}, File: {FILE_NAME}';
            const context = {
                repository: mockRepository,
                file: templater_1.PromptTemplater.createFileContext('test.js', mockFileContent),
            };
            const validation = templater_1.PromptTemplater.validateTemplate(template, context);
            expect(validation.valid).toBe(true);
            expect(validation.missingVariables).toHaveLength(0);
            expect(validation.availableVariables.length).toBeGreaterThan(0);
        });
        it('should detect missing variables', () => {
            const template = 'Repo: {REPO_NAME}, Missing: {MISSING_VAR}';
            const context = {
                repository: mockRepository,
            };
            const validation = templater_1.PromptTemplater.validateTemplate(template, context);
            expect(validation.valid).toBe(false);
            expect(validation.missingVariables).toContain('MISSING_VAR');
        });
        it('should detect unused variables', () => {
            const template = 'Only repo: {REPO_NAME}';
            const context = {
                repository: mockRepository,
                file: templater_1.PromptTemplater.createFileContext('test.js', mockFileContent),
            };
            const validation = templater_1.PromptTemplater.validateTemplate(template, context);
            expect(validation.valid).toBe(true);
            expect(validation.unusedVariables.length).toBeGreaterThan(0);
            expect(validation.unusedVariables).toContain('FILE_NAME');
        });
    });
    describe('getAvailableVariables', () => {
        it('should return all available variables', () => {
            const context = {
                repository: mockRepository,
                file: templater_1.PromptTemplater.createFileContext('test.js', mockFileContent),
                custom: { MY_VAR: 'value' },
            };
            const variables = templater_1.PromptTemplater.getAvailableVariables(context);
            expect(variables).toContain('REPO_NAME');
            expect(variables).toContain('FILE_NAME');
            expect(variables).toContain('MY_VAR');
            expect(variables.sort()).toEqual(variables);
        });
        it('should return empty array for empty context', () => {
            const context = {};
            const variables = templater_1.PromptTemplater.getAvailableVariables(context);
            expect(variables).toHaveLength(0);
        });
    });
    describe('findMissingVariables', () => {
        it('should find missing variables', () => {
            const template = '{REPO_NAME} {MISSING1} {MISSING2}';
            const context = {
                repository: mockRepository,
            };
            const missing = templater_1.PromptTemplater.findMissingVariables(template, context);
            expect(missing).toContain('MISSING1');
            expect(missing).toContain('MISSING2');
            expect(missing).not.toContain('REPO_NAME');
        });
        it('should handle double brace syntax', () => {
            const template = '{{REPO_NAME}} {{MISSING}}';
            const context = {
                repository: mockRepository,
            };
            const missing = templater_1.PromptTemplater.findMissingVariables(template, context);
            expect(missing).toContain('MISSING');
            expect(missing).not.toContain('REPO_NAME');
        });
    });
    describe('findUnusedVariables', () => {
        it('should find unused variables', () => {
            const template = '{REPO_NAME}';
            const context = {
                repository: mockRepository,
                file: templater_1.PromptTemplater.createFileContext('test.js', mockFileContent),
            };
            const unused = templater_1.PromptTemplater.findUnusedVariables(template, context);
            expect(unused).toContain('FILE_NAME');
            expect(unused).not.toContain('REPO_NAME');
        });
        it('should handle templates with no variables', () => {
            const template = 'No variables here';
            const context = {
                repository: mockRepository,
            };
            const unused = templater_1.PromptTemplater.findUnusedVariables(template, context);
            expect(unused.length).toBeGreaterThan(0);
            expect(unused).toContain('REPO_NAME');
        });
    });
});
//# sourceMappingURL=templater.test.js.map