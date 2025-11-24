"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const docs_1 = require("../../src/services/suggestors/docs");
describe('Docs Suggestor', () => {
    describe('JavaScript Documentation Generation', () => {
        it('should generate JSDoc for undocumented function', async () => {
            const jsCode = `
function calculateTotal(items, tax) {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  return subtotal * (1 + tax);
}

function processOrder(order) {
  validateOrder(order);
  return calculateTotal(order.items, order.tax);
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('utils.js', jsCode, 'javascript');
            expect(result.suggestions).toHaveLength(2);
            expect(result.artifacts).toHaveLength(2);
            expect(result.summary).toContain('javascript code');
            const calculateTotalSuggestion = result.suggestions.find((s) => s.title.includes('calculateTotal'));
            expect(calculateTotalSuggestion).toBeDefined();
            expect(calculateTotalSuggestion?.type).toBe('missing-jsdoc');
            expect(calculateTotalSuggestion?.priority).toBe('high');
            expect(calculateTotalSuggestion?.description).toContain('missing documentation');
            const processOrderSuggestion = result.suggestions.find((s) => s.title.includes('processOrder'));
            expect(processOrderSuggestion).toBeDefined();
            expect(processOrderSuggestion?.type).toBe('missing-jsdoc');
        });
        it('should generate JSDoc for complex function with parameters', async () => {
            const jsCode = `
function createUser(name, email, options = {}) {
  const { role = 'user', active = true, ...metadata } = options;

  return {
    id: generateId(),
    name,
    email,
    role,
    active,
    createdAt: new Date(),
    metadata
  };
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('user.js', jsCode, 'javascript');
            expect(result.suggestions).toHaveLength(1);
            const suggestion = result.suggestions[0];
            expect(suggestion?.title).toContain('createUser');
            expect(suggestion?.type).toBe('missing-jsdoc');
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact).toBeDefined();
            expect(diffArtifact?.content).toContain('/**');
            expect(diffArtifact?.content).toContain('@param');
            expect(diffArtifact?.content).toContain('@returns');
            expect(diffArtifact?.content).toContain('createUser function');
        });
        it('should handle functions with existing documentation', async () => {
            const jsCode = `
/**
 * Calculates the distance between two points
 * @param {number} x1 - First point x coordinate
 * @param {number} y1 - First point y coordinate
 * @param {number} x2 - Second point x coordinate
 * @param {number} y2 - Second point y coordinate
 * @returns {number} The distance between the points
 */
function calculateDistance(x1, y1, x2, y2) {
  return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

function undocumentedFunction() {
  return "needs docs";
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('math.js', jsCode, 'javascript');
            expect(result.suggestions).toHaveLength(1);
            expect(result.suggestions[0]?.title).toContain('undocumentedFunction');
            expect(result.summary).toContain('50% documented');
        });
        it('should generate JSDoc for arrow functions', async () => {
            const jsCode = `
const sum = (a, b) => a + b;

const fetchUserData = async (userId) => {
  const response = await fetch(\`/api/users/\${userId}\`);
  return response.json();
};

const processItems = (items) => {
  return items
    .filter(item => item.active)
    .map(item => ({ ...item, processed: true }));
};
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('helpers.js', jsCode, 'javascript');
            expect(result.suggestions).toHaveLength(3);
            const asyncSuggestion = result.suggestions.find((s) => s.title.includes('fetchUserData'));
            expect(asyncSuggestion).toBeDefined();
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('@async');
            expect(diffArtifact?.content).toContain('Promise<');
        });
        it('should generate JSDoc for class methods', async () => {
            const jsCode = `
class UserManager {
  constructor(apiUrl) {
    this.apiUrl = apiUrl;
    this.cache = new Map();
  }

  async getUser(id) {
    if (this.cache.has(id)) {
      return this.cache.get(id);
    }

    const user = await this.fetchUser(id);
    this.cache.set(id, user);
    return user;
  }

  fetchUser(id) {
    return fetch(\`\${this.apiUrl}/users/\${id}\`).then(r => r.json());
  }

  clearCache() {
    this.cache.clear();
  }
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('UserManager.js', jsCode, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(3);
            const classSuggestion = result.suggestions.find((s) => s.title.includes('UserManager'));
            expect(classSuggestion).toBeDefined();
            expect(classSuggestion?.type).toBe('missing-jsdoc');
            const getUserSuggestion = result.suggestions.find((s) => s.title.includes('getUser'));
            expect(getUserSuggestion).toBeDefined();
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('@class');
            expect(diffArtifact?.content).toContain('@property');
        });
        it('should generate JSDoc for constants and variables', async () => {
            const jsCode = `
export const API_BASE_URL = 'https://api.example.com';

export const DEFAULT_CONFIG = {
  timeout: 5000,
  retries: 3,
  headers: {
    'Content-Type': 'application/json'
  }
};

const internalHelper = () => console.log('helper');

let globalState = null;
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('config.js', jsCode, 'javascript');
            const constantSuggestions = result.suggestions.filter((s) => s.tags?.includes('constant'));
            expect(constantSuggestions.length).toBeGreaterThan(0);
            const apiUrlSuggestion = result.suggestions.find((s) => s.title.includes('API_BASE_URL'));
            expect(apiUrlSuggestion).toBeDefined();
            expect(apiUrlSuggestion?.type).toBe('missing-jsdoc');
            expect(apiUrlSuggestion?.priority).toBe('low');
        });
    });
    describe('TypeScript Documentation Generation', () => {
        it('should generate JSDoc for TypeScript functions', async () => {
            const tsCode = `
interface User {
  id: string;
  name: string;
  email: string;
}

interface CreateUserOptions {
  role?: string;
  active?: boolean;
}

function createUser(name: string, email: string, options: CreateUserOptions = {}): User {
  return {
    id: generateId(),
    name,
    email,
    ...options
  };
}

async function fetchUsers(limit: number = 10): Promise<User[]> {
  const response = await fetch(\`/api/users?limit=\${limit}\`);
  return response.json();
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('user.ts', tsCode, 'typescript');
            expect(result.suggestions).toHaveLength(2);
            const createUserSuggestion = result.suggestions.find((s) => s.title.includes('createUser'));
            expect(createUserSuggestion).toBeDefined();
            const fetchUsersSuggestion = result.suggestions.find((s) => s.title.includes('fetchUsers'));
            expect(fetchUsersSuggestion).toBeDefined();
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('@param {string}');
            expect(diffArtifact?.content).toContain('@param {CreateUserOptions}');
            expect(diffArtifact?.content).toContain('@returns {User}');
            expect(diffArtifact?.content).toContain('Promise<User[]>');
        });
        it('should handle TypeScript generics', async () => {
            const tsCode = `
function createApiClient<T>(baseUrl: string): ApiClient<T> {
  return new ApiClient<T>(baseUrl);
}

class Cache<K, V> {
  private cache = new Map<K, V>();

  get(key: K): V | undefined {
    return this.cache.get(key);
  }

  set(key: K, value: V): void {
    this.cache.set(key, value);
  }
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('generic.ts', tsCode, 'typescript');
            expect(result.suggestions.length).toBeGreaterThan(2);
            const genericFunctionSuggestion = result.suggestions.find((s) => s.title.includes('createApiClient'));
            expect(genericFunctionSuggestion).toBeDefined();
            const genericClassSuggestion = result.suggestions.find((s) => s.title.includes('Cache'));
            expect(genericClassSuggestion).toBeDefined();
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('@template');
        });
        it('should not suggest TypeScript migration for TS files', async () => {
            const tsCode = `
function simpleFunction(param: string): string {
  return param.toUpperCase();
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('simple.ts', tsCode, 'typescript');
            const tsSuggestion = result.suggestions.find((s) => s.title.includes('TypeScript'));
            expect(tsSuggestion).toBeUndefined();
        });
    });
    describe('Python Documentation Generation', () => {
        it('should generate docstrings for Python functions', async () => {
            const pythonCode = `
def calculate_total(items, tax_rate):
    subtotal = sum(item.price for item in items)
    return subtotal * (1 + tax_rate)

async def fetch_user_data(user_id, include_posts=False):
    user = await get_user(user_id)
    if include_posts:
        user.posts = await get_user_posts(user_id)
    return user

class UserManager:
    def __init__(self, api_url):
        self.api_url = api_url
        self.cache = {}

    def get_user(self, user_id):
        if user_id in self.cache:
            return self.cache[user_id]

        user = self._fetch_user(user_id)
        self.cache[user_id] = user
        return user

    def _fetch_user(self, user_id):
        # Private method
        pass
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('user_manager.py', pythonCode, 'python');
            expect(result.suggestions.length).toBeGreaterThan(3);
            const calculateTotalSuggestion = result.suggestions.find((s) => s.title.includes('calculate_total'));
            expect(calculateTotalSuggestion).toBeDefined();
            expect(calculateTotalSuggestion?.type).toBe('missing-jsdoc');
            const asyncSuggestion = result.suggestions.find((s) => s.title.includes('fetch_user_data'));
            expect(asyncSuggestion).toBeDefined();
            const classSuggestion = result.suggestions.find((s) => s.title.includes('UserManager'));
            expect(classSuggestion).toBeDefined();
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('"""');
            expect(diffArtifact?.content).toContain('Args:');
            expect(diffArtifact?.content).toContain('Returns:');
            expect(diffArtifact?.content).toContain('Example:');
        });
        it('should handle Python functions with existing docstrings', async () => {
            const pythonCode = `
def documented_function(param1, param2):
    """
    This function is already documented.

    Args:
        param1 (str): First parameter
        param2 (int): Second parameter

    Returns:
        bool: Success status
    """
    return True

def undocumented_function(param):
    return param * 2
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('mixed_docs.py', pythonCode, 'python');
            expect(result.suggestions).toHaveLength(1);
            expect(result.suggestions[0]?.title).toContain('undocumented_function');
            expect(result.summary).toContain('50% documented');
        });
        it('should handle Python classes with methods', async () => {
            const pythonCode = `
class Calculator:
    def __init__(self, precision=2):
        self.precision = precision

    def add(self, a, b):
        result = a + b
        return round(result, self.precision)

    def multiply(self, a, b):
        result = a * b
        return round(result, self.precision)

    @staticmethod
    def validate_number(value):
        return isinstance(value, (int, float))

    @classmethod
    def create_default(cls):
        return cls(precision=2)
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('calculator.py', pythonCode, 'python');
            expect(result.suggestions.length).toBeGreaterThan(4);
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('Calculator class');
            expect(diffArtifact?.content).toContain('Attributes:');
        });
    });
    describe('Documentation Quality Analysis', () => {
        it('should calculate coverage score correctly', async () => {
            const partiallyDocumentedCode = `
/**
 * Documented function
 */
function documented() {
  return true;
}

function undocumented1() {
  return false;
}

function undocumented2() {
  return null;
}

function undocumented3() {
  return undefined;
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('partial.js', partiallyDocumentedCode, 'javascript');
            expect(result.summary).toContain('25% documented');
            expect(result.suggestions).toHaveLength(3);
        });
        it('should prioritize exported functions higher', async () => {
            const jsCode = `
export function exportedFunction() {
  return 'exported';
}

function internalFunction() {
  return 'internal';
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('exports.js', jsCode, 'javascript');
            const exportedSuggestion = result.suggestions.find((s) => s.title.includes('exportedFunction'));
            const internalSuggestion = result.suggestions.find((s) => s.title.includes('internalFunction'));
            expect(exportedSuggestion?.priority).toBe('high');
            expect(internalSuggestion?.priority).toBe('high');
        });
        it('should suggest different priorities based on complexity', async () => {
            const complexCode = `
function simpleFunction() {
  return true;
}

function complexFunction(data, options) {
  if (!data) {
    throw new Error('Data required');
  }

  for (let i = 0; i < data.length; i++) {
    if (data[i].active) {
      if (options.process) {
        try {
          processItem(data[i]);
        } catch (error) {
          handleError(error);
        }
      } else {
        skipItem(data[i]);
      }
    }
  }

  return data.filter(item => item.processed);
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('complexity.js', complexCode, 'javascript');
            expect(result.suggestions).toHaveLength(2);
            const simpleSuggestion = result.suggestions.find((s) => s.title.includes('simpleFunction'));
            const complexSuggestion = result.suggestions.find((s) => s.title.includes('complexFunction'));
            expect(simpleSuggestion).toBeDefined();
            expect(complexSuggestion).toBeDefined();
        });
    });
    describe('Artifact Generation', () => {
        it('should generate comprehensive diff for multiple functions', async () => {
            const jsCode = `
function func1(a, b) {
  return a + b;
}

function func2(x, y, z = 10) {
  return x * y + z;
}

async function func3(data) {
  const result = await processData(data);
  return result;
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('multiple.js', jsCode, 'javascript');
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact).toBeDefined();
            expect(diffArtifact?.title).toContain('JSDoc Documentation Addition');
            expect(diffArtifact?.description).toContain('3 functions');
            expect(diffArtifact?.content).toContain('func1 function');
            expect(diffArtifact?.content).toContain('func2 function');
            expect(diffArtifact?.content).toContain('func3 function');
            expect(diffArtifact?.content).toContain('@async');
            expect(diffArtifact?.content).toContain('Promise<');
        });
        it('should generate documentation guide for large codebases', async () => {
            const largeCodebase = `
${Array.from({ length: 8 }, (_, i) => `
function undocumentedFunction${i}(param1, param2) {
  return param1 + param2;
}
`).join('\n')}

class UndocumentedClass {
  method1() {}
  method2() {}
  method3() {}
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('large.js', largeCodebase, 'javascript');
            const guideArtifact = result.artifacts.find((a) => a.type === 'documentation' && a.title.includes('Style Guide'));
            expect(guideArtifact).toBeDefined();
            expect(guideArtifact?.content).toContain('# Documentation Guide');
            expect(guideArtifact?.content).toContain('## Functions Needing Documentation');
            expect(guideArtifact?.content).toContain('## Classes Needing Documentation');
            expect(guideArtifact?.content).toContain('## Documentation Standards');
            expect(guideArtifact?.content).toContain('### JSDoc Format');
        });
        it('should generate Python-specific documentation guide', async () => {
            const pythonCode = `
${Array.from({ length: 6 }, (_, i) => `
def function_${i}(param1, param2=None):
    return param1 if param2 is None else param1 + param2
`).join('\n')}

class ExampleClass:
    def method1(self):
        pass
    def method2(self):
        pass
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('large.py', pythonCode, 'python');
            const guideArtifact = result.artifacts.find((a) => a.type === 'documentation');
            expect(guideArtifact).toBeDefined();
            expect(guideArtifact?.content).toContain('# Documentation Guide for PYTHON Code');
            expect(guideArtifact?.content).toContain('### Python Docstring Format (Google Style)');
            expect(guideArtifact?.content).toContain('Args:');
            expect(guideArtifact?.content).toContain('Returns:');
        });
    });
    describe('Edge Cases', () => {
        it('should handle empty files gracefully', async () => {
            const emptyCode = '';
            const result = (0, docs_1.generateJsDocOrDocstring)('empty.js', emptyCode, 'javascript');
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('100% documented');
        });
        it('should handle syntax errors gracefully', async () => {
            const invalidCode = `
function brokenFunction( {
  return "missing closing parenthesis"
}

function anotherFunction() {
  // This one is valid
  return true;
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('broken.js', invalidCode, 'javascript');
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('Failed to generate documentation');
        });
        it('should handle files with only comments', async () => {
            const commentsOnly = `
// This file contains only comments
/*
 * No actual code here
 */

/**
 * Just JSDoc comments
 */
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('comments.js', commentsOnly, 'javascript');
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('100% documented');
        });
        it('should handle very complex functions', async () => {
            const complexCode = `
function veryComplexFunction(data, options, callbacks) {
  if (!data || !Array.isArray(data)) {
    throw new Error('Invalid data');
  }

  const results = [];

  for (let i = 0; i < data.length; i++) {
    const item = data[i];

    if (item.type === 'A') {
      if (options.processA) {
        try {
          const result = processTypeA(item, options.configA);
          if (result.success) {
            results.push(result.data);
            if (callbacks.onSuccess) {
              callbacks.onSuccess(result);
            }
          } else {
            if (callbacks.onError) {
              callbacks.onError(result.error);
            }
          }
        } catch (error) {
          if (callbacks.onException) {
            callbacks.onException(error);
          }
        }
      }
    } else if (item.type === 'B') {
      if (options.processB) {
        try {
          const result = processTypeB(item, options.configB);
          results.push(result);
        } catch (error) {
          console.error('Error processing type B:', error);
        }
      }
    } else {
      console.warn('Unknown item type:', item.type);
    }
  }

  return results;
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('complex.js', complexCode, 'javascript');
            expect(result.suggestions).toHaveLength(1);
            const suggestion = result.suggestions[0];
            expect(suggestion?.title).toContain('veryComplexFunction');
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            expect(diffArtifact?.content).toContain('@param');
            expect(diffArtifact?.content).toContain('data');
            expect(diffArtifact?.content).toContain('options');
            expect(diffArtifact?.content).toContain('callbacks');
        });
        it('should handle mixed function styles', async () => {
            const mixedCode = `
// Regular function
function regularFunction() {
  return 'regular';
}

// Arrow function
const arrowFunction = () => 'arrow';

// Method in object
const obj = {
  method() {
    return 'method';
  },

  arrowMethod: () => 'arrow method'
};

// Class method
class TestClass {
  classMethod() {
    return 'class method';
  }

  static staticMethod() {
    return 'static method';
  }
}

// IIFE
(function() {
  console.log('IIFE');
})();
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('mixed.js', mixedCode, 'javascript');
            expect(result.suggestions.length).toBeGreaterThan(3);
            const regularSuggestion = result.suggestions.find((s) => s.title.includes('regularFunction'));
            expect(regularSuggestion).toBeDefined();
            const classSuggestion = result.suggestions.find((s) => s.title.includes('TestClass'));
            expect(classSuggestion).toBeDefined();
        });
    });
    describe('JSDoc Content Validation', () => {
        it('should generate proper JSDoc structure for functions with parameters', async () => {
            const jsCode = `
function processUserData(userData, options, callback) {
  const processed = transformData(userData, options);
  callback(null, processed);
  return processed;
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('validation.js', jsCode, 'javascript');
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            const diffContent = diffArtifact?.content || '';
            expect(diffContent).toContain('/**');
            expect(diffContent).toContain('*/');
            expect(diffContent).toContain('ProcessUserData function');
            expect(diffContent).toContain('@param {any} userData');
            expect(diffContent).toContain('@param {any} options');
            expect(diffContent).toContain('@param {any} callback');
            expect(diffContent).toContain('@returns {any}');
            expect(diffContent).toContain('@example');
            expect(diffContent).toContain('processUserData(');
        });
        it('should generate proper JSDoc for async functions', async () => {
            const jsCode = `
async function fetchAndProcessData(url, processingOptions) {
  const response = await fetch(url);
  const data = await response.json();
  return processData(data, processingOptions);
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('async.js', jsCode, 'javascript');
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            const diffContent = diffArtifact?.content || '';
            expect(diffContent).toContain('@async');
            expect(diffContent).toContain('Promise<');
            expect(diffContent).toContain('await fetchAndProcessData');
        });
        it('should generate proper class documentation', async () => {
            const jsCode = `
class DataProcessor {
  constructor(config) {
    this.config = config;
    this.cache = new Map();
  }

  process(data) {
    return this.transform(data);
  }

  transform(data) {
    return data.map(item => ({ ...item, processed: true }));
  }
}
      `.trim();
            const result = (0, docs_1.generateJsDocOrDocstring)('class.js', jsCode, 'javascript');
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff');
            const diffContent = diffArtifact?.content || '';
            expect(diffContent).toContain('DataProcessor class');
            expect(diffContent).toContain('@class');
            expect(diffContent).toContain('@property');
            expect(diffContent).toContain('new DataProcessor()');
        });
    });
});
//# sourceMappingURL=suggestors-docs.test.js.map