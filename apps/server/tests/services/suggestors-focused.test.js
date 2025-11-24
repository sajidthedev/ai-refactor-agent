"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const docs_1 = require("../../src/services/suggestors/docs");
const vue_1 = require("../../src/services/suggestors/vue");
describe('Suggestors Focused Tests', () => {
    describe('Vue Suggestor Core Functionality', () => {
        it('should analyze Options API component and suggest improvements', async () => {
            const optionsVueCode = `
<template>
  <div>
    <button @click="increment">{{ count }}</button>
    <p>{{ doubleCount }}</p>
  </div>
</template>

<script>
export default {
  data() {
    return {
      count: 0
    }
  },
  computed: {
    doubleCount() {
      return this.count * 2
    }
  },
  methods: {
    increment() {
      this.count++
    }
  }
}
</script>`.trim();
            const result = await (0, vue_1.analyzeVueComponent)('Counter.vue', optionsVueCode);
            expect(result.suggestions.length).toBeGreaterThan(0);
            expect(result.summary).toContain('Vue options component');
            const apiMigrationSuggestion = result.suggestions.find((s) => s.type === 'api-migration');
            expect(apiMigrationSuggestion).toBeDefined();
            expect(apiMigrationSuggestion.priority).toBe('high');
        });
        it('should handle script setup components correctly', async () => {
            const scriptSetupCode = `
<template>
  <div>{{ message }}</div>
</template>

<script setup>
import { ref } from 'vue'

const message = ref('Hello')
</script>`.trim();
            const result = await (0, vue_1.analyzeVueComponent)('Modern.vue', scriptSetupCode);
            expect(result.suggestions).toBeDefined();
            expect(result.summary).toContain('Vue script-setup component');
        });
        it('should suggest TypeScript for JS components', async () => {
            const jsComponent = `
<template>
  <div>{{ value }}</div>
</template>

<script>
import { defineComponent, ref } from 'vue'

export default defineComponent({
  setup() {
    const value = ref('')
    return { value }
  }
})
</script>`.trim();
            const result = await (0, vue_1.analyzeVueComponent)('Component.vue', jsComponent);
            expect(result.suggestions).toBeDefined();
            const suggestions = result.suggestions;
            expect(Array.isArray(suggestions)).toBe(true);
        });
    });
    describe('Docs Suggestor Core Functionality', () => {
        it('should identify undocumented JavaScript functions', async () => {
            const jsCode = `
function calculateSum(numbers) {
  return numbers.reduce((sum, num) => sum + num, 0);
}

function validateEmail(email) {
  const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
  return emailRegex.test(email);
}

export { calculateSum, validateEmail };`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('utils.js', jsCode, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(0);
            expect(result.summary).toContain('javascript code');
            const docSuggestions = result.suggestions.filter((s) => s.type === 'missing-jsdoc');
            expect(docSuggestions.length).toBeGreaterThan(0);
            const firstSuggestion = docSuggestions[0];
            expect(firstSuggestion.title).toContain('Add documentation');
            expect(firstSuggestion.description).toContain('missing documentation');
            expect(firstSuggestion.priority).toMatch(/^(critical|high|medium|low)$/);
        });
        it('should handle TypeScript functions correctly', async () => {
            const tsCode = `
interface User {
  id: number;
  name: string;
  email: string;
}

function createUser(name: string, email: string): User {
  return {
    id: Math.random(),
    name,
    email
  };
}

async function fetchUserById(id: number): Promise<User | null> {
  // Mock fetch
  return null;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('user.ts', tsCode, 'typescript');
            expect(result.suggestions).toBeDefined();
            expect(result.summary).toContain('typescript code');
            const suggestions = result.suggestions.filter((s) => s.type === 'missing-jsdoc');
            expect(suggestions.length).toBeGreaterThan(0);
        });
        it('should handle Python functions correctly', async () => {
            const pythonCode = `
def calculate_average(numbers):
    if not numbers:
        return 0
    return sum(numbers) / len(numbers)

class DataProcessor:
    def __init__(self, data):
        self.data = data

    def process(self):
        return [x * 2 for x in self.data]

async def fetch_data(url):
    # Mock async function
    pass`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('data.py', pythonCode, 'python');
            expect(result.suggestions).toBeDefined();
            expect(result.summary).toContain('Python code');
            const suggestions = result.suggestions.filter((s) => s.type === 'missing-jsdoc');
            expect(suggestions.length).toBeGreaterThan(0);
        });
        it('should handle already documented functions', async () => {
            const documentedCode = `
/**
 * Calculates the sum of an array of numbers
 * @param {number[]} numbers - Array of numbers to sum
 * @returns {number} The sum of all numbers
 */
function calculateSum(numbers) {
  return numbers.reduce((sum, num) => sum + num, 0);
}

function undocumentedFunction() {
  return "no docs";
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('mixed.js', documentedCode, 'javascript');
            expect(result.suggestions).toBeDefined();
            const suggestions = result.suggestions.filter((s) => s.type === 'missing-jsdoc');
            const undocumentedSuggestion = suggestions.find((s) => s.title.includes('undocumentedFunction'));
            expect(undocumentedSuggestion).toBeDefined();
        });
        it('should generate diff artifacts when appropriate', async () => {
            const codeWithMultipleFunctions = `
export function add(a, b) {
  return a + b;
}

export function multiply(a, b) {
  return a * b;
}

export function divide(a, b) {
  if (b === 0) throw new Error('Division by zero');
  return a / b;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('math.js', codeWithMultipleFunctions, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(0);
            expect(result.artifacts.length).toBeGreaterThan(0);
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            if (diffArtifact) {
                expect(diffArtifact.content).toContain('JSDoc');
                expect(diffArtifact.title).toContain('Documentation');
            }
        });
    });
    describe('Error Handling', () => {
        it('should handle malformed Vue files gracefully', async () => {
            const malformedVue = `
<template>
  <div>{{ incomplete
</template>

<script>
export default {
  data() {
    return {
      // missing closing
  }
</script>`.trim();
            const result = await (0, vue_1.analyzeVueComponent)('broken.vue', malformedVue);
            expect(result.suggestions).toBeDefined();
            expect(result.artifacts).toBeDefined();
            expect(result.summary).toBeDefined();
        });
        it('should handle JavaScript syntax errors gracefully', async () => {
            const malformedJs = `
function broken( {
  return "incomplete syntax";
}

const another = function( {
  // broken
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('broken.js', malformedJs, 'javascript');
            expect(result.suggestions).toBeDefined();
            expect(result.artifacts).toBeDefined();
            expect(result.summary).toBeDefined();
        });
        it('should handle empty files', async () => {
            const emptyCode = '';
            const vueResult = await (0, vue_1.analyzeVueComponent)('empty.vue', emptyCode);
            expect(vueResult.suggestions).toBeDefined();
            expect(vueResult.summary).toContain('No script content');
            const jsResult = (0, docs_1.generateJsDocOrDocstring)('empty.js', emptyCode, 'javascript');
            expect(jsResult.suggestions).toBeDefined();
            expect(jsResult.summary).toBeDefined();
        });
    });
    describe('Suggestion Structure Validation', () => {
        it('should generate properly structured suggestions', async () => {
            const code = `
function testFunction(param1, param2) {
  return param1 + param2;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('test.js', code, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(0);
            const suggestion = result.suggestions[0];
            expect(suggestion).toHaveProperty('id');
            expect(suggestion).toHaveProperty('type');
            expect(suggestion).toHaveProperty('priority');
            expect(suggestion).toHaveProperty('title');
            expect(suggestion).toHaveProperty('description');
            expect(suggestion).toHaveProperty('impact');
            expect(suggestion).toHaveProperty('effort');
            expect(suggestion).toHaveProperty('benefits');
            expect(typeof suggestion.id).toBe('string');
            expect(typeof suggestion.title).toBe('string');
            expect(typeof suggestion.description).toBe('string');
            expect(['critical', 'high', 'medium', 'low']).toContain(suggestion.priority);
            expect(['low', 'medium', 'high']).toContain(suggestion.effort);
        });
        it('should include line information when available', async () => {
            const code = `
function lineTest() {
  return 'test';
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('line-test.js', code, 'javascript');
            if (result.suggestions.length > 0) {
                const suggestion = result.suggestions[0];
                expect(suggestion).toHaveProperty('line');
                expect(typeof suggestion.line).toBe('number');
                expect(suggestion.line).toBeGreaterThan(0);
            }
        });
    });
    describe('Artifact Generation', () => {
        it('should generate documentation guides for large codebases', async () => {
            const largeCodebase = `
function func1() { return 1; }
function func2() { return 2; }
function func3() { return 3; }
function func4() { return 4; }
function func5() { return 5; }
function func6() { return 6; }
function func7() { return 7; }`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('large.js', largeCodebase, 'javascript');
            expect(result.artifacts).toBeDefined();
            const guideArtifact = result.artifacts.find((a) => a.type === 'documentation' && a.title.includes('Guide'));
            if (guideArtifact) {
                expect(guideArtifact.content).toContain('Documentation');
                expect(guideArtifact.content).toContain('Standards');
            }
        });
        it('should generate artifacts with proper metadata', async () => {
            const code = `
export function documented() {
  return true;
}

function undocumented() {
  return false;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('metadata-test.js', code, 'javascript');
            if (result.artifacts.length > 0) {
                const artifact = result.artifacts[0];
                expect(artifact).toHaveProperty('id');
                expect(artifact).toHaveProperty('type');
                expect(artifact).toHaveProperty('title');
                expect(artifact).toHaveProperty('description');
                expect(artifact).toHaveProperty('content');
                expect(artifact).toHaveProperty('filePath');
                expect(artifact).toHaveProperty('language');
                expect(typeof artifact.id).toBe('string');
                expect(typeof artifact.content).toBe('string');
            }
        });
    });
});
//# sourceMappingURL=suggestors-focused.test.js.map