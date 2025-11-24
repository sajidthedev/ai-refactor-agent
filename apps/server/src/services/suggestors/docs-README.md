# Documentation Suggestor

This module provides comprehensive documentation generation for JavaScript, TypeScript, and Python
code. It analyzes functions, classes, and variables to generate JSDoc comments, TypeScript
documentation, and Python docstrings with intelligent type inference.

## Features

### Multi-Language Support

- **JavaScript**: Generates JSDoc comments with type inference
- **TypeScript**: Leverages type annotations and generates comprehensive JSDoc
- **Python**: Creates Google-style docstrings with parameter and return type documentation

### Code Analysis

- **Function Detection**: Identifies regular functions, async functions, arrow functions, and class
  methods
- **Class Analysis**: Analyzes classes, properties, methods, and inheritance patterns
- **Variable Analysis**: Detects constants, variables, and their inferred types
- **Type Inference**: Smart type detection from usage patterns, return statements, and assignments

### Documentation Generation

- **JSDoc Comments**: Complete @param, @returns, @example, @async tags
- **Parameter Documentation**: Type inference, optional parameters, default values
- **Return Type Analysis**: Infers return types from function body and TypeScript annotations
- **Complexity Analysis**: Estimates function complexity for documentation priority
- **Coverage Scoring**: Calculates documentation coverage percentage

### Intelligent Features

- **Smart Type Inference**: Analyzes literals, expressions, and patterns
- **Union Type Detection**: Handles TypeScript union types and optional parameters
- **Array Type Analysis**: Detects array types and element types
- **Async Function Support**: Special handling for Promise return types
- **Generic Type Support**: Basic generic type detection and documentation

## API Reference

### Main Function

```typescript
export function generateJsDocOrDocstring(
  filePath: string,
  code: string,
  language: SupportedLanguage
): DocumentationResult;
```

**Parameters:**

- `filePath`: Absolute path to the source file being analyzed
- `code`: Source code content as a string
- `language`: Target language - 'javascript', 'typescript', or 'python'

**Returns:** `DocumentationResult` object containing comprehensive analysis

### Analysis Result Structure

```typescript
interface DocumentationResult {
  filePath: string;
  language: SupportedLanguage;
  analysisTimestamp: Date;
  functions: FunctionAnalysis[]; // Detected functions with analysis
  classes: ClassAnalysis[]; // Detected classes with methods/properties
  variables: VariableAnalysis[]; // Detected variables with type info
  coverageScore: number; // Documentation coverage (0-100)
  suggestions: DocSuggestion[]; // Actionable documentation suggestions
  diffs: string[]; // Unified diff patches for improvements
}
```

### Function Analysis

```typescript
interface FunctionAnalysis {
  name: string; // Function name
  type: 'function' | 'method' | 'arrow' | 'async';
  line: number; // Starting line number
  column: number; // Starting column
  parameters: ParameterInfo[]; // Parameter analysis with types
  returnType: TypeInfo; // Inferred return type
  isAsync: boolean; // Async function detection
  isExported: boolean; // Export status
  hasDocumentation: boolean; // Existing documentation check
  complexity: number; // Cyclomatic complexity estimate
  suggestedDoc: string; // Generated JSDoc/docstring
}
```

## Usage Examples

### Basic JavaScript Documentation

```typescript
import { generateJsDocOrDocstring } from './suggestors/docs';

const jsCode = `
function calculateTotal(price, tax, discount) {
  const subtotal = price + tax;
  return subtotal - discount;
}

class ShoppingCart {
  constructor() {
    this.items = [];
  }
  
  addItem(item) {
    this.items.push(item);
  }
}
`;

const result = generateJsDocOrDocstring('/src/utils.js', jsCode, 'javascript');

console.log('Documentation Analysis:');
console.log(`Functions: ${result.functions.length}`);
console.log(`Classes: ${result.classes.length}`);
console.log(`Coverage: ${result.coverageScore}%`);
console.log(`Suggestions: ${result.suggestions.length}`);

// Access generated documentation
result.functions.forEach((func) => {
  console.log(`Function: ${func.name}`);
  console.log(`Suggested JSDoc:`);
  console.log(func.suggestedDoc);
});
```

### TypeScript with Type Analysis

```typescript
const tsCode = `
interface User {
  id: number;
  name: string;
  email?: string;
}

async function fetchUser(id: number): Promise<User> {
  const response = await fetch(\`/api/users/\${id}\`);
  if (!response.ok) {
    throw new Error('User not found');
  }
  return response.json();
}

class UserService {
  private users: User[] = [];
  
  async getUser(id: number): Promise<User | null> {
    // Check cache first
    const cached = this.users.find(user => user.id === id);
    if (cached) return cached;
    
    // Fetch from API
    try {
      const user = await fetchUser(id);
      this.users.push(user);
      return user;
    } catch (error) {
      return null;
    }
  }
}
`;

const tsResult = generateJsDocOrDocstring('/src/user-service.ts', tsCode, 'typescript');

// TypeScript analysis includes type annotations
tsResult.functions.forEach((func) => {
  console.log(`Function: ${func.name}`);
  console.log(`Return Type: ${func.returnType.type}`);
  console.log(`Parameters:`);
  func.parameters.forEach((param) => {
    console.log(`  - ${param.name}: ${param.type.type}`);
  });
});
```

### Python Docstring Generation

```typescript
const pythonCode = `
def calculate_area(width, height=10):
    result = width * height
    return result

class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = height
    
    def get_area(self):
        return self.width * self.height
    
    def get_perimeter(self):
        return 2 * (self.width + self.height)
`;

const pyResult = generateJsDocOrDocstring('/src/geometry.py', pythonCode, 'python');

// Python analysis generates Google-style docstrings
console.log('Generated Python Docstrings:');
pyResult.functions.forEach((func) => {
  console.log(`\nFunction: ${func.name}`);
  console.log(func.suggestedDoc);
});
```

### Integration with Analysis Worker

```typescript
// In src/jobs/workers/analyze.ts
import { generateJsDocOrDocstring } from '../services/suggestors/docs';

export async function analyzeFileDocumentation(filePath: string): Promise<void> {
  try {
    const fileContent = await fs.readFile(filePath, 'utf-8');
    const language = getLanguageFromPath(filePath); // 'javascript' | 'typescript' | 'python'

    const analysis = await generateJsDocOrDocstring(filePath, fileContent, language);

    console.log(`Documentation Analysis Complete for ${filePath}`);
    console.log(`Coverage Score: ${analysis.coverageScore}/100`);

    // Log undocumented functions
    const undocumented = analysis.functions.filter((f) => !f.hasDocumentation);
    if (undocumented.length > 0) {
      console.log(`📝 ${undocumented.length} functions need documentation:`);
      undocumented.forEach((func) => {
        const priority = func.isExported ? '🔴 HIGH' : func.complexity > 5 ? '🟡 MED' : '🟢 LOW';
        console.log(`  ${priority} - ${func.name} (line ${func.line})`);
      });
    }

    // Show high-priority suggestions
    const highPriority = analysis.suggestions.filter((s) => s.priority === 'high');
    if (highPriority.length > 0) {
      console.log(`\n⚠️  ${highPriority.length} high-priority documentation issues:`);
      highPriority.forEach((suggestion) => {
        console.log(`  - ${suggestion.description} (line ${suggestion.line})`);
      });
    }

    // Apply automatic documentation patches if requested
    if (analysis.diffs.length > 0) {
      console.log(`📄 Generated ${analysis.diffs.length} documentation patches`);
      // Could integrate with file system to apply patches
    }
  } catch (error) {
    console.error('Documentation analysis failed:', error);
  }
}

function getLanguageFromPath(filePath: string): 'javascript' | 'typescript' | 'python' {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.ts':
    case '.tsx':
      return 'typescript';
    case '.py':
      return 'python';
    default:
      return 'javascript';
  }
}
```

## Generated Documentation Examples

### JavaScript Function Documentation

**Before:**

```javascript
function calculateTotal(price, tax, discount) {
  const subtotal = price + tax;
  return subtotal - discount;
}
```

**After (Generated JSDoc):**

```javascript
/**
 * CalculateTotal function
 *
 * @param {number} price - Parameter description
 * @param {number} tax - Parameter description
 * @param {number} discount - Parameter description
 * @returns {number} Return description
 * @example
 * // Example usage of calculateTotal
 * calculateTotal(price_value, tax_value, discount_value);
 */
function calculateTotal(price, tax, discount) {
  const subtotal = price + tax;
  return subtotal - discount;
}
```

### TypeScript Async Function Documentation

**Before:**

```typescript
async function fetchUser(id: number): Promise<User> {
  const response = await fetch(`/api/users/${id}`);
  return response.json();
}
```

**After (Generated JSDoc):**

```typescript
/**
 * FetchUser function
 * @description This function has multiple parameters and may benefit from detailed documentation
 *
 * @param {number} id - Parameter description
 * @returns {Promise<User>} Return description
 * @async
 * @example
 * // Example usage of fetchUser
 * await fetchUser(id_value);
 */
async function fetchUser(id: number): Promise<User> {
  const response = await fetch(`/api/users/${id}`);
  return response.json();
}
```

### Python Function Documentation

**Before:**

```python
def calculate_area(width, height=10):
    return width * height
```

**After (Generated Docstring):**

```python
def calculate_area(width, height=10):
    """
    Calculate_area function.

    Args:
        width (Any): Parameter description.
        height (Any, optional): Parameter description. Defaults to 10.

    Returns:
        Any: Return description.

    Example:
        >>> calculate_area(width_value, height_value)
        result
    """
    return width * height
```

### Class Documentation

**Before:**

```typescript
class UserService {
  private users: User[] = [];

  async getUser(id: number): Promise<User | null> {
    return this.users.find((user) => user.id === id) || null;
  }
}
```

**After (Generated JSDoc):**

```typescript
/**
 * UserService class
 * @description Class description here
 *
 * @class
 * @property {Array} users @private  - Property description
 * @example
 * const instance = new UserService();
 */
class UserService {
  private users: User[] = [];

  /**
   * GetUser function
   *
   * @param {number} id - Parameter description
   * @returns {Promise<User | null>} Return description
   * @async
   * @example
   * // Example usage of getUser
   * await getUser(id_value);
   */
  async getUser(id: number): Promise<User | null> {
    return this.users.find((user) => user.id === id) || null;
  }
}
```

## Type Inference Features

### Smart Type Detection

The analyzer provides intelligent type inference:

1. **Literal Types**: Detects string, number, boolean literals
2. **Array Types**: Identifies arrays and infers element types
3. **Object Types**: Recognizes object literals and structures
4. **Function Types**: Detects function expressions and arrow functions
5. **Union Types**: Handles TypeScript union types (string | number)
6. **Generic Types**: Basic support for generic type parameters
7. **Promise Types**: Special handling for async function return types

### Confidence Scoring

Each type inference includes a confidence score (0.0-1.0):

- **1.0**: Explicit type annotation or literal value
- **0.9**: Strong inference from usage patterns
- **0.8**: Good inference from context
- **0.5**: Basic inference from structure
- **0.3**: Weak inference or fallback
- **0.1**: Unknown or any type

### Type Annotation Examples

```typescript
// High confidence (1.0) - explicit types
function add(a: number, b: number): number {
  return a + b;
}

// Good confidence (0.9) - literal inference
const message = 'Hello'; // inferred as string

// Medium confidence (0.8) - pattern inference
const items = [1, 2, 3]; // inferred as Array<number>

// Lower confidence (0.5) - structural inference
const config = { port: 3000 }; // inferred as object

// Fallback confidence (0.3) - unknown
function process(data) {
  return data;
} // inferred as any
```

## Quality Metrics

### Documentation Coverage Score

The analyzer calculates a coverage score (0-100) based on:

- Functions with documentation / Total functions
- Classes with documentation / Total classes
- Exported variables with documentation / Total exported variables

### Suggestion Priority Levels

1. **High Priority**: Exported functions, complex functions (complexity > 5), public APIs
2. **Medium Priority**: Non-exported functions, class methods, important utilities
3. **Low Priority**: Simple functions, internal utilities, getters/setters

### Complexity Analysis

Function complexity is estimated using cyclomatic complexity:

- **1**: Simple linear function
- **2-5**: Moderate complexity with conditionals
- **6-10**: Complex function with multiple branches
- **11+**: Highly complex function needing refactoring

## Integration with LLM Services

```typescript
// In src/services/llm.ts
import { generateJsDocOrDocstring } from './suggestors/docs';

export async function generateImprovedDocumentation(filePath: string, code: string) {
  const language = getLanguageFromExtension(filePath);
  const analysis = generateJsDocOrDocstring(filePath, code, language);

  const prompt = `
  Improve the documentation for this ${language} code:
  
  Current Coverage: ${analysis.coverageScore}%
  
  Functions needing documentation (${analysis.functions.filter((f) => !f.hasDocumentation).length}):
  ${analysis.functions
    .filter((f) => !f.hasDocumentation)
    .map((f) => `- ${f.name} (line ${f.line}, complexity: ${f.complexity})`)
    .join('\n')}
  
  High-priority suggestions:
  ${analysis.suggestions
    .filter((s) => s.priority === 'high')
    .map((s) => `- ${s.description}`)
    .join('\n')}
  
  Please provide detailed, contextual documentation for the most important functions.
  `;

  return await callLLM(prompt);
}
```

This documentation suggestor provides comprehensive analysis and generation capabilities for
multiple programming languages, making it an essential tool for maintaining high-quality code
documentation across projects.
