# Tech Stack Detection Implementation

This document describes the implementation of technology stack detection in the analyze worker.

## Overview

The `detectTechStack()` function in `src/jobs/workers/analyze.ts` analyzes cloned repositories to
automatically detect programming languages, frameworks, build tools, and other technologies based
on:

1. **package.json dependencies** (for Node.js projects)
2. **File extension patterns** (.ts, .vue, .jsx, etc.)
3. **Configuration files** (tsconfig.json, vite.config.js, etc.)
4. **Lock files** (package-lock.json, yarn.lock, pnpm-lock.yaml)

## Tech Stack Interface

```typescript
interface TechStack {
  primary: string[]; // Languages: 'javascript', 'typescript', 'python'
  frameworks: string[]; // Frameworks: 'vue', 'react', 'express', 'nestjs'
  runtime: string[]; // Runtime: 'node', 'deno', 'browser'
  buildTools: string[]; // Build tools: 'vite', 'webpack', 'rollup'
  testing: string[]; // Testing: 'jest', 'vitest', 'cypress'
  linting: string[]; // Linting: 'eslint', 'prettier', 'tslint'
  packageManager: string; // Package manager: 'npm', 'yarn', 'pnpm'
  confidence: {
    // Confidence scores (0-1)
    [technology: string]: number;
  };
}
```

## Detection Methods

### 1. Package.json Analysis

Analyzes `dependencies` and `devDependencies` to detect:

**Frameworks:**

- Vue: `vue`, `@vue/cli`, `nuxt`
- React: `react`, `next`, `@testing-library/react`
- Angular: `angular`, `@angular/core`
- Express: `express`, `fastify`, `koa`, `nestjs`
- Svelte: `svelte`, `sveltekit`

**Build Tools:**

- `vite`, `webpack`, `rollup`, `esbuild`, `parcel`, `snowpack`

**Testing:**

- `jest`, `vitest`, `mocha`, `cypress`, `playwright`

**Linting:**

- `eslint`, `prettier`, `tslint`, `@typescript-eslint/parser`

**Language Detection:**

- TypeScript: `typescript`, `@types/node`

### 2. File Pattern Analysis

Analyzes file extensions to detect languages:

```typescript
const fileStats = {
  '.ts': 0,
  '.tsx': 0, // TypeScript
  '.js': 0,
  '.jsx': 0, // JavaScript
  '.vue': 0, // Vue
  '.py': 0, // Python
  '.go': 0,
  '.rs': 0, // Go, Rust
  '.html': 0,
  '.css': 0, // Web assets
};
```

**Detection Logic:**

- TypeScript: `.ts` or `.tsx` files present
- JavaScript: `.js` or `.jsx` files (if no TypeScript)
- Vue: `.vue` files present → auto-detects Vue framework
- React: `.jsx` or `.tsx` files → infers React framework

### 3. Configuration File Analysis

Detects technologies based on config files:

**Framework Configs:**

- `vue.config.js`, `nuxt.config.js` → Vue
- `vite.config.*` → Vite build tool
- `webpack.config.*` → Webpack build tool
- `tsconfig.json` → TypeScript

**Tool Configs:**

- `.eslintrc.*` → ESLint
- `.prettierrc*` → Prettier

### 4. Package Manager Detection

Detects package manager based on lock files:

- `pnpm-lock.yaml` → pnpm
- `yarn.lock` → yarn
- `package-lock.json` → npm (default)

## Confidence Scoring

Each detected technology receives a confidence score (0-1):

- **Package.json dependencies**: 0.9-0.95 confidence
- **File extension analysis**: Proportional to file count
- **Configuration files**: 0.9 confidence
- **Inferred technologies**: 0.7-0.8 confidence

## Integration with Analysis Pipeline

The tech stack detection is integrated at **Step 4** of the analysis pipeline:

```typescript
// Step 4: Detect tech stack
const techStack = await detectTechStack(workingDir, files);

// Step 5: Perform static code analysis (with tech stack context)
const scanResults = await performStaticScan(workingDir, analysisType, techStack);

// Step 6: Generate LLM suggestions (with tech stack context)
const suggestions = await generateLLMSuggestions(analysisId, scanResults, techStack);

// Step 7: Generate documentation (with tech stack context)
const docArtifacts = await generateDocumentation(analysisId, scanResults, techStack);
```

## Tech Stack-Aware Analysis

### Static Analysis

Generates different issues based on detected stack:

- **TypeScript projects**: Type complexity warnings
- **Vue projects**: Component structure suggestions
- **React projects**: Hook and component patterns
- **Express projects**: Security middleware recommendations

### LLM Suggestions

Provides framework-specific refactoring advice:

- **Vue**: Composables for complex logic
- **React**: Custom hooks for reusable logic
- **Express**: Security middleware and validation

### Documentation Generation

Creates tech-stack specific documentation:

- **Vue**: Component usage examples with TypeScript/JavaScript
- **React**: Component documentation with hooks
- **Express**: API endpoint documentation
- **General**: README with detected tech stack info

## Example Detection Results

### Vue + TypeScript Project

```json
{
  "primary": ["typescript"],
  "frameworks": ["vue"],
  "runtime": ["node"],
  "buildTools": ["vite"],
  "testing": ["vitest"],
  "linting": ["eslint", "prettier"],
  "packageManager": "pnpm",
  "confidence": {
    "typescript": 0.95,
    "vue": 0.95,
    "vite": 0.9,
    "eslint": 0.9
  }
}
```

### React + JavaScript Project

```json
{
  "primary": ["javascript"],
  "frameworks": ["react"],
  "runtime": ["node"],
  "buildTools": ["webpack"],
  "testing": ["jest"],
  "linting": ["eslint"],
  "packageManager": "yarn",
  "confidence": {
    "javascript": 0.85,
    "react": 0.8,
    "webpack": 0.9,
    "jest": 0.9
  }
}
```

## Testing

Run the tech stack detection test:

```bash
node test-tech-stack-detection.js
```

This test creates mock repositories with different tech stacks and validates the file structure
creation.

## Future Enhancements

- [ ] **Python Detection**: Django, Flask, FastAPI framework detection
- [ ] **Go Detection**: Gin, Echo framework detection
- [ ] **Rust Detection**: Actix, Warp framework detection
- [ ] **Database Detection**: MongoDB, PostgreSQL, Redis detection
- [ ] **Cloud Platform Detection**: AWS, Vercel, Netlify deployment configs
- [ ] **Monorepo Detection**: Lerna, Nx, Rush monorepo tools
- [ ] **Mobile Detection**: React Native, Flutter detection
- [ ] **Content Analysis**: Parse actual code for more accurate detection

## Performance Considerations

- **File System Scanning**: Efficient recursive directory traversal
- **Package.json Parsing**: Single file read with JSON.parse
- **Confidence Calculation**: O(n) where n = number of detected technologies
- **Memory Usage**: Minimal - only stores file paths and detection results

The tech stack detection adds minimal overhead (~100-500ms) to the analysis pipeline while providing
crucial context for generating relevant suggestions and documentation.
