"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const docs_1 = require("../../src/services/suggestors/docs");
const vue_1 = __importDefault(require("../../src/services/suggestors/vue"));
describe('Suggestor Integration Tests', () => {
    describe('Vue Suggestor Core Functionality', () => {
        it('should analyze Vue Options API component and generate suggestions', async () => {
            const vueCode = `
<template>
  <div>{{ message }}</div>
</template>

<script>
export default {
  data() {
    return {
      message: 'Hello Vue!'
    }
  },
  methods: {
    updateMessage() {
      this.message = 'Updated!'
    }
  }
}
</script>`.trim();
            const result = await (0, vue_1.default)('TestComponent.vue', vueCode);
            expect(result).toBeDefined();
            expect(result.summary).toBeDefined();
            expect(Array.isArray(result.suggestions)).toBe(true);
            expect(Array.isArray(result.artifacts)).toBe(true);
            expect(result.suggestions.length).toBeGreaterThanOrEqual(0);
            expect(result.summary).toContain('Vue');
        });
        it('should handle script setup component', async () => {
            const vueCode = `
<template>
  <div>{{ count }}</div>
</template>

<script setup>
import { ref } from 'vue'
const count = ref(0)
</script>`.trim();
            const result = await (0, vue_1.default)('ScriptSetup.vue', vueCode);
            expect(result).toBeDefined();
            expect(result.summary).toBeDefined();
            expect(Array.isArray(result.suggestions)).toBe(true);
            expect(Array.isArray(result.artifacts)).toBe(true);
        });
        it('should handle malformed Vue files gracefully', async () => {
            const malformedCode = `
<template>
  <div>{{ unclosed
</template>
<script>
export default {
  data() {
    return {
</script>`.trim();
            const result = await (0, vue_1.default)('Malformed.vue', malformedCode);
            expect(result).toBeDefined();
            expect(result.summary).toBeDefined();
            expect(result.summary).toContain('Failed');
        });
        it('should handle empty script content', async () => {
            const emptyScript = `
<template>
  <div>Static content</div>
</template>
<script>
</script>`.trim();
            const result = await (0, vue_1.default)('Empty.vue', emptyScript);
            expect(result).toBeDefined();
            expect(result.summary).toContain('No script content found');
        });
    });
    describe('Docs Suggestor Core Functionality', () => {
        it('should analyze JavaScript functions and generate documentation suggestions', async () => {
            const jsCode = `
function calculateTotal(items, tax) {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  return subtotal * (1 + tax);
}

function processOrder(order) {
  return calculateTotal(order.items, order.tax);
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('utils.js', jsCode, 'javascript');
            expect(result).toBeDefined();
            expect(result.summary).toBeDefined();
            expect(Array.isArray(result.suggestions)).toBe(true);
            expect(Array.isArray(result.artifacts)).toBe(true);
            expect(result.suggestions.length).toBeGreaterThan(0);
            result.suggestions.forEach((suggestion) => {
                expect(suggestion.type).toBe('missing-jsdoc');
                expect(suggestion.title).toContain('Add documentation');
            });
            expect(result.summary).toContain('javascript code');
        });
        it('should handle documented functions correctly', async () => {
            const documentedCode = `
/**
 * Calculates the total with tax
 * @param {Array} items - List of items
 * @param {number} tax - Tax rate
 * @returns {number} Total with tax
 */
function calculateTotal(items, tax) {
  return items.reduce((sum, item) => sum + item.price, 0) * (1 + tax);
}

function undocumentedFunction() {
  return 'needs docs';
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('mixed.js', documentedCode, 'javascript');
            expect(result).toBeDefined();
            expect(result.suggestions.length).toBeGreaterThan(0);
            const undocumentedSuggestion = result.suggestions.find((s) => s.title.includes('undocumentedFunction'));
            expect(undocumentedSuggestion).toBeDefined();
        });
        it('should handle TypeScript functions', async () => {
            const tsCode = `
interface User {
  id: string;
  name: string;
}

function createUser(name: string, id: string): User {
  return { id, name };
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('user.ts', tsCode, 'typescript');
            expect(result).toBeDefined();
            expect(result.suggestions.length).toBeGreaterThan(0);
            const suggestion = result.suggestions.find((s) => s.title.includes('createUser'));
            expect(suggestion).toBeDefined();
            expect(suggestion?.type).toBe('missing-jsdoc');
        });
        it('should handle Python functions', async () => {
            const pythonCode = `
def calculate_total(items, tax_rate):
    subtotal = sum(item.price for item in items)
    return subtotal * (1 + tax_rate)

class Calculator:
    def add(self, a, b):
        return a + b`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('calc.py', pythonCode, 'python');
            expect(result).toBeDefined();
            expect(result.suggestions.length).toBeGreaterThan(0);
            const functionSuggestion = result.suggestions.find((s) => s.title.includes('calculate_total'));
            expect(functionSuggestion).toBeDefined();
            const classSuggestion = result.suggestions.find((s) => s.title.includes('Calculator'));
            expect(classSuggestion).toBeDefined();
        });
        it('should handle syntax errors gracefully', async () => {
            const invalidCode = `
function brokenFunction( {
  return "missing closing parenthesis"
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('broken.js', invalidCode, 'javascript');
            expect(result).toBeDefined();
            expect(result.summary).toContain('Failed');
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
        });
        it('should handle empty files', async () => {
            const emptyCode = '';
            const result = (0, docs_1.generateJsDocOrDocstring)('empty.js', emptyCode, 'javascript');
            expect(result).toBeDefined();
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('100% documented');
        });
    });
    describe('Suggestion Structure Validation', () => {
        it('should generate properly structured suggestions', async () => {
            const jsCode = `
function testFunction(param1, param2) {
  return param1 + param2;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('test.js', jsCode, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(0);
            const suggestion = result.suggestions[0];
            expect(suggestion).toHaveProperty('id');
            expect(suggestion).toHaveProperty('type');
            expect(suggestion).toHaveProperty('title');
            expect(suggestion).toHaveProperty('description');
            expect(suggestion).toHaveProperty('priority');
            expect(suggestion).toHaveProperty('effort');
            expect(suggestion).toHaveProperty('impact');
            expect(typeof suggestion.id).toBe('string');
            expect(suggestion.id.length).toBeGreaterThan(0);
            expect([
                'missing-jsdoc',
                'incomplete-jsdoc',
                'type-annotation',
                'example-needed',
            ]).toContain(suggestion.type);
            expect(['critical', 'high', 'medium', 'low']).toContain(suggestion.priority);
            expect(['low', 'medium', 'high']).toContain(suggestion.effort);
        });
        it('should generate artifacts when appropriate', async () => {
            const jsCode = `
function func1() { return 1; }
function func2() { return 2; }
function func3() { return 3; }
function func4() { return 4; }
function func5() { return 5; }`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('multiple.js', jsCode, 'javascript');
            if (result.artifacts.length > 0) {
                const artifact = result.artifacts[0];
                expect(artifact).toHaveProperty('id');
                expect(artifact).toHaveProperty('type');
                expect(artifact).toHaveProperty('title');
                expect(artifact).toHaveProperty('description');
                expect(artifact).toHaveProperty('content');
                expect(typeof artifact.id).toBe('string');
                expect([
                    'diff',
                    'file',
                    'snippet',
                    'documentation',
                    'config',
                ]).toContain(artifact.type);
                expect(typeof artifact.content).toBe('string');
                expect(artifact.content.length).toBeGreaterThan(0);
            }
        });
    });
    describe('Code Fixture Validation', () => {
        it('should handle realistic Vue component patterns', async () => {
            const realWorldVue = `
<template>
  <div class="user-profile">
    <img :src="user.avatar" :alt="user.name" />
    <h2>{{ user.name }}</h2>
    <p>{{ user.email }}</p>
    <button @click="editProfile" :disabled="loading">
      {{ loading ? 'Saving...' : 'Edit Profile' }}
    </button>
  </div>
</template>

<script>
export default {
  name: 'UserProfile',
  props: {
    userId: {
      type: String,
      required: true
    }
  },
  data() {
    return {
      user: null,
      loading: false,
      error: null
    }
  },
  async mounted() {
    await this.fetchUser()
  },
  methods: {
    async fetchUser() {
      this.loading = true
      try {
        const response = await fetch(\`/api/users/\${this.userId}\`)
        this.user = await response.json()
      } catch (err) {
        this.error = err.message
      } finally {
        this.loading = false
      }
    },
    editProfile() {
      this.$router.push(\`/users/\${this.userId}/edit\`)
    }
  }
}
</script>`.trim();
            const result = await (0, vue_1.default)('UserProfile.vue', realWorldVue);
            expect(result).toBeDefined();
            expect(result.summary).toContain('Vue');
            if (result.suggestions.length > 0) {
                expect(result.suggestions.some((s) => s.type === 'api-migration' ||
                    s.type === 'script-setup' ||
                    s.type === 'modernization')).toBe(true);
            }
        });
        it('should handle realistic JavaScript API patterns', async () => {
            const realWorldJs = `
class ApiClient {
  constructor(baseUrl, options = {}) {
    this.baseUrl = baseUrl;
    this.timeout = options.timeout || 5000;
    this.headers = options.headers || {};
  }

  async request(endpoint, options = {}) {
    const url = \`\${this.baseUrl}\${endpoint}\`;
    const config = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...this.headers,
        ...options.headers
      }
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...config,
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(\`HTTP \${response.status}: \${response.statusText}\`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeoutId);
    }
  }

  get(endpoint, options) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  post(endpoint, data, options) {
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(data)
    });
  }
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('ApiClient.js', realWorldJs, 'javascript');
            expect(result).toBeDefined();
            expect(result.suggestions.length).toBeGreaterThan(0);
            const classSuggestion = result.suggestions.find((s) => s.title.includes('ApiClient'));
            const methodSuggestions = result.suggestions.filter((s) => s.title.includes('request') ||
                s.title.includes('get') ||
                s.title.includes('post'));
            expect(classSuggestion !== undefined || methodSuggestions.length > 0).toBe(true);
        });
    });
    describe('Expected JSDoc Patterns', () => {
        it('should suggest JSDoc with proper parameter documentation', async () => {
            const jsCode = `
function processData(data, options, callback) {
  if (!data) {
    throw new Error('Data is required');
  }

  const processed = data.map(item => ({
    ...item,
    processed: true,
    timestamp: Date.now()
  }));

  if (callback) {
    callback(null, processed);
  }

  return processed;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('processor.js', jsCode, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(0);
            const suggestion = result.suggestions.find((s) => s.title.includes('processData'));
            expect(suggestion).toBeDefined();
            expect(suggestion?.type).toBe('missing-jsdoc');
            if (result.artifacts.length > 0) {
                const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
                if (diffArtifact && diffArtifact.content) {
                    expect(diffArtifact.content).toContain('/**');
                    expect(diffArtifact.content).toContain('@param');
                }
            }
        });
        it('should suggest proper async function documentation', async () => {
            const jsCode = `
async function fetchUserData(userId, includeProfile = false) {
  const user = await fetch(\`/api/users/\${userId}\`).then(r => r.json());

  if (includeProfile) {
    user.profile = await fetch(\`/api/users/\${userId}/profile\`).then(r => r.json());
  }

  return user;
}`.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('user-api.js', jsCode, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(0);
            const suggestion = result.suggestions.find((s) => s.title.includes('fetchUserData'));
            expect(suggestion).toBeDefined();
            expect(suggestion?.tags).toContain('function');
        });
    });
});
//# sourceMappingURL=suggestors-integration.test.js.map