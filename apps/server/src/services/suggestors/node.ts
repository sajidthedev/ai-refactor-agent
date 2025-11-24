import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import { createTwoFilesPatch } from 'diff';
import * as fs from 'fs';
import * as path from 'path';
import {
  Suggestion,
  DocArtifact,
  SuggestorResult,
  createSuggestion,
  createArtifact,
  generateSummary,
} from './types';

// Types for Node.js/Express analysis
export interface NodeAnalysisResult {
  filePath: string;
  analysisTimestamp: Date;
  framework: NodeFramework;
  serverType: ServerType;
  performanceIssues: PerformanceIssue[];
  securityIssues: SecurityIssue[];
  loggingIssues: LoggingIssue[];
  suggestions: NodeSuggestion[];
  modernizationScore: number;
  diffs: string[];
}

export interface NodeFramework {
  type:
    | 'express'
    | 'fastify'
    | 'koa'
    | 'hapi'
    | 'nestjs'
    | 'raw-node'
    | 'unknown';
  version?: string;
  detected: boolean;
  confidence: number;
}

export interface ServerType {
  hasRoutes: boolean;
  hasMiddleware: boolean;
  hasClustering: boolean;
  hasErrorHandling: boolean;
  hasAsyncHandling: boolean;
  hasConnectionPooling: boolean;
}

export interface PerformanceIssue {
  type:
    | 'caching'
    | 'clustering'
    | 'pooling'
    | 'async-errors'
    | 'blocking-operations'
    | 'memory-leaks'
    | 'outdated-dependencies';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  line?: number;
  suggestion: string;
}

export interface SecurityIssue {
  type:
    | 'dependency-vulnerability'
    | 'cors'
    | 'helmet'
    | 'rate-limiting'
    | 'input-validation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  line?: number;
  suggestion: string;
}

export interface LoggingIssue {
  type:
    | 'console-log'
    | 'missing-logger'
    | 'poor-error-logging'
    | 'no-monitoring';
  severity: 'low' | 'medium' | 'high';
  description: string;
  line?: number;
  suggestion: string;
}

export interface NodeSuggestion {
  type: 'performance' | 'security' | 'logging' | 'modernization' | 'dependency';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  implementation: string;
  estimatedImpact: string;
}

// Main export function
export async function analyzeNodeServer(
  filePath: string,
  code: string
): Promise<SuggestorResult> {
  try {
    // Parse the JavaScript/TypeScript code
    const ast = parseNodeScript(code, filePath);

    // Analyze the server structure
    const framework = detectFramework(ast, code);
    const serverType = analyzeServerStructure(ast);

    // Detect various issues
    const performanceIssues = detectPerformanceIssues(ast, code);
    const securityIssues = detectSecurityIssues(ast, code);
    const loggingIssues = detectLoggingIssues(ast, code);

    // Analyze package.json if available
    const packageIssues = await analyzePackageDependencies(filePath);

    // Convert to unified suggestions format
    const suggestions = generateUnifiedSuggestions(
      framework,
      serverType,
      performanceIssues,
      securityIssues,
      loggingIssues,
      packageIssues
    );

    // Generate artifacts (diffs, configurations, etc.)
    const artifacts = generateNodeArtifacts(code, suggestions, filePath);

    // Generate summary
    const summary = generateSummary(
      suggestions,
      artifacts.length,
      `${framework.type} server`
    );

    return {
      suggestions,
      artifacts,
      summary,
    };
  } catch (error) {
    console.error('Error analyzing Node.js server:', error);
    return {
      suggestions: [],
      artifacts: [],
      summary: `Failed to analyze Node.js server: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

function parseNodeScript(code: string, filePath: string): t.File {
  const isTypeScript = filePath.endsWith('.ts') || filePath.endsWith('.tsx');

  return parse(code, {
    sourceType: 'module',
    allowImportExportEverywhere: true,
    allowReturnOutsideFunction: true,
    plugins: [
      'jsx',
      'typescript',
      'decorators-legacy',
      'classProperties',
      'objectRestSpread',
      'asyncGenerators',
      'functionBind',
      'exportDefaultFrom',
      'exportNamespaceFrom',
      'dynamicImport',
      'nullishCoalescingOperator',
      'optionalChaining',
      ...(isTypeScript ? ['typescript' as const] : []),
    ],
  });
}

function detectFramework(_ast: t.File, code: string): NodeFramework {
  let framework: NodeFramework = {
    type: 'unknown',
    detected: false,
    confidence: 0,
  };

  // Check for Express
  if (
    code.includes('express()') ||
    code.includes("require('express')") ||
    code.includes("from 'express'")
  ) {
    framework = { type: 'express', detected: true, confidence: 0.9 };
  }

  // Check for Fastify
  else if (
    code.includes('fastify(') ||
    code.includes("require('fastify')") ||
    code.includes("from 'fastify'")
  ) {
    framework = { type: 'fastify', detected: true, confidence: 0.9 };
  }

  // Check for Koa
  else if (
    code.includes('new Koa()') ||
    code.includes("require('koa')") ||
    code.includes("from 'koa'")
  ) {
    framework = { type: 'koa', detected: true, confidence: 0.9 };
  }

  // Check for NestJS
  else if (code.includes('@nestjs') || code.includes('NestFactory')) {
    framework = { type: 'nestjs', detected: true, confidence: 0.9 };
  }

  // Check for Hapi
  else if (code.includes('@hapi/hapi') || code.includes('Hapi.Server')) {
    framework = { type: 'hapi', detected: true, confidence: 0.9 };
  }

  // Check for raw Node.js server
  else if (
    code.includes('http.createServer') ||
    code.includes('https.createServer')
  ) {
    framework = { type: 'raw-node', detected: true, confidence: 0.8 };
  }

  return framework;
}

function analyzeServerStructure(ast: t.File): ServerType {
  let hasRoutes = false;
  let hasMiddleware = false;
  let hasClustering = false;
  let hasErrorHandling = false;
  let hasAsyncHandling = false;
  let hasConnectionPooling = false;

  traverse(ast, {
    CallExpression(nodePath) {
      const { node } = nodePath;

      // Check for routes
      if (t.isMemberExpression(node.callee)) {
        const property = node.callee.property;
        if (t.isIdentifier(property)) {
          const methodName = property.name;
          if (
            ['get', 'post', 'put', 'delete', 'patch', 'use', 'all'].includes(
              methodName
            )
          ) {
            hasRoutes = true;
            if (methodName === 'use') {
              hasMiddleware = true;
            }
          }
        }
      }

      // Check for clustering
      if (t.isIdentifier(node.callee) && node.callee.name === 'fork') {
        hasClustering = true;
      }

      // Check for connection pooling
      if (
        t.isMemberExpression(node.callee) &&
        t.isIdentifier(node.callee.property)
      ) {
        const methodName = node.callee.property.name;
        if (['createPool', 'createConnection'].includes(methodName)) {
          hasConnectionPooling = true;
        }
      }
    },

    TryStatement(_nodePath) {
      hasErrorHandling = true;
    },

    FunctionDeclaration(nodePath) {
      if (nodePath.node.async) {
        hasAsyncHandling = true;
      }
    },

    ArrowFunctionExpression(nodePath) {
      if (nodePath.node.async) {
        hasAsyncHandling = true;
      }
    },
  });

  return {
    hasRoutes,
    hasMiddleware,
    hasClustering,
    hasErrorHandling,
    hasAsyncHandling,
    hasConnectionPooling,
  };
}

function detectPerformanceIssues(
  _ast: t.File,
  code: string
): PerformanceIssue[] {
  const issues: PerformanceIssue[] = [];

  // Check for missing caching headers
  if (
    !code.includes('cache-control') &&
    !code.includes('etag') &&
    !code.includes('expires')
  ) {
    issues.push({
      type: 'caching',
      severity: 'medium',
      description: 'Missing HTTP caching headers for static resources',
      suggestion:
        'Add cache-control, etag, or expires headers to improve performance',
    });
  }

  // Check for missing clustering
  if (
    !code.includes('cluster') &&
    !code.includes('pm2') &&
    code.includes('listen(')
  ) {
    issues.push({
      type: 'clustering',
      severity: 'high',
      description:
        'Server not configured for clustering to utilize multiple CPU cores',
      suggestion:
        'Implement Node.js clustering or use PM2 for process management',
    });
  }

  // Check for synchronous file operations
  const syncOperations = [
    'readFileSync',
    'writeFileSync',
    'statSync',
    'readdirSync',
  ];
  syncOperations.forEach((op) => {
    if (code.includes(op)) {
      issues.push({
        type: 'blocking-operations',
        severity: 'high',
        description: `Synchronous operation ${op} detected - can block event loop`,
        suggestion: `Replace ${op} with asynchronous equivalent (${op.replace('Sync', '')})`,
      });
    }
  });

  // Check for missing connection pooling in database connections
  if (
    (code.includes('mysql') ||
      code.includes('postgres') ||
      code.includes('mongodb')) &&
    !code.includes('pool') &&
    !code.includes('Pool')
  ) {
    issues.push({
      type: 'pooling',
      severity: 'high',
      description: 'Database connections without connection pooling detected',
      suggestion:
        'Implement connection pooling for database connections to improve performance',
    });
  }

  return issues;
}

function detectSecurityIssues(_ast: t.File, code: string): SecurityIssue[] {
  const issues: SecurityIssue[] = [];

  // Check for missing helmet
  if (code.includes('express()') && !code.includes('helmet')) {
    issues.push({
      type: 'helmet',
      severity: 'high',
      description: 'Missing helmet middleware for security headers',
      suggestion: 'Add helmet middleware to set security headers automatically',
    });
  }

  // Check for missing CORS configuration
  if (
    code.includes('express()') &&
    !code.includes('cors') &&
    !code.includes('Access-Control')
  ) {
    issues.push({
      type: 'cors',
      severity: 'medium',
      description: 'Missing CORS configuration',
      suggestion: 'Configure CORS properly to control cross-origin requests',
    });
  }

  // Check for missing rate limiting
  if (
    code.includes('express()') &&
    !code.includes('rate-limit') &&
    !code.includes('rateLimit')
  ) {
    issues.push({
      type: 'rate-limiting',
      severity: 'medium',
      description: 'Missing rate limiting protection',
      suggestion: 'Add rate limiting middleware to prevent abuse',
    });
  }

  // Check for direct JSON parsing without size limits
  if (code.includes('express.json()') && !code.includes('limit:')) {
    issues.push({
      type: 'input-validation',
      severity: 'medium',
      description: 'JSON body parsing without size limits',
      suggestion: 'Add size limits to JSON body parser to prevent DoS attacks',
    });
  }

  return issues;
}

function detectLoggingIssues(ast: t.File, code: string): LoggingIssue[] {
  const issues: LoggingIssue[] = [];
  let consoleLogCount = 0;

  traverse(ast, {
    CallExpression(nodePath) {
      const { node } = nodePath;

      // Count console.log usage
      if (
        t.isMemberExpression(node.callee) &&
        t.isIdentifier(node.callee.object, { name: 'console' }) &&
        t.isIdentifier(node.callee.property, { name: 'log' })
      ) {
        consoleLogCount++;
      }
    },
  });

  // Check for excessive console.log usage
  if (consoleLogCount > 3) {
    issues.push({
      type: 'console-log',
      severity: 'medium',
      description: `Found ${consoleLogCount} console.log statements`,
      suggestion:
        'Replace console.log with a proper logging library like pino or winston',
    });
  }

  // Check for missing structured logging
  if (
    !code.includes('pino') &&
    !code.includes('winston') &&
    !code.includes('bunyan')
  ) {
    issues.push({
      type: 'missing-logger',
      severity: 'medium',
      description: 'No structured logging library detected',
      suggestion:
        'Implement structured logging with pino or winston for better observability',
    });
  }

  // Check for missing error monitoring
  if (
    !code.includes('sentry') &&
    !code.includes('bugsnag') &&
    !code.includes('airbrake')
  ) {
    issues.push({
      type: 'no-monitoring',
      severity: 'medium',
      description: 'No error monitoring service detected',
      suggestion:
        'Add error monitoring service like Sentry for production error tracking',
    });
  }

  return issues;
}

async function analyzePackageDependencies(filePath: string): Promise<{
  performance: PerformanceIssue[];
  security: SecurityIssue[];
}> {
  const issues = {
    performance: [] as PerformanceIssue[],
    security: [] as SecurityIssue[],
  };

  try {
    const packageJsonPath = findPackageJson(filePath);
    if (!packageJsonPath) {
      return issues;
    }

    const packageContent = fs.readFileSync(packageJsonPath, 'utf-8');
    const packageJson = JSON.parse(packageContent);

    // Check for outdated Node.js version in engines
    if (packageJson.engines?.node) {
      const nodeVersion = packageJson.engines.node;
      if (
        nodeVersion.includes('10') ||
        nodeVersion.includes('12') ||
        nodeVersion.includes('14')
      ) {
        issues.performance.push({
          type: 'outdated-dependencies',
          severity: 'high',
          description: `Outdated Node.js version specified: ${nodeVersion}`,
          suggestion:
            'Update to Node.js 18+ for better performance and security',
        });
      }
    }

    // Check for missing performance-related dependencies
    const deps = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    };

    if (deps.express && !deps.compression) {
      issues.performance.push({
        type: 'caching',
        severity: 'medium',
        description: 'Missing compression middleware for Express',
        suggestion: 'Add compression middleware to reduce response sizes',
      });
    }

    if ((deps.mysql || deps.mysql2 || deps.pg) && !deps['connection-pool']) {
      issues.performance.push({
        type: 'pooling',
        severity: 'medium',
        description: 'Database driver without explicit connection pooling',
        suggestion:
          'Ensure connection pooling is configured for database connections',
      });
    }
  } catch (error) {
    // Ignore errors in package.json analysis
  }

  return issues;
}

function findPackageJson(filePath: string): string | null {
  let currentDir = path.dirname(filePath);

  while (currentDir !== path.dirname(currentDir)) {
    const packageJsonPath = path.join(currentDir, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      return packageJsonPath;
    }
    currentDir = path.dirname(currentDir);
  }

  return null;
}

function generateUnifiedSuggestions(
  framework: NodeFramework,
  serverType: ServerType,
  performanceIssues: PerformanceIssue[],
  securityIssues: SecurityIssue[],
  loggingIssues: LoggingIssue[],
  packageIssues: { performance: PerformanceIssue[]; security: SecurityIssue[] }
): Suggestion[] {
  const suggestions: Suggestion[] = [];

  // Convert performance issues
  [...performanceIssues, ...packageIssues.performance].forEach((issue) => {
    const priorityMap: Record<string, 'critical' | 'high' | 'medium' | 'low'> =
      {
        critical: 'critical',
        high: 'high',
        medium: 'medium',
        low: 'low',
      };

    suggestions.push(
      createSuggestion(
        `performance-${issue.type}`,
        priorityMap[issue.severity] || 'medium',
        `Fix ${issue.type} issue`,
        issue.description,
        issue.suggestion,
        issue.severity === 'critical'
          ? 'high'
          : issue.severity === 'high'
            ? 'medium'
            : 'low',
        {
          ...(issue.line ? { line: issue.line } : {}),
          tags: ['performance', issue.type, framework.type],
        }
      )
    );
  });

  // Convert security issues
  [...securityIssues, ...packageIssues.security].forEach((issue) => {
    const priorityMap: Record<string, 'critical' | 'high' | 'medium' | 'low'> =
      {
        critical: 'critical',
        high: 'high',
        medium: 'medium',
        low: 'low',
      };

    suggestions.push(
      createSuggestion(
        `security-${issue.type}`,
        priorityMap[issue.severity] || 'high',
        `Fix ${issue.type} vulnerability`,
        issue.description,
        issue.suggestion,
        issue.severity === 'critical' ? 'high' : 'medium',
        {
          ...(issue.line ? { line: issue.line } : {}),
          tags: ['security', issue.type, framework.type],
        }
      )
    );
  });

  // Convert logging issues
  loggingIssues.forEach((issue) => {
    const priorityMap: Record<string, 'medium' | 'low'> = {
      high: 'medium',
      medium: 'medium',
      low: 'low',
    };

    suggestions.push(
      createSuggestion(
        `logging-${issue.type}`,
        priorityMap[issue.severity] || 'medium',
        `Improve ${issue.type}`,
        issue.description,
        issue.suggestion,
        'low',
        {
          ...(issue.line ? { line: issue.line } : {}),
          tags: ['logging', issue.type, framework.type],
        }
      )
    );
  });

  // Add framework-specific suggestions
  if (!serverType.hasClustering && framework.type === 'express') {
    suggestions.push(
      createSuggestion(
        'performance-clustering',
        'high',
        'Implement Clustering',
        'Add Node.js clustering to utilize all CPU cores',
        'Can improve throughput by 2-4x on multi-core systems',
        'medium',
        {
          benefits: [
            'Better CPU utilization',
            'Improved throughput',
            'Better fault tolerance',
          ],
          tags: ['performance', 'clustering', framework.type],
        }
      )
    );
  }

  return suggestions;
}

function generateNodeArtifacts(
  code: string,
  suggestions: Suggestion[],
  filePath: string
): DocArtifact[] {
  const artifacts: DocArtifact[] = [];

  // Generate clustering implementation artifact
  const clusteringSuggestion = suggestions.find(
    (s) => s.type === 'performance-clustering'
  );
  if (clusteringSuggestion) {
    const clusteringCode = generateClusteringImplementation(code);
    const diff = createTwoFilesPatch(
      filePath,
      filePath,
      code,
      clusteringCode,
      'Original',
      'With Clustering'
    );

    artifacts.push(
      createArtifact(
        'diff',
        'Node.js Clustering Implementation',
        'Add clustering support to utilize multiple CPU cores',
        diff,
        {
          filePath,
          language: 'javascript',
          metadata: {
            suggestionId: clusteringSuggestion.id,
            transformationType: 'clustering',
          },
        }
      )
    );
  }

  // Generate security improvements artifact
  const securitySuggestions = suggestions.filter((s) =>
    s.type.startsWith('security-')
  );
  if (securitySuggestions.length > 0) {
    const secureCode = addSecurityMiddleware(code);
    const diff = createTwoFilesPatch(
      filePath,
      filePath,
      code,
      secureCode,
      'Original',
      'With Security Improvements'
    );

    artifacts.push(
      createArtifact(
        'diff',
        'Security Middleware Implementation',
        'Add essential security middleware for Express applications',
        diff,
        {
          filePath,
          language: 'javascript',
          metadata: {
            suggestionIds: securitySuggestions.map((s) => s.id),
            transformationType: 'security',
          },
        }
      )
    );
  }

  // Generate package.json improvements
  const packageSuggestions = suggestions.filter((s) =>
    s.tags?.includes('dependency')
  );
  if (packageSuggestions.length > 0) {
    const packageImprovements =
      generatePackageJsonImprovements(packageSuggestions);

    artifacts.push(
      createArtifact(
        'config',
        'Package.json Improvements',
        'Recommended dependencies and configuration updates',
        packageImprovements,
        {
          filePath: path.join(path.dirname(filePath), 'package.json'),
          language: 'json',
          metadata: {
            suggestionIds: packageSuggestions.map((s) => s.id),
            transformationType: 'dependencies',
          },
        }
      )
    );
  }

  return artifacts;
}

function generateClusteringImplementation(code: string): string {
  // Reuse the existing clustering generation logic
  return generateClusteringCode(code);
}

function addSecurityMiddleware(code: string): string {
  // Reuse the existing helmet middleware logic
  return addHelmetMiddleware(code);
}

function generateClusteringCode(code: string): string {
  // If already has clustering, return as-is
  if (code.includes('cluster') || code.includes('fork()')) {
    return code;
  }

  // Add clustering wrapper
  const clusterImport =
    "const cluster = require('cluster');\nconst numCPUs = require('os').cpus().length;\n\n";
  const clusterLogic = `
if (cluster.isMaster) {
  console.log(\`Master \${process.pid} is running\`);
  
  // Fork workers
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }
  
  cluster.on('exit', (worker, code, signal) => {
    console.log(\`Worker \${worker.process.pid} died\`);
    cluster.fork();
  });
} else {
  // Worker process
`;

  const clusterEnd = `
  console.log(\`Worker \${process.pid} started\`);
}
`;

  // Find the main server code and wrap it
  const lines = code.split('\n');
  let hasImports = false;
  let importEndIndex = 0;

  // Find where imports end
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line && (line.includes('require(') || line.includes('import '))) {
      hasImports = true;
      importEndIndex = i;
    } else if (hasImports && line && line.trim() === '') {
      continue;
    } else if (hasImports) {
      break;
    }
  }

  const beforeImports = lines.slice(0, importEndIndex + 1).join('\n');
  const afterImports = lines.slice(importEndIndex + 1).join('\n');

  return (
    clusterImport +
    beforeImports +
    '\n' +
    clusterLogic +
    afterImports +
    clusterEnd
  );
}

function addHelmetMiddleware(code: string): string {
  // If already has helmet, return as-is
  if (code.includes('helmet')) {
    return code;
  }

  // Add helmet import
  let modifiedCode = code;
  if (code.includes("require('express')")) {
    modifiedCode = modifiedCode.replace(
      "const express = require('express');",
      "const express = require('express');\nconst helmet = require('helmet');"
    );
  } else if (code.includes("from 'express'")) {
    modifiedCode = modifiedCode.replace(
      "import express from 'express';",
      "import express from 'express';\nimport helmet from 'helmet';"
    );
  }

  // Add helmet middleware
  if (code.includes('const app = express()')) {
    modifiedCode = modifiedCode.replace(
      'const app = express();',
      'const app = express();\n\n// Security middleware\napp.use(helmet());'
    );
  }

  return modifiedCode;
}

function generatePackageJsonImprovements(_suggestions: Suggestion[]): string {
  const improvements = {
    scripts: {
      'start:cluster': 'node cluster.js',
      'start:dev': 'nodemon server.js',
      test: 'jest',
      'security:audit': 'npm audit',
    },
    dependencies: {
      helmet: '^7.0.0',
      'express-rate-limit': '^6.7.0',
      cors: '^2.8.5',
      compression: '^1.7.4',
      pino: '^8.14.1',
    },
    devDependencies: {
      nodemon: '^3.0.1',
      jest: '^29.5.0',
    },
    engines: {
      node: '>=18.0.0',
    },
  };

  return JSON.stringify(improvements, null, 2);
}
