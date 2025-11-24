# Node.js/Express Suggestor

This module provides comprehensive analysis for Node.js and Express applications, focusing on
performance optimization, security best practices, logging improvements, and dependency management.

## Features

### Framework Detection

- **Express.js**: Detects Express applications and middleware usage
- **Fastify**: Identifies modern high-performance framework usage
- **Koa**: Detects Koa.js framework patterns
- **NestJS**: Recognizes enterprise-grade Node.js framework
- **Hapi**: Identifies Hapi.js server configurations
- **Raw Node.js**: Detects native HTTP server implementations

### Performance Analysis

- **Caching Headers**: Detects missing HTTP caching strategies
- **Clustering**: Identifies single-process applications that could benefit from clustering
- **Connection Pooling**: Analyzes database connection management
- **Async Error Handling**: Checks for proper async/await error handling
- **Blocking Operations**: Detects synchronous file operations that block the event loop
- **Memory Leak Detection**: Identifies potential memory leak patterns

### Security Analysis

- **Helmet Middleware**: Checks for security header middleware
- **CORS Configuration**: Validates cross-origin resource sharing setup
- **Rate Limiting**: Identifies missing rate limiting protection
- **Input Validation**: Checks for request size limits and validation
- **Dependency Vulnerabilities**: Analyzes package.json for known security issues

### Logging & Monitoring

- **Console.log Detection**: Identifies debug statements in production code
- **Structured Logging**: Suggests modern logging libraries (pino, winston)
- **Error Monitoring**: Checks for error tracking service integration
- **Performance Monitoring**: Suggests APM and monitoring solutions

### Dependency Management

- **Outdated Dependencies**: Identifies packages that need updates
- **Security Vulnerabilities**: Checks for known CVEs in dependencies
- **Performance Optimizations**: Suggests faster alternatives and optimizations
- **Bundle Size**: Analyzes impact of dependencies on application size

## API Reference

### Main Function

```typescript
export async function analyzeNodeServer(
  filePath: string,
  code: string
): Promise<NodeAnalysisResult>;
```

**Parameters:**

- `filePath`: Absolute path to the Node.js/Express file being analyzed
- `code`: Source code content as a string

**Returns:** `NodeAnalysisResult` object containing comprehensive analysis

### Analysis Result Structure

```typescript
interface NodeAnalysisResult {
  filePath: string;
  analysisTimestamp: Date;
  framework: NodeFramework;
  serverType: ServerType;
  performanceIssues: PerformanceIssue[];
  securityIssues: SecurityIssue[];
  loggingIssues: LoggingIssue[];
  suggestions: NodeSuggestion[];
  modernizationScore: number; // 0-100 score
  diffs: string[]; // Unified diff patches
}
```

## Usage Examples

### Basic Express Server Analysis

```typescript
import { analyzeNodeServer } from './suggestors/node';

const expressCode = `
const express = require('express');
const app = express();

app.get('/', (req, res) => {
  console.log('Request received');
  res.json({ message: 'Hello World' });
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
`;

const result = await analyzeNodeServer('/path/to/server.js', expressCode);

console.log('Framework:', result.framework.type); // 'express'
console.log('Modernization Score:', result.modernizationScore); // e.g., 45
console.log('Performance Issues:', result.performanceIssues.length); // e.g., 3
console.log('Security Issues:', result.securityIssues.length); // e.g., 2
```

### Advanced Server with Best Practices

```typescript
const optimizedCode = `
const cluster = require('cluster');
const numCPUs = require('os').cpus().length;
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const logger = require('pino')();

if (cluster.isMaster) {
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }
} else {
  const app = express();
  
  // Security middleware
  app.use(helmet());
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
  }));
  
  app.get('/', (req, res) => {
    logger.info('Request received');
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ message: 'Hello World' });
  });
  
  app.listen(3000, () => {
    logger.info('Server running on port 3000');
  });
}
`;

const optimizedResult = await analyzeNodeServer('/path/to/server.js', optimizedCode);
console.log('Modernization Score:', optimizedResult.modernizationScore); // e.g., 85
```

### Integration with Analysis Worker

```typescript
// In src/jobs/workers/analyze.ts
import { analyzeNodeServer } from '../services/suggestors/node';

export async function analyzeNodeServerFile(filePath: string): Promise<void> {
  try {
    const fileContent = await fs.readFile(filePath, 'utf-8');
    const analysis = await analyzeNodeServer(filePath, fileContent);

    // Process analysis results
    console.log(`Node.js Analysis Complete for ${filePath}`);
    console.log(`Framework: ${analysis.framework.type}`);
    console.log(`Modernization Score: ${analysis.modernizationScore}/100`);

    // Log issues by severity
    const criticalIssues = [
      ...analysis.performanceIssues.filter((i) => i.severity === 'critical'),
      ...analysis.securityIssues.filter((i) => i.severity === 'critical'),
    ];

    if (criticalIssues.length > 0) {
      console.log(`⚠️  ${criticalIssues.length} critical issues found:`);
      criticalIssues.forEach((issue) => {
        console.log(`  - ${issue.description}`);
        console.log(`    Suggestion: ${issue.suggestion}`);
      });
    }

    // Apply automatic fixes if requested
    if (analysis.diffs.length > 0) {
      console.log(`📝 Generated ${analysis.diffs.length} improvement patches`);
      // Could integrate with git or file system to apply patches
    }
  } catch (error) {
    console.error('Node.js analysis failed:', error);
  }
}
```

### Custom Analysis Configuration

```typescript
// Extended analysis with custom rules
const customAnalysis = await analyzeNodeServer(filePath, code);

// Filter suggestions by priority
const highPrioritySuggestions = customAnalysis.suggestions
  .filter((s) => s.priority === 'high' || s.priority === 'critical')
  .sort((a, b) => {
    const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    return priorityOrder[b.priority] - priorityOrder[a.priority];
  });

console.log('Top Priority Improvements:');
highPrioritySuggestions.forEach((suggestion, index) => {
  console.log(`${index + 1}. ${suggestion.title}`);
  console.log(`   ${suggestion.description}`);
  console.log(`   Impact: ${suggestion.estimatedImpact}`);
  console.log(`   Implementation: ${suggestion.implementation}\n`);
});
```

## Transformation Examples

### Clustering Implementation

**Before:**

```javascript
const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.json({ message: 'Hello World' });
});

app.listen(3000);
```

**After (Generated Diff):**

```javascript
const cluster = require('cluster');
const numCPUs = require('os').cpus().length;
const express = require('express');

if (cluster.isMaster) {
  console.log(`Master ${process.pid} is running`);

  // Fork workers
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died`);
    cluster.fork();
  });
} else {
  // Worker process
  const app = express();

  app.get('/', (req, res) => {
    res.json({ message: 'Hello World' });
  });

  app.listen(3000);
  console.log(`Worker ${process.pid} started`);
}
```

### Security Headers Implementation

**Before:**

```javascript
const express = require('express');
const app = express();
```

**After (Generated Diff):**

```javascript
const express = require('express');
const helmet = require('helmet');
const app = express();

// Security middleware
app.use(helmet());
```

### Structured Logging Implementation

**Before:**

```javascript
app.get('/', (req, res) => {
  console.log('Request received');
  res.json({ message: 'Hello World' });
});
```

**After (Generated Diff):**

```javascript
const logger = require('pino')();

app.get('/', (req, res) => {
  logger.info('Request received');
  res.json({ message: 'Hello World' });
});
```

## Integration Points

### LLM Service Integration

```typescript
// In src/services/llm.ts
import { analyzeNodeServer } from './suggestors/node';

export async function generateNodeImprovements(filePath: string, code: string) {
  const analysis = await analyzeNodeServer(filePath, code);

  const prompt = `
  Analyze this Node.js/Express server and provide specific improvement recommendations:
  
  Framework: ${analysis.framework.type}
  Modernization Score: ${analysis.modernizationScore}/100
  
  Performance Issues (${analysis.performanceIssues.length}):
  ${analysis.performanceIssues.map((issue) => `- ${issue.description}`).join('\n')}
  
  Security Issues (${analysis.securityIssues.length}):
  ${analysis.securityIssues.map((issue) => `- ${issue.description}`).join('\n')}
  
  Logging Issues (${analysis.loggingIssues.length}):
  ${analysis.loggingIssues.map((issue) => `- ${issue.description}`).join('\n')}
  
  Provide detailed implementation steps for the top 3 priority improvements.
  `;

  return await callLLM(prompt);
}
```

### Quality Metrics

The analyzer provides a comprehensive modernization score (0-100) based on:

- **Framework Choice** (0-15 points): Modern frameworks score higher
- **Performance Optimization** (0-25 points): Clustering, caching, async handling
- **Security Implementation** (0-25 points): Security headers, rate limiting, validation
- **Code Quality** (0-20 points): Error handling, logging, monitoring
- **Dependency Management** (0-15 points): Up-to-date, secure dependencies

### Best Practices Detected

1. **High Performance**:
   - Clustering enabled for multi-core utilization
   - HTTP caching headers configured
   - Connection pooling for databases
   - Async error handling implemented

2. **Strong Security**:
   - Helmet middleware for security headers
   - Rate limiting protection
   - CORS properly configured
   - Input validation and size limits

3. **Production Ready**:
   - Structured logging with pino/winston
   - Error monitoring service integrated
   - Graceful shutdown handling
   - Health check endpoints

4. **Modern Dependencies**:
   - Current Node.js version (18+)
   - Updated npm packages
   - No known security vulnerabilities
   - Optimized bundle size
