import { Job } from 'bullmq';
import { prisma } from '../../database';
import { Repository, Analysis } from '@prisma/client';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as fsPromises from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import { createPatch } from 'diff';
import {
  LLMService,
  CodeFile,
  RefactorAnalysisInput,
} from '../../services/llm';

// Job payload interface
export interface AnalyzeJobPayload {
  repositoryId: string;
  commitSha: string;
  branch?: string;
  analysisType?: 'full' | 'incremental';
  triggeredBy?: string;
}

// Analysis result interface
export interface AnalysisResult {
  analysisId: string;
  status: 'completed' | 'failed';
  suggestionsCount: number;
  docsGeneratedCount: number;
  processingTimeMs: number;
  error?: string;
}

// Tech stack detection interface
export interface TechStack {
  primary: string[]; // Main languages: 'javascript', 'typescript', 'python', etc.
  frameworks: string[]; // Frameworks: 'vue', 'react', 'express', 'nestjs', etc.
  runtime: string[]; // Runtime: 'node', 'deno', 'browser', etc.
  buildTools: string[]; // Build tools: 'vite', 'webpack', 'rollup', 'esbuild', etc.
  testing: string[]; // Testing: 'jest', 'vitest', 'cypress', 'playwright', etc.
  linting: string[]; // Linting: 'eslint', 'prettier', 'tslint', etc.
  packageManager: string; // Package manager: 'npm', 'yarn', 'pnpm', etc.
  confidence: {
    // Confidence scores (0-1)
    [technology: string]: number;
  };
}

// Candidate file interface
export interface CandidateFile {
  filePath: string; // Relative path from repository root
  fullPath: string; // Absolute path on filesystem
  extension: string; // File extension (.ts, .vue, .js, etc.)
  size: number; // File size in bytes
  category:
    | 'component'
    | 'page'
    | 'utility'
    | 'config'
    | 'test'
    | 'api'
    | 'style'
    | 'other';
  priority: 'high' | 'medium' | 'low';
  reasons: string[]; // Why this file was selected
  language: string; // Detected primary language
  framework?: string; // Associated framework (vue, react, etc.)
}

/**
 * Main analysis worker that orchestrates the entire analysis pipeline
 */
export async function analyzeRepository(
  job: Job<AnalyzeJobPayload>
): Promise<AnalysisResult> {
  const startTime = Date.now();
  const {
    repositoryId,
    commitSha,
    branch = 'main',
    analysisType = 'full',
    triggeredBy,
  } = job.data;

  console.log(
    `🔍 Starting ${analysisType} analysis for repository ${repositoryId}, commit ${commitSha}`
  );

  let analysis: Analysis | null = null;

  try {
    // Step 1: Initialize analysis record
    await job.updateProgress(5);
    analysis = await initializeAnalysis(repositoryId, commitSha, triggeredBy);
    console.log(`📝 Created analysis record: ${analysis.id}`);

    // Step 2: Fetch repository data
    await job.updateProgress(10);
    await updateAnalysisStep(analysis.id, 'checkout');
    const repository = await fetchRepositoryData(repositoryId);
    console.log(`📥 Fetched repository: ${repository.name}`);

    // Step 3: Checkout repository code
    await job.updateProgress(20);
    const checkoutResult = await checkoutRepository(
      repository,
      commitSha,
      branch
    );
    console.log(`📂 Checked out code to: ${checkoutResult.workingDir}`);

    // Step 4: Detect tech stack
    await job.updateProgress(30);
    await updateAnalysisStep(analysis.id, 'tech-stack');
    const techStack = await detectTechStack(
      checkoutResult.workingDir,
      checkoutResult.files
    );
    console.log(
      `🔍 Detected tech stack: ${techStack.primary.join(', ')} (${techStack.frameworks.join(', ')})`
    );

    // Step 5: Collect candidate files for analysis
    await job.updateProgress(35);
    await updateAnalysisStep(analysis.id, 'candidates');
    const candidateFiles = await collectCandidateFiles(
      checkoutResult.workingDir,
      checkoutResult.files,
      techStack
    );
    console.log(
      `📁 Collected ${candidateFiles.length} candidate files for analysis`
    );

    // Step 6: Perform static code analysis
    await job.updateProgress(40);
    await updateAnalysisStep(analysis.id, 'static');
    const scanResults = await performStaticScan(
      checkoutResult.workingDir,
      analysisType,
      techStack,
      candidateFiles
    );
    console.log(
      `🔍 Static analysis completed: ${scanResults.filesScanned} files scanned`
    );

    // Step 7: Generate LLM-based suggestions
    await job.updateProgress(60);
    await updateAnalysisStep(analysis.id, 'llm');
    const llmSuggestions = await generateLLMSuggestions(
      analysis.id,
      scanResults,
      techStack,
      candidateFiles
    );
    console.log(`🤖 Generated ${llmSuggestions.length} LLM suggestions`);

    // Step 8: Aggregate LLM suggestions with framework-specific suggestors
    await job.updateProgress(70);
    await updateAnalysisStep(analysis.id, 'aggregate');
    const aggregationResult = await aggregateSuggestions(
      candidateFiles,
      llmSuggestions,
      techStack,
      checkoutResult.workingDir
    );
    const suggestions = aggregationResult.suggestions;
    const frameworkArtifacts = aggregationResult.artifacts;
    console.log(
      `🔀 Aggregated ${suggestions.length} total suggestions from LLM and framework suggestors`
    );

    // Step 9: Generate documentation
    await job.updateProgress(80);
    await updateAnalysisStep(analysis.id, 'docs');
    const docArtifacts = await generateDocumentation(
      analysis.id,
      scanResults,
      techStack,
      candidateFiles
    );
    const allArtifacts = [...docArtifacts, ...frameworkArtifacts];
    console.log(
      `📚 Generated ${allArtifacts.length} total documentation artifacts`
    );

    // Step 10: Persist results and cleanup
    await job.updateProgress(95);
    await updateAnalysisStep(analysis.id, 'persist');
    await persistResults(analysis.id, suggestions, allArtifacts);
    await updateAnalysisStep(analysis.id, 'cleanup');
    await cleanupWorkspace(checkoutResult.workingDir);

    // Step 11: Mark analysis as completed with comprehensive summary
    await job.updateProgress(100);
    const processingTime = Date.now() - startTime;

    // Calculate source breakdown for summary
    const llmCount = llmSuggestions.length;
    const frameworkCount = suggestions.length - llmCount;

    await updateAnalysisStatus(
      analysis.id,
      'completed',
      suggestions.length,
      allArtifacts.length,
      undefined,
      {
        techStack,
        filesScanned: scanResults.filesScanned,
        candidateFiles: candidateFiles.length,
        llmSuggestionsCount: llmCount,
        frameworkSuggestionsCount: frameworkCount,
        processingTimeMs: processingTime,
      }
    );

    console.log(`✅ Analysis completed in ${processingTime}ms`);

    return {
      analysisId: analysis.id,
      status: 'completed',
      suggestionsCount: suggestions.length,
      docsGeneratedCount: allArtifacts.length,
      processingTimeMs: processingTime,
    };
  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error(`❌ Analysis failed after ${processingTime}ms:`, error);

    // Update analysis status to failed with detailed information
    if (analysis) {
      await updateAnalysisStatus(
        analysis.id,
        'failed',
        0,
        0,
        error instanceof Error ? error.message : 'Unknown error',
        {
          processingTimeMs: processingTime,
        }
      );
    }

    // Clean up any workspace if it was created
    try {
      // Attempt to determine if checkout was started by checking for temp directories
      const repository = await fetchRepositoryData(repositoryId);
      const repoName = repository.name.split('/').pop() || repository.name;

      // Check if any temp directories exist that might need cleanup
      const tempDirs = fs
        .readdirSync(os.tmpdir())
        .filter((dir) => dir.startsWith('analysis-'))
        .map((dir) => path.join(os.tmpdir(), dir));

      for (const tempDir of tempDirs) {
        if (fs.existsSync(tempDir)) {
          const stat = fs.statSync(tempDir);
          // Clean up temp directories created in the last hour (analysis should never take that long)
          if (Date.now() - stat.birthtimeMs < 3600000) {
            await cleanupWorkspace(path.join(tempDir, repoName));
          }
        }
      }
    } catch (cleanupError) {
      console.error('Failed to cleanup workspace:', cleanupError);
    }

    return {
      analysisId: analysis?.id || 'unknown',
      status: 'failed',
      suggestionsCount: 0,
      docsGeneratedCount: 0,
      processingTimeMs: processingTime,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Initialize analysis record in database with proper status tracking
 */
async function initializeAnalysis(
  repositoryId: string,
  commitSha: string,
  _triggeredBy?: string
): Promise<Analysis> {
  const analysis = await prisma.analysis.create({
    data: {
      repositoryId,
      commitSha,
      status: 'running',
      summary: buildRunningSummary('initialize'),
    },
  });

  console.log(`📊 Analysis ${analysis.id} initialized: ${analysis.summary}`);
  return analysis;
}

/**
 * Fetch repository data from database
 */
async function fetchRepositoryData(repositoryId: string): Promise<Repository> {
  const repository = await prisma.repository.findUnique({
    where: { id: repositoryId },
  });

  if (!repository) {
    throw new Error(`Repository not found: ${repositoryId}`);
  }

  return repository;
}

/**
 * Checkout repository code to temporary workspace using shallow clone
 */
async function checkoutRepository(
  repository: Repository,
  commitSha: string,
  branch: string
): Promise<{ workingDir: string; files: string[] }> {
  console.log(
    `🔄 Checking out ${repository.provider}:${repository.name}@${commitSha}`
  );

  // Create unique temporary directory
  const tempDir = path.join(
    os.tmpdir(),
    `analysis-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  );

  // Extract just the repo name from "owner/repo" format for directory name
  const repoName = repository.name.split('/').pop() || repository.name;
  const workingDir = path.join(tempDir, repoName);

  try {
    // Ensure temp directory exists
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Build clone URL with authentication
    const cloneUrl = buildAuthenticatedCloneUrl(repository);

    console.log(`📥 Cloning repository to ${workingDir}...`);

    // Perform shallow clone for the specific commit/branch
    await cloneRepository(cloneUrl, workingDir, commitSha, branch);

    // Get list of files in the repository
    const files = await getRepositoryFiles(workingDir);

    console.log(`✅ Successfully cloned repository with ${files.length} files`);

    return { workingDir, files };
  } catch (error) {
    // Clean up on failure
    if (fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch (cleanupError) {
        console.error('Failed to cleanup temp directory:', cleanupError);
      }
    }

    throw new Error(
      `Failed to checkout repository: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Build authenticated clone URL based on provider and access token
 */
function buildAuthenticatedCloneUrl(repository: Repository): string {
  const token = getAccessToken(repository.provider);

  if (!token) {
    throw new Error(
      `No access token configured for provider: ${repository.provider}`
    );
  }

  // Repository name should be in format "owner/repo"
  const repoPath = repository.name;

  switch (repository.provider) {
    case 'github':
      // For GitHub: https://token@github.com/owner/repo.git
      return `https://${token}@github.com/${repoPath}.git`;

    case 'gitlab':
      // For GitLab: https://oauth2:token@gitlab.com/owner/repo.git
      return `https://oauth2:${token}@gitlab.com/${repoPath}.git`;

    case 'bitbucket':
      // For Bitbucket: https://x-token-auth:token@bitbucket.org/owner/repo.git
      return `https://x-token-auth:${token}@bitbucket.org/${repoPath}.git`;

    default:
      throw new Error(
        `Unsupported repository provider: ${repository.provider}`
      );
  }
}

/**
 * Get access token for the specified provider from environment variables
 */
function getAccessToken(provider: string): string | null {
  switch (provider) {
    case 'github':
      return process.env['GITHUB_ACCESS_TOKEN'] || null;
    case 'gitlab':
      return process.env['GITLAB_ACCESS_TOKEN'] || null;
    case 'bitbucket':
      return process.env['BITBUCKET_ACCESS_TOKEN'] || null;
    default:
      return null;
  }
}

/**
 * Clone repository with shallow clone for performance
 */
async function cloneRepository(
  cloneUrl: string,
  targetDir: string,
  commitSha: string,
  branch: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      // First, try to clone the specific branch with depth 1 (shallow clone)
      let gitCommand: string;

      if (commitSha && commitSha !== 'HEAD') {
        // For specific commit, we need to clone and then checkout
        gitCommand = `git clone --depth=50 --branch=${branch} "${cloneUrl}" "${targetDir}"`;
      } else {
        // For latest commit on branch, shallow clone is sufficient
        gitCommand = `git clone --depth=1 --branch=${branch} "${cloneUrl}" "${targetDir}"`;
      }

      console.log(
        `🔧 Executing: git clone --depth=1 --branch=${branch} [REPO] ${targetDir}`
      );

      // Execute git clone
      execSync(gitCommand, {
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 60000, // 60 second timeout
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0', // Disable interactive prompts
        },
      });

      // If we need a specific commit (not HEAD), checkout that commit
      if (commitSha && commitSha !== 'HEAD') {
        console.log(`🔧 Checking out specific commit: ${commitSha}`);

        try {
          // Try to checkout the specific commit
          execSync(`git checkout ${commitSha}`, {
            cwd: targetDir,
            stdio: ['pipe', 'pipe', 'pipe'],
            timeout: 30000,
          });
        } catch (checkoutError) {
          // If shallow clone doesn't have the commit, fetch more history
          console.log(
            `⚠️  Commit not found in shallow clone, fetching more history...`
          );

          execSync(`git fetch --depth=200`, {
            cwd: targetDir,
            stdio: ['pipe', 'pipe', 'pipe'],
            timeout: 60000,
          });

          execSync(`git checkout ${commitSha}`, {
            cwd: targetDir,
            stdio: ['pipe', 'pipe', 'pipe'],
            timeout: 30000,
          });
        }
      }

      resolve();
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown git error';
      console.error(`❌ Git clone failed: ${errorMessage}`);
      reject(new Error(`Git clone failed: ${errorMessage}`));
    }
  });
}

/**
 * Get list of files in the cloned repository
 */
async function getRepositoryFiles(workingDir: string): Promise<string[]> {
  const files: string[] = [];

  function scanDirectory(dir: string, relativePath: string = ''): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      // Skip .git directory and other hidden/ignored files
      if (entry.name.startsWith('.git') || entry.name === 'node_modules') {
        continue;
      }

      const fullPath = path.join(dir, entry.name);
      const relativeFilePath = path
        .join(relativePath, entry.name)
        .replace(/\\/g, '/');

      if (entry.isDirectory()) {
        scanDirectory(fullPath, relativeFilePath);
      } else if (entry.isFile()) {
        files.push(relativeFilePath);
      }
    }
  }

  scanDirectory(workingDir);

  // Sort files for consistent ordering
  return files.sort();
}

/**
 * Detect technology stack based on package.json and file patterns
 */
async function detectTechStack(
  workingDir: string,
  files: string[]
): Promise<TechStack> {
  console.log(`🔍 Detecting tech stack in ${workingDir}...`);

  const techStack: TechStack = {
    primary: [],
    frameworks: [],
    runtime: [],
    buildTools: [],
    testing: [],
    linting: [],
    packageManager: 'npm',
    confidence: {},
  };

  // 1. Analyze package.json for Node.js projects
  const packageJsonPath = path.join(workingDir, 'package.json');
  let packageJson: any = null;

  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageContent = fs.readFileSync(packageJsonPath, 'utf-8');
      packageJson = JSON.parse(packageContent);

      // Detect package manager
      if (fs.existsSync(path.join(workingDir, 'pnpm-lock.yaml'))) {
        techStack.packageManager = 'pnpm';
      } else if (fs.existsSync(path.join(workingDir, 'yarn.lock'))) {
        techStack.packageManager = 'yarn';
      } else if (fs.existsSync(path.join(workingDir, 'package-lock.json'))) {
        techStack.packageManager = 'npm';
      }

      // Analyze dependencies
      const allDeps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies,
        ...packageJson.peerDependencies,
      };

      analyzeDependencies(allDeps, techStack);
    } catch (error) {
      console.warn('Failed to parse package.json:', error);
    }
  }

  // 2. Analyze file extensions and patterns
  analyzeFilePatterns(files, techStack);

  // 3. Analyze configuration files
  analyzeConfigurationFiles(workingDir, files, techStack);

  // 4. Calculate confidence scores
  calculateConfidenceScores(techStack);

  // 5. Ensure runtime is detected for Node.js projects
  if (packageJson && !techStack.runtime.length) {
    techStack.runtime.push('node');
    techStack.confidence['node'] = 0.9;
  }

  console.log(
    `✅ Tech stack detection completed: ${JSON.stringify(techStack, null, 2)}`
  );
  return techStack;
}

/**
 * Analyze package.json dependencies to detect frameworks and tools
 */
function analyzeDependencies(
  dependencies: Record<string, string>,
  techStack: TechStack
): void {
  const depNames = Object.keys(dependencies);

  // Framework detection
  const frameworkMap: Record<
    string,
    { category: keyof TechStack; confidence: number }
  > = {
    vue: { category: 'frameworks', confidence: 0.95 },
    '@vue/cli': { category: 'frameworks', confidence: 0.9 },
    nuxt: { category: 'frameworks', confidence: 0.95 },
    react: { category: 'frameworks', confidence: 0.95 },
    next: { category: 'frameworks', confidence: 0.9 },
    angular: { category: 'frameworks', confidence: 0.95 },
    '@angular/core': { category: 'frameworks', confidence: 0.95 },
    express: { category: 'frameworks', confidence: 0.9 },
    fastify: { category: 'frameworks', confidence: 0.9 },
    koa: { category: 'frameworks', confidence: 0.9 },
    nestjs: { category: 'frameworks', confidence: 0.9 },
    '@nestjs/core': { category: 'frameworks', confidence: 0.9 },
    svelte: { category: 'frameworks', confidence: 0.95 },
    sveltekit: { category: 'frameworks', confidence: 0.95 },
  };

  // Build tools detection
  const buildToolMap: Record<
    string,
    { category: keyof TechStack; confidence: number }
  > = {
    vite: { category: 'buildTools', confidence: 0.9 },
    webpack: { category: 'buildTools', confidence: 0.9 },
    rollup: { category: 'buildTools', confidence: 0.9 },
    esbuild: { category: 'buildTools', confidence: 0.9 },
    parcel: { category: 'buildTools', confidence: 0.9 },
    snowpack: { category: 'buildTools', confidence: 0.9 },
  };

  // Testing tools detection
  const testingMap: Record<
    string,
    { category: keyof TechStack; confidence: number }
  > = {
    jest: { category: 'testing', confidence: 0.9 },
    vitest: { category: 'testing', confidence: 0.9 },
    mocha: { category: 'testing', confidence: 0.9 },
    jasmine: { category: 'testing', confidence: 0.9 },
    cypress: { category: 'testing', confidence: 0.9 },
    playwright: { category: 'testing', confidence: 0.9 },
    '@testing-library/vue': { category: 'testing', confidence: 0.8 },
    '@testing-library/react': { category: 'testing', confidence: 0.8 },
  };

  // Linting tools detection
  const lintingMap: Record<
    string,
    { category: keyof TechStack; confidence: number }
  > = {
    eslint: { category: 'linting', confidence: 0.9 },
    prettier: { category: 'linting', confidence: 0.9 },
    tslint: { category: 'linting', confidence: 0.8 },
    '@typescript-eslint/parser': { category: 'linting', confidence: 0.8 },
  };

  // Combine all detection maps
  const allMaps = [frameworkMap, buildToolMap, testingMap, lintingMap];

  for (const depName of depNames) {
    // Check each detection map
    for (const detectionMap of allMaps) {
      for (const [pattern, config] of Object.entries(detectionMap)) {
        if (depName.includes(pattern)) {
          const category = config.category as keyof TechStack;
          const value = pattern;

          if (
            Array.isArray(techStack[category]) &&
            !techStack[category].includes(value)
          ) {
            (techStack[category] as string[]).push(value);
            techStack.confidence[value] = config.confidence;
          }
        }
      }
    }

    // TypeScript detection
    if (depName === 'typescript' || depName === '@types/node') {
      if (!techStack.primary.includes('typescript')) {
        techStack.primary.push('typescript');
        techStack.confidence['typescript'] = 0.95;
      }
    }
  }
}

/**
 * Analyze file patterns to detect languages and technologies
 */
function analyzeFilePatterns(files: string[], techStack: TechStack): void {
  const fileStats = {
    '.ts': 0,
    '.tsx': 0,
    '.js': 0,
    '.jsx': 0,
    '.vue': 0,
    '.py': 0,
    '.go': 0,
    '.rs': 0,
    '.java': 0,
    '.cs': 0,
    '.html': 0,
    '.css': 0,
    '.scss': 0,
    '.sass': 0,
    '.less': 0,
  };

  // Count file extensions
  for (const file of files) {
    const ext = path.extname(file);
    if (ext in fileStats) {
      fileStats[ext as keyof typeof fileStats]++;
    }
  }

  const totalFiles = Object.values(fileStats).reduce(
    (sum, count) => sum + count,
    0
  );

  // Detect primary languages based on file counts
  if (fileStats['.ts'] > 0 || fileStats['.tsx'] > 0) {
    techStack.primary.push('typescript');
    techStack.confidence['typescript'] = Math.min(
      0.9,
      (fileStats['.ts'] + fileStats['.tsx']) / totalFiles
    );
  }

  if (fileStats['.js'] > 0 || fileStats['.jsx'] > 0) {
    if (!techStack.primary.includes('typescript')) {
      techStack.primary.push('javascript');
      techStack.confidence['javascript'] = Math.min(
        0.9,
        (fileStats['.js'] + fileStats['.jsx']) / totalFiles
      );
    }
  }

  if (fileStats['.vue'] > 0) {
    if (!techStack.frameworks.includes('vue')) {
      techStack.frameworks.push('vue');
      techStack.confidence['vue'] = Math.min(
        0.95,
        (fileStats['.vue'] / totalFiles) * 2
      );
    }
  }

  if (fileStats['.py'] > 0) {
    techStack.primary.push('python');
    techStack.confidence['python'] = Math.min(
      0.9,
      fileStats['.py'] / totalFiles
    );
  }

  // Detect React based on JSX files
  if (fileStats['.jsx'] > 0 || fileStats['.tsx'] > 0) {
    if (!techStack.frameworks.includes('react')) {
      techStack.frameworks.push('react');
      techStack.confidence['react'] = Math.min(
        0.8,
        ((fileStats['.jsx'] + fileStats['.tsx']) / totalFiles) * 2
      );
    }
  }
}

/**
 * Analyze configuration files for additional tech stack clues
 */
function analyzeConfigurationFiles(
  _workingDir: string,
  files: string[],
  techStack: TechStack
): void {
  const configFiles = files.filter((file) => {
    const basename = path.basename(file);
    return (
      basename.startsWith('.') ||
      basename.includes('config') ||
      basename.includes('.config.')
    );
  });

  for (const configFile of configFiles) {
    const basename = path.basename(configFile);

    // Vue specific configs
    if (
      basename === 'vue.config.js' ||
      basename === 'nuxt.config.js' ||
      basename === 'nuxt.config.ts'
    ) {
      if (!techStack.frameworks.includes('vue')) {
        techStack.frameworks.push('vue');
        techStack.confidence['vue'] = 0.9;
      }
    }

    // Vite config
    if (basename.includes('vite.config')) {
      if (!techStack.buildTools.includes('vite')) {
        techStack.buildTools.push('vite');
        techStack.confidence['vite'] = 0.9;
      }
    }

    // Webpack config
    if (basename.includes('webpack.config')) {
      if (!techStack.buildTools.includes('webpack')) {
        techStack.buildTools.push('webpack');
        techStack.confidence['webpack'] = 0.9;
      }
    }

    // TypeScript config
    if (basename === 'tsconfig.json') {
      if (!techStack.primary.includes('typescript')) {
        techStack.primary.push('typescript');
        techStack.confidence['typescript'] = 0.9;
      }
    }

    // ESLint config
    if (
      basename.includes('eslint') ||
      basename === '.eslintrc.js' ||
      basename === '.eslintrc.json'
    ) {
      if (!techStack.linting.includes('eslint')) {
        techStack.linting.push('eslint');
        techStack.confidence['eslint'] = 0.9;
      }
    }

    // Prettier config
    if (basename.includes('prettier') || basename === '.prettierrc') {
      if (!techStack.linting.includes('prettier')) {
        techStack.linting.push('prettier');
        techStack.confidence['prettier'] = 0.9;
      }
    }
  }
}

/**
 * Calculate and normalize confidence scores
 */
function calculateConfidenceScores(techStack: TechStack): void {
  // Normalize confidence scores to be between 0 and 1
  for (const [tech, score] of Object.entries(techStack.confidence)) {
    techStack.confidence[tech] = Math.max(0, Math.min(1, score));
  }

  // If no primary language detected, try to infer from runtime
  if (techStack.primary.length === 0) {
    if (techStack.runtime.includes('node')) {
      techStack.primary.push('javascript');
      techStack.confidence['javascript'] = 0.7;
    }
  }
}

/**
 * Collect candidate files for analysis based on heuristics and tech stack
 */
async function collectCandidateFiles(
  workingDir: string,
  allFiles: string[],
  techStack: TechStack
): Promise<CandidateFile[]> {
  console.log(
    `📁 Collecting candidate files from ${allFiles.length} total files...`
  );

  const candidateFiles: CandidateFile[] = [];

  // Define file extension patterns based on tech stack
  const patterns = generateFilePatterns(techStack);

  for (const file of allFiles) {
    // Skip certain directories and files
    if (shouldSkipFile(file)) {
      continue;
    }

    const fullPath = path.join(workingDir, file);
    const extension = path.extname(file);
    const dirname = path.dirname(file);

    // Check if file matches our patterns
    const matchedPattern = patterns.find((pattern) => pattern.test(file));
    if (!matchedPattern) {
      continue;
    }

    // Get file stats
    let fileSize = 0;
    try {
      const stats = fs.statSync(fullPath);
      fileSize = stats.size;

      // Skip very large files (>1MB) or very small files (<10 bytes)
      if (fileSize > 1024 * 1024 || fileSize < 10) {
        continue;
      }
    } catch (error) {
      console.warn(`Failed to get stats for file: ${file}`);
      continue;
    }

    // Analyze file characteristics
    const analysis = analyzeFileCharacteristics(
      file,
      extension,
      dirname,
      techStack
    );

    candidateFiles.push({
      filePath: file,
      fullPath,
      extension,
      size: fileSize,
      category: analysis.category,
      priority: analysis.priority,
      reasons: analysis.reasons,
      language: analysis.language,
      ...(analysis.framework && { framework: analysis.framework }),
    });
  }

  // Sort candidates by priority and size
  candidateFiles.sort((a, b) => {
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
    if (priorityDiff !== 0) return priorityDiff;

    // For same priority, prefer smaller files (easier to analyze)
    return a.size - b.size;
  });

  // Limit to reasonable number of files
  const maxFiles = 50;
  const limitedCandidates = candidateFiles.slice(0, maxFiles);

  console.log(`✅ Selected ${limitedCandidates.length} candidate files:`);
  limitedCandidates.forEach((file) => {
    console.log(
      `   ${file.priority}: ${file.filePath} (${file.category}, ${file.language})`
    );
  });

  return limitedCandidates;
}

/**
 * Generate file patterns based on detected tech stack
 */
function generateFilePatterns(techStack: TechStack): RegExp[] {
  const patterns: RegExp[] = [];

  // Base patterns for source directories
  const sourceDirs =
    '(src|lib|app|components|pages|views|routes|api|services|utils|hooks|composables)';

  // TypeScript patterns
  if (techStack.primary.includes('typescript')) {
    patterns.push(
      new RegExp(`^${sourceDirs}/.*\\.ts$`),
      new RegExp(`^${sourceDirs}/.*\\.tsx$`),
      new RegExp(`^.*\\.d\\.ts$`) // Type definitions
    );
  }

  // JavaScript patterns
  if (
    techStack.primary.includes('javascript') ||
    techStack.runtime.includes('node')
  ) {
    patterns.push(
      new RegExp(`^${sourceDirs}/.*\\.js$`),
      new RegExp(`^${sourceDirs}/.*\\.jsx$`),
      new RegExp(`^${sourceDirs}/.*\\.mjs$`),
      new RegExp(`^${sourceDirs}/.*\\.cjs$`)
    );
  }

  // Vue-specific patterns
  if (techStack.frameworks.includes('vue')) {
    patterns.push(
      new RegExp(`^${sourceDirs}/.*\\.vue$`),
      new RegExp(`^.*\\.vue$`) // Vue files anywhere
    );
  }

  // React-specific patterns (if no Vue)
  if (
    techStack.frameworks.includes('react') &&
    !techStack.frameworks.includes('vue')
  ) {
    patterns.push(new RegExp(`^${sourceDirs}/.*\\.(jsx|tsx)$`));
  }

  // Configuration files
  patterns.push(
    /^.*\.config\.(js|ts|mjs|cjs)$/,
    /^.*rc\.(js|ts|json)$/,
    /^vite\.config\.(js|ts)$/,
    /^webpack\.config\.(js|ts)$/,
    /^next\.config\.(js|ts)$/,
    /^nuxt\.config\.(js|ts)$/
  );

  // Python patterns
  if (techStack.primary.includes('python')) {
    patterns.push(
      /^.*\.py$/,
      /^.*\.pyi$/ // Python stub files
    );
  }

  // Always include package.json and tsconfig.json
  patterns.push(/^package\.json$/, /^tsconfig.*\.json$/);

  return patterns;
}

/**
 * Check if a file should be skipped
 */
function shouldSkipFile(filePath: string): boolean {
  const skipPatterns = [
    /^node_modules\//,
    /^\.git\//,
    /^dist\//,
    /^build\//,
    /^\.next\//,
    /^\.nuxt\//,
    /^coverage\//,
    /^\.nyc_output\//,
    /^\.vscode\//,
    /^\.idea\//,
    /\.(log|tmp|cache|lock)$/,
    /\.(png|jpg|jpeg|gif|svg|ico|webp)$/,
    /\.(pdf|doc|docx|xls|xlsx)$/,
    /^.*\.min\.(js|css)$/,
    /^.*\.map$/,
    /^LICENSE$/,
    /^README\.(md|txt)$/,
    /^CHANGELOG\.(md|txt)$/,
    /^\.env/,
    /^\.gitignore$/,
    /^\.npmignore$/,
  ];

  return skipPatterns.some((pattern) => pattern.test(filePath));
}

/**
 * Analyze file characteristics to determine category, priority, and other metadata
 */
function analyzeFileCharacteristics(
  filePath: string,
  extension: string,
  _dirname: string,
  techStack: TechStack
): {
  category: CandidateFile['category'];
  priority: CandidateFile['priority'];
  reasons: string[];
  language: string;
  framework?: string;
} {
  const reasons: string[] = [];
  let category: CandidateFile['category'] = 'other';
  let priority: CandidateFile['priority'] = 'low';
  let language = 'unknown';
  let framework: string | undefined;

  const basename = path.basename(filePath, extension);
  const normalizedPath = filePath.toLowerCase();

  // Determine language
  if (['.ts', '.tsx'].includes(extension)) {
    language = 'typescript';
    reasons.push('TypeScript file');
  } else if (['.js', '.jsx', '.mjs', '.cjs'].includes(extension)) {
    language = 'javascript';
    reasons.push('JavaScript file');
  } else if (extension === '.vue') {
    language = 'vue';
    framework = 'vue';
    reasons.push('Vue component');
  } else if (extension === '.py') {
    language = 'python';
    reasons.push('Python file');
  }

  // Determine category based on path and naming conventions
  if (
    normalizedPath.includes('/components/') ||
    normalizedPath.includes('\\components\\')
  ) {
    category = 'component';
    priority = 'high';
    reasons.push('Located in components directory');
  } else if (
    normalizedPath.includes('/pages/') ||
    normalizedPath.includes('/views/')
  ) {
    category = 'page';
    priority = 'high';
    reasons.push('Located in pages/views directory');
  } else if (
    normalizedPath.includes('/api/') ||
    normalizedPath.includes('/routes/')
  ) {
    category = 'api';
    priority = 'high';
    reasons.push('Located in API/routes directory');
  } else if (
    normalizedPath.includes('/utils/') ||
    normalizedPath.includes('/helpers/') ||
    normalizedPath.includes('/lib/') ||
    normalizedPath.includes('/services/')
  ) {
    category = 'utility';
    priority = 'medium';
    reasons.push('Located in utility/services directory');
  } else if (
    normalizedPath.includes('/test/') ||
    normalizedPath.includes('/__tests__/') ||
    basename.includes('.test.') ||
    basename.includes('.spec.')
  ) {
    category = 'test';
    priority = 'low';
    reasons.push('Test file');
  } else if (
    extension === '.css' ||
    extension === '.scss' ||
    extension === '.sass' ||
    extension === '.less'
  ) {
    category = 'style';
    priority = 'low';
    reasons.push('Stylesheet');
  } else if (basename.includes('config') || filePath === 'package.json') {
    category = 'config';
    priority = 'medium';
    reasons.push('Configuration file');
  }

  // Adjust priority based on tech stack and file characteristics
  if (techStack.frameworks.includes('vue') && extension === '.vue') {
    priority = 'high';
    reasons.push('Vue component in Vue project');
  } else if (
    techStack.frameworks.includes('react') &&
    ['.jsx', '.tsx'].includes(extension)
  ) {
    priority = 'high';
    reasons.push('React component in React project');
  } else if (
    techStack.primary.includes('typescript') &&
    ['.ts', '.tsx'].includes(extension)
  ) {
    if (priority === 'low') priority = 'medium';
    reasons.push('TypeScript file in TypeScript project');
  }

  // Boost priority for commonly important files
  const importantFiles = ['index', 'main', 'app', 'server', 'router', 'store'];
  if (importantFiles.includes(basename.toLowerCase())) {
    if (priority === 'low') priority = 'medium';
    if (priority === 'medium') priority = 'high';
    reasons.push('Important entry point or core file');
  }

  return {
    category,
    priority,
    reasons,
    language,
    ...(framework && { framework }),
  };
}

// Static analysis interfaces
interface ComplexityMetrics {
  cyclomaticComplexity: number;
  functionLength: number;
  nestingDepth: number;
  parameterCount: number;
}

interface DocumentationIssue {
  type: 'missing-jsdoc' | 'missing-types' | 'undocumented-export';
  functionName?: string;
  className?: string;
  line: number;
  column: number;
}

interface AntiPattern {
  type:
    | 'long-parameter-list'
    | 'deep-nesting'
    | 'large-function'
    | 'duplicated-code'
    | 'vue-anti-pattern'
    | 'react-anti-pattern';
  description: string;
  line: number;
  column: number;
  severity: 'info' | 'warn' | 'error';
}

interface FileAnalysisResult {
  filePath: string;
  complexity: ComplexityMetrics;
  documentationIssues: DocumentationIssue[];
  antiPatterns: AntiPattern[];
  linesOfCode: number;
  hasTests: boolean;
}

// Code chunking interfaces
interface CodeChunk {
  id: string;
  files: CandidateFile[];
  totalSize: number;
  complexity: number;
  priority: 'high' | 'medium' | 'low';
  category: string;
  context: {
    techStack: TechStack;
    relatedIssues: Array<{
      file: string;
      line: number;
      type: string;
      message: string;
    }>;
    focusAreas: string[];
  };
}

interface ChunkingStrategy {
  maxChunkSize: number; // Maximum characters per chunk
  maxFilesPerChunk: number; // Maximum files per chunk
  prioritizeComplexity: boolean; // Group by complexity level
  groupByCategory: boolean; // Group similar file categories
  includeContext: boolean; // Include related analysis context
}

/**
 * Intelligent code chunking strategies
 */
function createChunkingStrategy(
  _techStack: TechStack,
  candidateFiles: CandidateFile[],
  analysisResults: FileAnalysisResult[]
): ChunkingStrategy {
  // Adaptive chunking based on project size and complexity
  const totalFiles = candidateFiles.length;
  const avgComplexity =
    analysisResults.reduce(
      (sum, file) => sum + file.complexity.cyclomaticComplexity,
      0
    ) / analysisResults.length;

  // Adjust chunk size based on project characteristics
  let maxChunkSize = 8000; // Default for moderate projects
  let maxFilesPerChunk = 3;

  if (totalFiles > 50) {
    maxChunkSize = 12000; // Larger chunks for big projects
    maxFilesPerChunk = 5;
  } else if (totalFiles < 10) {
    maxChunkSize = 6000; // Smaller chunks for small projects
    maxFilesPerChunk = 2;
  }

  // Adjust for complexity
  if (avgComplexity > 8) {
    maxChunkSize = Math.max(4000, maxChunkSize * 0.7); // Smaller chunks for complex code
    maxFilesPerChunk = Math.max(1, maxFilesPerChunk - 1);
  }

  return {
    maxChunkSize,
    maxFilesPerChunk,
    prioritizeComplexity: avgComplexity > 6,
    groupByCategory: totalFiles > 15,
    includeContext: true,
  };
}

/**
 * Chunk candidate files intelligently for LLM processing
 */
async function chunkCandidateFiles(
  candidateFiles: CandidateFile[],
  analysisResults: FileAnalysisResult[],
  techStack: TechStack,
  staticIssues: Array<{
    file: string;
    line: number;
    type: 'complexity' | 'duplication' | 'smell' | 'security';
    severity: 'info' | 'warn' | 'error';
    message: string;
  }>
): Promise<CodeChunk[]> {
  const strategy = createChunkingStrategy(
    techStack,
    candidateFiles,
    analysisResults
  );
  const chunks: CodeChunk[] = [];

  // Create analysis lookup maps
  const analysisMap = new Map(
    analysisResults.map((result) => [result.filePath, result])
  );
  const issuesMap = new Map<string, typeof staticIssues>();

  staticIssues.forEach((issue) => {
    if (!issuesMap.has(issue.file)) {
      issuesMap.set(issue.file, []);
    }
    issuesMap.get(issue.file)!.push(issue);
  });

  // Sort files by priority and complexity for optimal chunking
  const sortedFiles = [...candidateFiles].sort((a, b) => {
    const priorityScore = { high: 3, medium: 2, low: 1 };
    const aAnalysis = analysisMap.get(a.filePath);
    const bAnalysis = analysisMap.get(b.filePath);

    // Primary: priority
    const priorityDiff = priorityScore[b.priority] - priorityScore[a.priority];
    if (priorityDiff !== 0) return priorityDiff;

    // Secondary: complexity
    const aComplexity = aAnalysis?.complexity.cyclomaticComplexity || 0;
    const bComplexity = bAnalysis?.complexity.cyclomaticComplexity || 0;
    return bComplexity - aComplexity;
  });

  if (strategy.groupByCategory) {
    // Group by category first, then chunk within categories
    const categoryGroups = new Map<string, CandidateFile[]>();

    sortedFiles.forEach((file) => {
      const category = file.category;
      if (!categoryGroups.has(category)) {
        categoryGroups.set(category, []);
      }
      categoryGroups.get(category)!.push(file);
    });

    // Process each category
    for (const [category, files] of categoryGroups) {
      const categoryChunks = await createChunksFromFiles(
        files,
        category,
        strategy,
        analysisMap,
        issuesMap,
        techStack
      );
      chunks.push(...categoryChunks);
    }
  } else {
    // Simple chunking without category grouping
    const allChunks = await createChunksFromFiles(
      sortedFiles,
      'mixed',
      strategy,
      analysisMap,
      issuesMap,
      techStack
    );
    chunks.push(...allChunks);
  }

  return chunks;
}

/**
 * Create chunks from a list of files
 */
async function createChunksFromFiles(
  files: CandidateFile[],
  category: string,
  strategy: ChunkingStrategy,
  analysisMap: Map<string, FileAnalysisResult>,
  issuesMap: Map<
    string,
    Array<{
      file: string;
      line: number;
      type: string;
      message: string;
    }>
  >,
  techStack: TechStack
): Promise<CodeChunk[]> {
  const chunks: CodeChunk[] = [];
  let currentChunk: CandidateFile[] = [];
  let currentSize = 0;
  let chunkIndex = 0;

  for (const file of files) {
    const fileSize = file.size;

    // Check if adding this file would exceed limits
    const wouldExceedSize = currentSize + fileSize > strategy.maxChunkSize;
    const wouldExceedCount = currentChunk.length >= strategy.maxFilesPerChunk;

    if ((wouldExceedSize || wouldExceedCount) && currentChunk.length > 0) {
      // Create chunk from current files
      const chunk = await createChunk(
        `${category}-${chunkIndex++}`,
        currentChunk,
        strategy,
        analysisMap,
        issuesMap,
        techStack
      );
      chunks.push(chunk);

      // Reset for next chunk
      currentChunk = [];
      currentSize = 0;
    }

    currentChunk.push(file);
    currentSize += fileSize;
  }

  // Create final chunk if there are remaining files
  if (currentChunk.length > 0) {
    const chunk = await createChunk(
      `${category}-${chunkIndex}`,
      currentChunk,
      strategy,
      analysisMap,
      issuesMap,
      techStack
    );
    chunks.push(chunk);
  }

  return chunks;
}

/**
 * Create a single code chunk with context
 */
async function createChunk(
  id: string,
  files: CandidateFile[],
  _strategy: ChunkingStrategy,
  analysisMap: Map<string, FileAnalysisResult>,
  issuesMap: Map<
    string,
    Array<{
      file: string;
      line: number;
      type: string;
      message: string;
    }>
  >,
  _techStack: TechStack
): Promise<CodeChunk> {
  // Calculate chunk metrics
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const avgComplexity =
    files.reduce((sum, file) => {
      const analysis = analysisMap.get(file.filePath);
      return sum + (analysis?.complexity.cyclomaticComplexity || 0);
    }, 0) / files.length;

  // Determine chunk priority (highest priority file wins)
  const priorities = files.map((f) => f.priority);
  const priority = priorities.includes('high')
    ? 'high'
    : priorities.includes('medium')
      ? 'medium'
      : 'low';

  // Collect related issues for context
  const relatedIssues: Array<{
    file: string;
    line: number;
    type: string;
    message: string;
  }> = [];

  files.forEach((file) => {
    const fileIssues = issuesMap.get(file.filePath) || [];
    relatedIssues.push(...fileIssues);
  });

  // Determine focus areas based on file categories and issues
  const focusAreas: string[] = [];
  const categories = [...new Set(files.map((f) => f.category))];
  const issueTypes = [...new Set(relatedIssues.map((i) => i.type))];

  if (categories.includes('component'))
    focusAreas.push('component architecture');
  if (categories.includes('api')) focusAreas.push('API design');
  if (categories.includes('utility')) focusAreas.push('utility functions');
  if (issueTypes.includes('complexity'))
    focusAreas.push('complexity reduction');
  if (issueTypes.includes('security')) focusAreas.push('security improvements');
  if (issueTypes.includes('smell')) focusAreas.push('code quality');

  // Add tech-stack specific focus areas
  if (_techStack.frameworks.includes('vue'))
    focusAreas.push('Vue.js best practices');
  if (_techStack.frameworks.includes('react'))
    focusAreas.push('React patterns');
  if (_techStack.primary.includes('typescript'))
    focusAreas.push('TypeScript optimization');

  return {
    id,
    files,
    totalSize,
    complexity: avgComplexity,
    priority,
    category:
      categories.length === 1 && categories[0] ? categories[0] : 'mixed',
    context: {
      techStack: _techStack,
      relatedIssues,
      focusAreas: [...new Set(focusAreas)],
    },
  };
}

/**
 * Build contextual system prompt for LLM analysis
 */
function buildSystemPrompt(chunk: CodeChunk): string {
  const { context, priority, category, complexity } = chunk;
  const { techStack, focusAreas } = context;

  let prompt = `You are an expert software architect and code reviewer specializing in ${techStack.primary.join(', ')}`;

  if (techStack.frameworks.length > 0) {
    prompt += ` with deep expertise in ${techStack.frameworks.join(', ')}`;
  }

  prompt += `. You are analyzing ${category} files with ${priority} priority and average complexity of ${complexity.toFixed(1)}.

## Your Expertise
- **Languages**: ${techStack.primary.join(', ')}
- **Frameworks**: ${techStack.frameworks.length > 0 ? techStack.frameworks.join(', ') : 'None detected'}
- **Build Tools**: ${techStack.buildTools.length > 0 ? techStack.buildTools.join(', ') : 'Standard tooling'}
- **Testing**: ${techStack.testing.length > 0 ? techStack.testing.join(', ') : 'No testing framework detected'}

## Analysis Focus Areas
${focusAreas.map((area) => `- ${area}`).join('\n')}

## Instructions
1. **Analyze the provided code** for improvements in the focus areas above
2. **Provide specific, actionable suggestions** with exact line numbers when possible
3. **Consider the tech stack context** and provide framework-specific recommendations
4. **Prioritize high-impact changes** that improve maintainability, performance, or security
5. **Include suggested code examples** when beneficial
6. **Rate suggestions** by severity (high/medium/low) and confidence (0-1)

## Response Format
Return a JSON object with this exact structure:
\`\`\`json
{
  "suggestions": [
    {
      "file": "relative/path/to/file.js",
      "line": 15,
      "endLine": 18,
      "severity": "high",
      "category": "performance",
      "title": "Brief, specific title",
      "description": "Detailed explanation of the issue and impact",
      "suggestedCode": "// Improved code here (optional)",
      "reasoning": "Why this change improves the code",
      "confidence": 0.95
    }
  ]
}
\`\`\`

Focus on providing valuable, actionable insights that align with modern best practices for the detected tech stack.`;

  return prompt;
}

/**
 * Build contextual user prompt with code and analysis context
 */
async function buildUserPrompt(chunk: CodeChunk): Promise<string> {
  const { files, context } = chunk;
  const { relatedIssues } = context;

  let prompt = `Please analyze the following ${files.length} file(s) for potential improvements:\n\n`;

  // Add static analysis context if available
  if (relatedIssues.length > 0) {
    prompt += `## Detected Issues from Static Analysis\n`;
    const issuesByFile = new Map<string, typeof relatedIssues>();

    relatedIssues.forEach((issue) => {
      if (!issuesByFile.has(issue.file)) {
        issuesByFile.set(issue.file, []);
      }
      issuesByFile.get(issue.file)!.push(issue);
    });

    issuesByFile.forEach((issues, file) => {
      prompt += `\n**${file}**:\n`;
      issues.forEach((issue) => {
        prompt += `- Line ${issue.line}: ${issue.message} (${issue.type})\n`;
      });
    });

    prompt += `\nPlease address these issues and suggest additional improvements.\n\n`;
  }

  // Add code files
  prompt += `## Code Files\n\n`;

  for (const file of files) {
    try {
      const content = await fs.promises.readFile(file.fullPath, 'utf-8');
      const language = getFileLanguage(file.extension);

      prompt += `### File: ${file.filePath}\n`;
      prompt += `**Language**: ${language} | **Category**: ${file.category} | **Priority**: ${file.priority}\n`;
      if (file.reasons.length > 0) {
        prompt += `**Selection Reasons**: ${file.reasons.join(', ')}\n`;
      }
      prompt += `\n\`\`\`${language}\n${content}\n\`\`\`\n\n`;
    } catch (error) {
      prompt += `### File: ${file.filePath}\n`;
      prompt += `**Error**: Could not read file content\n\n`;
    }
  }

  prompt += `## Analysis Request\n`;
  prompt += `Please provide specific, actionable refactoring suggestions for the above code. `;
  prompt += `Focus on the detected issues and general code quality improvements. `;
  prompt += `Consider the project's tech stack and provide framework-specific recommendations where applicable.`;

  return prompt;
}

/**
 * Get programming language from file extension
 */
function getFileLanguage(extension: string): string {
  const languageMap: Record<string, string> = {
    '.js': 'javascript',
    '.jsx': 'jsx',
    '.ts': 'typescript',
    '.tsx': 'tsx',
    '.vue': 'vue',
    '.py': 'python',
    '.java': 'java',
    '.cs': 'csharp',
    '.go': 'go',
    '.rs': 'rust',
    '.php': 'php',
    '.rb': 'ruby',
    '.css': 'css',
    '.scss': 'scss',
    '.sass': 'sass',
    '.html': 'html',
    '.json': 'json',
    '.yaml': 'yaml',
    '.yml': 'yaml',
    '.md': 'markdown',
  };

  return languageMap[extension] || 'text';
}

/**
 * Parse a file and return its AST
 */
function parseFileToAST(filePath: string, content: string, language: string) {
  try {
    if (language === 'javascript' || language === 'typescript') {
      return parse(content, {
        sourceType: 'module',
        allowImportExportEverywhere: true,
        allowReturnOutsideFunction: true,
        plugins: [
          'jsx',
          'typescript',
          'decorators-legacy',
          'classProperties',
          'objectRestSpread',
          'functionBind',
          'exportDefaultFrom',
          'exportNamespaceFrom',
          'dynamicImport',
          'nullishCoalescingOperator',
          'optionalChaining',
        ],
      });
    } else if (language === 'vue') {
      // For Vue files, extract the script section and parse that
      const scriptMatch = content.match(/<script[^>]*>([\s\S]*?)<\/script>/);
      if (scriptMatch && scriptMatch[1]) {
        const scriptContent = scriptMatch[1];
        return parse(scriptContent, {
          sourceType: 'module',
          allowImportExportEverywhere: true,
          plugins: [
            'jsx',
            'typescript',
            'decorators-legacy',
            'classProperties',
          ],
        });
      }
    }
    return null;
  } catch (error: any) {
    console.warn(`Failed to parse ${filePath}:`, error.message);
    return null;
  }
}

/**
 * Calculate cyclomatic complexity of a function
 */
function calculateCyclomaticComplexity(functionNode: any): number {
  let complexity = 1; // Base complexity

  traverse(functionNode, {
    // Decision points that increase complexity
    IfStatement: () => complexity++,
    SwitchCase: () => complexity++,
    ConditionalExpression: () => complexity++,
    LogicalExpression: (path) => {
      if (path.node.operator === '&&' || path.node.operator === '||') {
        complexity++;
      }
    },
    WhileStatement: () => complexity++,
    DoWhileStatement: () => complexity++,
    ForStatement: () => complexity++,
    ForInStatement: () => complexity++,
    ForOfStatement: () => complexity++,
    CatchClause: () => complexity++,
  });

  return complexity;
}

/**
 * Calculate nesting depth of a node
 */
function calculateNestingDepth(node: any): number {
  let maxDepth = 0;
  let currentDepth = 0;

  traverse(node, {
    enter(path) {
      if (
        t.isBlockStatement(path.node) ||
        t.isIfStatement(path.node) ||
        t.isWhileStatement(path.node) ||
        t.isForStatement(path.node) ||
        t.isSwitchStatement(path.node)
      ) {
        currentDepth++;
        maxDepth = Math.max(maxDepth, currentDepth);
      }
    },
    exit(path) {
      if (
        t.isBlockStatement(path.node) ||
        t.isIfStatement(path.node) ||
        t.isWhileStatement(path.node) ||
        t.isForStatement(path.node) ||
        t.isSwitchStatement(path.node)
      ) {
        currentDepth--;
      }
    },
  });

  return maxDepth;
}

/**
 * Analyze a single file for complexity, documentation, and anti-patterns
 */
async function analyzeFile(
  candidateFile: CandidateFile,
  _workingDir: string
): Promise<FileAnalysisResult> {
  const { filePath, fullPath, language } = candidateFile;

  let content: string;
  try {
    content = await fs.promises.readFile(fullPath, 'utf-8');
  } catch (error: any) {
    console.warn(`Could not read file ${fullPath}:`, error.message);
    return {
      filePath,
      complexity: {
        cyclomaticComplexity: 0,
        functionLength: 0,
        nestingDepth: 0,
        parameterCount: 0,
      },
      documentationIssues: [],
      antiPatterns: [],
      linesOfCode: 0,
      hasTests: false,
    };
  }

  const linesOfCode = content.split('\n').length;
  const hasTests =
    filePath.includes('.test.') ||
    filePath.includes('.spec.') ||
    filePath.includes('__tests__');

  const ast = parseFileToAST(filePath, content, language);
  if (!ast) {
    return {
      filePath,
      complexity: {
        cyclomaticComplexity: 0,
        functionLength: 0,
        nestingDepth: 0,
        parameterCount: 0,
      },
      documentationIssues: [],
      antiPatterns: [],
      linesOfCode,
      hasTests,
    };
  }

  const complexity: ComplexityMetrics = {
    cyclomaticComplexity: 0,
    functionLength: 0,
    nestingDepth: 0,
    parameterCount: 0,
  };
  const documentationIssues: DocumentationIssue[] = [];
  const antiPatterns: AntiPattern[] = [];

  let totalComplexity = 0;
  let maxFunctionLength = 0;
  let maxNestingDepth = 0;
  let maxParameterCount = 0;
  let functionCount = 0;

  // Analyze the AST
  traverse(ast, {
    Function(path) {
      functionCount++;
      const node = path.node;

      // Calculate complexity metrics
      const fnComplexity = calculateCyclomaticComplexity(node);
      totalComplexity += fnComplexity;

      const fnLength = node.loc ? node.loc.end.line - node.loc.start.line : 0;
      maxFunctionLength = Math.max(maxFunctionLength, fnLength);

      const fnNesting = calculateNestingDepth(node);
      maxNestingDepth = Math.max(maxNestingDepth, fnNesting);

      const paramCount = node.params ? node.params.length : 0;
      maxParameterCount = Math.max(maxParameterCount, paramCount);

      // Check for anti-patterns
      if (paramCount > 5) {
        antiPatterns.push({
          type: 'long-parameter-list',
          description: `Function has ${paramCount} parameters (recommended: ≤5)`,
          line: node.loc?.start.line || 0,
          column: node.loc?.start.column || 0,
          severity: 'warn',
        });
      }

      if (fnLength > 50) {
        antiPatterns.push({
          type: 'large-function',
          description: `Function is ${fnLength} lines long (recommended: ≤50)`,
          line: node.loc?.start.line || 0,
          column: node.loc?.start.column || 0,
          severity: 'warn',
        });
      }

      if (fnNesting > 4) {
        antiPatterns.push({
          type: 'deep-nesting',
          description: `Function has nesting depth of ${fnNesting} (recommended: ≤4)`,
          line: node.loc?.start.line || 0,
          column: node.loc?.start.column || 0,
          severity: 'warn',
        });
      }

      // Check for missing documentation
      let functionName = 'anonymous';
      if (t.isFunctionDeclaration(node) && node.id?.name) {
        functionName = node.id.name;
      } else if (
        t.isArrowFunctionExpression(node) &&
        t.isVariableDeclarator(path.parent) &&
        t.isIdentifier(path.parent.id)
      ) {
        functionName = path.parent.id.name;
      }
      const hasLeadingComments =
        node.leadingComments &&
        node.leadingComments.some(
          (comment) =>
            comment.value.includes('*') ||
            comment.value.includes('@param') ||
            comment.value.includes('@returns')
        );

      if (!hasLeadingComments && fnLength > 10) {
        documentationIssues.push({
          type: 'missing-jsdoc',
          functionName,
          line: node.loc?.start.line || 0,
          column: node.loc?.start.column || 0,
        });
      }
    },

    ExportNamedDeclaration(path) {
      const node = path.node;
      if (
        (t.isFunctionDeclaration(node.declaration) ||
          t.isClassDeclaration(node.declaration)) &&
        !node.leadingComments?.some((comment) => comment.value.includes('*'))
      ) {
        const name = node.declaration?.id?.name || 'unnamed export';
        documentationIssues.push({
          type: 'undocumented-export',
          functionName: name,
          line: node.loc?.start.line || 0,
          column: node.loc?.start.column || 0,
        });
      }
    },

    ExportDefaultDeclaration(path) {
      const node = path.node;
      if (
        (t.isFunctionDeclaration(node.declaration) ||
          t.isClassDeclaration(node.declaration)) &&
        !node.leadingComments?.some((comment) => comment.value.includes('*'))
      ) {
        const name = node.declaration?.id?.name || 'default export';
        documentationIssues.push({
          type: 'undocumented-export',
          functionName: name,
          line: node.loc?.start.line || 0,
          column: node.loc?.start.column || 0,
        });
      }
    },
  });

  // Set final complexity metrics
  complexity.cyclomaticComplexity =
    functionCount > 0 ? Math.round(totalComplexity / functionCount) : 0;
  complexity.functionLength = maxFunctionLength;
  complexity.nestingDepth = maxNestingDepth;
  complexity.parameterCount = maxParameterCount;

  return {
    filePath,
    complexity,
    documentationIssues,
    antiPatterns,
    linesOfCode,
    hasTests,
  };
}

/**
 * Perform static code analysis
 */
async function performStaticScan(
  workingDir: string,
  analysisType: 'full' | 'incremental',
  techStack: TechStack,
  candidateFiles: CandidateFile[]
): Promise<{
  filesScanned: number;
  issues: Array<{
    file: string;
    line: number;
    column: number;
    type: 'complexity' | 'duplication' | 'smell' | 'security';
    severity: 'info' | 'warn' | 'error';
    message: string;
    suggestion?: string;
  }>;
  metrics: {
    linesOfCode: number;
    complexity: number;
    duplication: number;
    testCoverage?: number;
  };
}> {
  console.log(`🔍 Performing ${analysisType} static analysis on ${workingDir}`);
  console.log(
    `📊 Tech stack: ${techStack.primary.join(', ')} | Frameworks: ${techStack.frameworks.join(', ')}`
  );
  console.log(
    `📁 Analyzing ${candidateFiles.length} candidate files with real heuristics`
  );

  const issues: Array<{
    file: string;
    line: number;
    column: number;
    type: 'complexity' | 'duplication' | 'smell' | 'security';
    severity: 'info' | 'warn' | 'error';
    message: string;
    suggestion?: string;
  }> = [];

  let totalLinesOfCode = 0;
  let totalComplexity = 0;
  let filesAnalyzed = 0;
  let filesWithTests = 0;
  const analyzedFiles: FileAnalysisResult[] = [];

  // Analyze high and medium priority files for real insights
  const filesToAnalyze = candidateFiles.filter(
    (f) => f.priority === 'high' || f.priority === 'medium'
  );

  console.log(
    `📊 Running static analysis on ${filesToAnalyze.length} high/medium priority files...`
  );

  for (const candidateFile of filesToAnalyze) {
    try {
      const analysis = await analyzeFile(candidateFile, workingDir);
      analyzedFiles.push(analysis);
      filesAnalyzed++;

      totalLinesOfCode += analysis.linesOfCode;
      totalComplexity += analysis.complexity.cyclomaticComplexity;
      if (analysis.hasTests) filesWithTests++;

      // Convert complexity issues
      if (analysis.complexity.cyclomaticComplexity > 10) {
        issues.push({
          file: analysis.filePath,
          line: 1,
          column: 1,
          type: 'complexity',
          severity: 'warn',
          message: `High cyclomatic complexity: ${analysis.complexity.cyclomaticComplexity}`,
          suggestion: 'Consider breaking this into smaller functions',
        });
      }

      if (analysis.complexity.functionLength > 50) {
        issues.push({
          file: analysis.filePath,
          line: 1,
          column: 1,
          type: 'complexity',
          severity: 'warn',
          message: `Large function detected: ${analysis.complexity.functionLength} lines`,
          suggestion:
            'Consider splitting this function into smaller, more focused functions',
        });
      }

      // Convert documentation issues
      analysis.documentationIssues.forEach((docIssue) => {
        issues.push({
          file: analysis.filePath,
          line: docIssue.line,
          column: docIssue.column,
          type: 'smell',
          severity: 'info',
          message:
            docIssue.type === 'missing-jsdoc'
              ? `Missing documentation for function: ${docIssue.functionName}`
              : `Undocumented export: ${docIssue.functionName || 'unknown'}`,
          suggestion:
            'Add JSDoc comments to document the purpose and parameters',
        });
      });

      // Convert anti-patterns
      analysis.antiPatterns.forEach((antiPattern) => {
        issues.push({
          file: analysis.filePath,
          line: antiPattern.line,
          column: antiPattern.column,
          type: 'smell',
          severity: antiPattern.severity,
          message: antiPattern.description,
          suggestion: getAntiPatternSuggestion(antiPattern.type),
        });
      });
    } catch (error: any) {
      console.warn(
        `Failed to analyze ${candidateFile.filePath}:`,
        error.message
      );
    }
  }

  // Detect potential code duplication by looking for similar file structures
  const duplicatePatterns = detectCodeDuplication(analyzedFiles);
  duplicatePatterns.forEach((pattern) => {
    if (pattern.files.length > 0 && pattern.files[0]) {
      issues.push({
        file: pattern.files[0],
        line: 1,
        column: 1,
        type: 'duplication',
        severity: 'info',
        message: `Similar code structure found in ${pattern.files.length} files`,
        suggestion:
          'Consider extracting common functionality into shared utilities',
      });
    }
  });

  // Add tech-stack specific recommendations
  addTechStackRecommendations(issues, techStack, candidateFiles);

  const avgComplexity = filesAnalyzed > 0 ? totalComplexity / filesAnalyzed : 0;
  const testCoverage =
    candidateFiles.length > 0
      ? (filesWithTests / candidateFiles.length) * 100
      : 0;

  console.log(
    `✅ Static analysis completed: ${filesAnalyzed} files analyzed, ${issues.length} issues found`
  );

  return {
    filesScanned: filesAnalyzed,
    issues,
    metrics: {
      linesOfCode: totalLinesOfCode,
      complexity: Math.round(avgComplexity * 10) / 10,
      duplication: duplicatePatterns.length,
      testCoverage: Math.round(testCoverage),
    },
  };
}

/**
 * Get suggestion for anti-pattern type
 */
function getAntiPatternSuggestion(type: AntiPattern['type']): string {
  switch (type) {
    case 'long-parameter-list':
      return 'Consider using an options object or breaking the function into smaller pieces';
    case 'deep-nesting':
      return 'Use early returns, extract nested logic into separate functions, or consider guard clauses';
    case 'large-function':
      return 'Break this function into smaller, single-responsibility functions';
    case 'duplicated-code':
      return 'Extract common code into reusable functions or modules';
    case 'vue-anti-pattern':
      return 'Follow Vue.js best practices and composition API patterns';
    case 'react-anti-pattern':
      return 'Follow React best practices and consider using hooks or proper component patterns';
    default:
      return 'Consider refactoring to follow best practices';
  }
}

/**
 * Detect code duplication patterns
 */
function detectCodeDuplication(
  analyzedFiles: FileAnalysisResult[]
): Array<{ files: string[]; similarity: number }> {
  const patterns: Array<{ files: string[]; similarity: number }> = [];

  // Simple heuristic: files with similar complexity metrics might have duplicated patterns
  const complexityGroups = new Map<number, string[]>();

  analyzedFiles.forEach((file) => {
    const key = Math.floor(file.complexity.cyclomaticComplexity / 2) * 2; // Group by complexity ranges
    if (!complexityGroups.has(key)) {
      complexityGroups.set(key, []);
    }
    complexityGroups.get(key)!.push(file.filePath);
  });

  // Find groups with multiple files (potential duplication)
  complexityGroups.forEach((files, complexity) => {
    if (files.length > 1 && complexity > 0) {
      patterns.push({
        files,
        similarity: Math.min(0.8, complexity / 10), // Rough similarity estimate
      });
    }
  });

  return patterns;
}

/**
 * Add tech-stack specific recommendations
 */
function addTechStackRecommendations(
  issues: Array<{
    file: string;
    line: number;
    column: number;
    type: 'complexity' | 'duplication' | 'smell' | 'security';
    severity: 'info' | 'warn' | 'error';
    message: string;
    suggestion?: string;
  }>,
  techStack: TechStack,
  candidateFiles: CandidateFile[]
): void {
  // Vue.js specific recommendations
  if (techStack.frameworks.includes('vue')) {
    const vueFiles = candidateFiles.filter((f) => f.language === 'vue');
    if (vueFiles.length > 0 && vueFiles[0]) {
      issues.push({
        file: vueFiles[0].filePath,
        line: 1,
        column: 1,
        type: 'smell',
        severity: 'info',
        message:
          'Consider using Vue 3 Composition API for better code organization',
        suggestion:
          'Migrate from Options API to Composition API for better TypeScript support and logic reusability',
      });
    }
  }

  // React specific recommendations
  if (techStack.frameworks.includes('react')) {
    const reactFiles = candidateFiles.filter(
      (f) => f.language === 'typescript' && f.filePath.includes('.tsx')
    );
    if (reactFiles.length > 0 && reactFiles[0]) {
      issues.push({
        file: reactFiles[0].filePath,
        line: 1,
        column: 1,
        type: 'smell',
        severity: 'info',
        message: 'Consider using React hooks for state management',
        suggestion:
          'Use useState, useEffect, and custom hooks instead of class components',
      });
    }
  }

  // TypeScript recommendations
  if (techStack.primary.includes('typescript')) {
    issues.push({
      file: 'tsconfig.json',
      line: 1,
      column: 1,
      type: 'smell',
      severity: 'info',
      message:
        'Enable strict TypeScript compiler options for better type safety',
      suggestion:
        'Set "strict": true, "noImplicitAny": true, and "strictNullChecks": true in tsconfig.json',
    });
  }

  // Testing recommendations
  if (techStack.testing.length === 0) {
    const testableFiles = candidateFiles.filter(
      (f) => f.category === 'component' || f.category === 'utility'
    );
    if (testableFiles.length > 0 && testableFiles[0]) {
      issues.push({
        file: testableFiles[0].filePath,
        line: 1,
        column: 1,
        type: 'smell',
        severity: 'warn',
        message: 'No testing framework detected',
        suggestion:
          'Add a testing framework like Jest, Vitest, or Cypress for better code quality',
      });
    }
  }
}

/**
 * Generate LLM-based refactoring suggestions
 */
async function generateLLMSuggestions(
  analysisId: string,
  scanResults: any,
  techStack: TechStack,
  candidateFiles: CandidateFile[]
): Promise<
  Array<{
    filePath: string;
    startLine: number;
    endLine: number;
    kind: 'refactor' | 'docs';
    title: string;
    description: string;
    diff: string;
    severity: 'info' | 'warn' | 'error';
  }>
> {
  console.log(`🤖 Generating LLM suggestions for analysis ${analysisId}`);
  console.log(
    `🧠 Using tech stack context: ${techStack.primary.join(', ')} | ${techStack.frameworks.join(', ')}`
  );
  console.log(
    `📂 Analyzing ${candidateFiles.length} candidate files for LLM suggestions`
  );

  try {
    // Initialize LLM service
    const llmService = new LLMService();
    console.log(`🔧 Using LLM provider: ${llmService.getProviderName()}`);

    // Get analysis results for file analysis lookup
    const analysisResults: FileAnalysisResult[] = [];
    for (const file of candidateFiles.filter(
      (f) => f.priority === 'high' || f.priority === 'medium'
    )) {
      try {
        const analysis = await analyzeFile(file, ''); // workingDir not needed since fullPath is used
        analysisResults.push(analysis);
      } catch (error: any) {
        console.warn(
          `Failed to analyze ${file.filePath} for LLM context:`,
          error.message
        );
      }
    }

    // Create intelligent code chunks
    console.log(`🧩 Creating intelligent code chunks...`);
    const chunks = await chunkCandidateFiles(
      candidateFiles,
      analysisResults,
      techStack,
      scanResults.issues
    );
    console.log(`📦 Created ${chunks.length} code chunks for LLM analysis`);

    const allSuggestions: Array<{
      filePath: string;
      startLine: number;
      endLine: number;
      kind: 'refactor' | 'docs';
      title: string;
      description: string;
      diff: string;
      severity: 'info' | 'warn' | 'error';
    }> = [];

    // Process each chunk with LLM
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (!chunk) continue; // Safety check

      console.log(
        `🔍 Processing chunk ${i + 1}/${chunks.length}: ${chunk.id} (${chunk.files.length} files, ${chunk.priority} priority)`
      );

      try {
        // Build contextual prompts for potential future use (currently using existing LLM service)
        // These could be used for custom LLM implementations or enhanced prompting strategies
        buildSystemPrompt(chunk);
        await buildUserPrompt(chunk);

        // Prepare LLM input
        const codeFiles: CodeFile[] = [];
        for (const file of chunk.files) {
          try {
            const content = await fs.promises.readFile(file.fullPath, 'utf-8');
            codeFiles.push({
              path: file.filePath,
              content,
              language: getFileLanguage(file.extension),
            });
          } catch (error: any) {
            console.warn(
              `Could not read file ${file.filePath}:`,
              error.message
            );
          }
        }

        if (codeFiles.length === 0) {
          console.warn(`Skipping chunk ${chunk.id}: no readable files`);
          continue;
        }

        // Call LLM with refactor analysis
        const projectType =
          techStack.frameworks.length > 0
            ? techStack.frameworks[0]
            : techStack.primary[0];
        const llmInput: RefactorAnalysisInput = {
          files: codeFiles,
          analysisType: 'all',
          contextInfo: {
            ...(projectType && { projectType }),
            framework: techStack.frameworks.join(', '),
            description: `${chunk.category} files with ${chunk.priority} priority. Focus areas: ${chunk.context.focusAreas.join(', ')}`,
          },
        };

        const llmResult = await llmService.runRefactorAnalysis(llmInput);
        console.log(
          `✅ LLM analysis completed for chunk ${chunk.id}: ${llmResult.suggestions.length} suggestions`
        );

        // Convert LLM suggestions to our format
        llmResult.suggestions.forEach((suggestion) => {
          // Map LLM suggestion severity to our format
          let mappedSeverity: 'info' | 'warn' | 'error' = 'info';
          if (suggestion.severity === 'high') mappedSeverity = 'error';
          else if (suggestion.severity === 'medium') mappedSeverity = 'warn';

          // Generate diff if suggested code is provided
          let diff = '';
          if (suggestion.suggestedCode) {
            diff = `// Improved code:\n${suggestion.suggestedCode}`;
          }

          allSuggestions.push({
            filePath: suggestion.file,
            startLine: suggestion.line,
            endLine: suggestion.endLine || suggestion.line,
            kind:
              suggestion.category === 'maintainability' ? 'docs' : 'refactor',
            title: suggestion.title,
            description: `${suggestion.description}\n\nReasoning: ${suggestion.reasoning}`,
            diff,
            severity: mappedSeverity,
          });
        });
      } catch (error: any) {
        console.error(`Failed to process chunk ${chunk.id}:`, error.message);

        // Fallback to rule-based suggestions for this chunk
        console.log(
          `🔄 Falling back to rule-based suggestions for chunk ${chunk.id}`
        );
        const fallbackSuggestions = generateFallbackSuggestions(
          chunk,
          scanResults.issues
        );
        allSuggestions.push(...fallbackSuggestions);
      }
    }

    console.log(
      `🎉 LLM suggestion generation completed: ${allSuggestions.length} total suggestions`
    );
    return allSuggestions;
  } catch (error: any) {
    console.error(`LLM suggestion generation failed:`, error.message);

    // Fallback to rule-based suggestions
    console.log(
      `🔄 Falling back to rule-based suggestions for entire analysis`
    );
    return generateFallbackSuggestionsFromScanResults(scanResults, techStack);
  }
}

/**
 * Generate fallback suggestions for a specific chunk when LLM fails
 */
function generateFallbackSuggestions(
  chunk: CodeChunk,
  issues: Array<{
    file: string;
    line: number;
    type: 'complexity' | 'duplication' | 'smell' | 'security';
    message: string;
  }>
): Array<{
  filePath: string;
  startLine: number;
  endLine: number;
  kind: 'refactor' | 'docs';
  title: string;
  description: string;
  diff: string;
  severity: 'info' | 'warn' | 'error';
}> {
  const suggestions: Array<{
    filePath: string;
    startLine: number;
    endLine: number;
    kind: 'refactor' | 'docs';
    title: string;
    description: string;
    diff: string;
    severity: 'info' | 'warn' | 'error';
  }> = [];
  const chunkFiles = new Set(chunk.files.map((f) => f.filePath));
  const relevantIssues = issues.filter((issue) => chunkFiles.has(issue.file));

  relevantIssues.forEach((issue) => {
    let title = 'Code improvement needed';
    let description = issue.message;
    let severity: 'info' | 'warn' | 'error' = 'info';

    if (issue.type === 'complexity') {
      title = 'Reduce complexity';
      severity = 'warn';
    } else if (issue.type === 'security') {
      title = 'Security issue';
      severity = 'error';
    } else if (issue.type === 'duplication') {
      title = 'Remove code duplication';
      severity = 'info';
    }

    suggestions.push({
      filePath: issue.file,
      startLine: issue.line,
      endLine: issue.line,
      kind: 'refactor' as const,
      title,
      description,
      diff: '',
      severity,
    });
  });

  return suggestions;
}

/**
 * Generate fallback suggestions from scan results when LLM completely fails
 */
function generateFallbackSuggestionsFromScanResults(
  scanResults: any,
  techStack: TechStack
): Array<{
  filePath: string;
  startLine: number;
  endLine: number;
  kind: 'refactor' | 'docs';
  title: string;
  description: string;
  diff: string;
  severity: 'info' | 'warn' | 'error';
}> {
  const suggestions = [];

  scanResults.issues.forEach((issue: any) => {
    if (issue.type === 'complexity') {
      const suggestion = generateComplexityRefactorSuggestion(issue, techStack);
      if (suggestion) suggestions.push(suggestion);
    }

    if (issue.type === 'duplication') {
      const suggestion = generateDuplicationSuggestion(issue, techStack);
      if (suggestion) suggestions.push(suggestion);
    }

    if (issue.type === 'security') {
      const suggestion = generateSecuritySuggestion(issue, techStack);
      if (suggestion) suggestions.push(suggestion);
    }
  });

  // Add tech-stack specific modernization suggestions
  if (
    techStack.frameworks.includes('vue') &&
    !techStack.primary.includes('typescript')
  ) {
    suggestions.push({
      filePath: 'src/components/Example.vue',
      startLine: 1,
      endLine: 5,
      kind: 'refactor' as const,
      title: 'Migrate to TypeScript',
      description:
        'Convert Vue components to TypeScript for better type safety and developer experience.',
      diff: `- <script>\n+ <script lang="ts">\n+ interface Props {\n+   title: string;\n+ }`,
      severity: 'info' as const,
    });
  }

  if (
    techStack.frameworks.includes('react') &&
    !techStack.testing.includes('jest')
  ) {
    suggestions.push({
      filePath: 'package.json',
      startLine: 1,
      endLine: 1,
      kind: 'refactor' as const,
      title: 'Add Testing Framework',
      description:
        'Add Jest and React Testing Library for comprehensive component testing.',
      diff: `+ "jest": "^29.0.0",\n+ "@testing-library/react": "^13.0.0",\n+ "@testing-library/jest-dom": "^5.0.0"`,
      severity: 'warn' as const,
    });
  }

  return suggestions;
}

/**
 * Generate complexity refactor suggestion based on tech stack
 */
function generateComplexityRefactorSuggestion(
  issue: any,
  techStack: TechStack
) {
  let description =
    'Break down this complex function into smaller, more manageable pieces.';
  let diff = `- function complexFunction() {\n+ function processData() {\n+ function validateInput() {\n+ function formatOutput() {`;

  if (techStack.frameworks.includes('vue')) {
    description +=
      ' Consider using Vue composables for better code organization.';
    diff = `- export default {\n+ import { useBusinessLogic } from './composables'\n+ export default {\n+   setup() {\n+     const { processData } = useBusinessLogic()`;
  } else if (techStack.frameworks.includes('react')) {
    description += ' Consider using custom hooks for better code organization.';
    diff = `- function Component() {\n+ import { useBusinessLogic } from './hooks'\n+ function Component() {\n+   const { processData } = useBusinessLogic()`;
  }

  return {
    filePath: issue.file,
    startLine: issue.line,
    endLine: issue.line + 10,
    kind: 'refactor' as const,
    title: 'Refactor complex function',
    description,
    diff,
    severity: 'warn' as const,
  };
}

/**
 * Generate duplication suggestion based on tech stack
 */
function generateDuplicationSuggestion(issue: any, techStack: TechStack) {
  let description =
    'This code pattern appears in multiple places. Consider extracting it into a shared utility.';
  let diff = `+ export function commonUtility() {\n+   // extracted logic\n+ }`;

  if (techStack.frameworks.includes('vue')) {
    description += ' Consider creating a Vue composable for reusable logic.';
    diff = `+ // composables/useCommon.ts\n+ export function useCommon() {\n+   // shared reactive logic\n+   return { commonData, commonMethod }\n+ }`;
  } else if (techStack.frameworks.includes('react')) {
    description += ' Consider creating a custom hook for reusable logic.';
    diff = `+ // hooks/useCommon.ts\n+ export function useCommon() {\n+   // shared stateful logic\n+   return { commonData, commonMethod }\n+ }`;
  }

  return {
    filePath: issue.file,
    startLine: issue.line,
    endLine: issue.line + 5,
    kind: 'refactor' as const,
    title: 'Extract common utility',
    description,
    diff,
    severity: 'info' as const,
  };
}

/**
 * Generate security suggestion based on tech stack
 */
function generateSecuritySuggestion(issue: any, techStack: TechStack) {
  let description = 'Security vulnerability detected. ';
  let diff = '';

  if (techStack.frameworks.includes('express')) {
    description += 'Add proper input validation and security middleware.';
    diff = `+ import helmet from 'helmet';\n+ import rateLimit from 'express-rate-limit';\n+ app.use(helmet());\n+ app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));`;
  } else {
    description += 'Add proper input validation and sanitization.';
    diff = `+ import validator from 'validator';\n+ if (!validator.isEmail(input)) {\n+   throw new Error('Invalid input');\n+ }`;
  }

  return {
    filePath: issue.file,
    startLine: issue.line,
    endLine: issue.line + 3,
    kind: 'refactor' as const,
    title: 'Fix security vulnerability',
    description,
    diff,
    severity: 'error' as const,
  };
}

/**
 * Generate documentation using LLM
 */
async function generateDocumentation(
  analysisId: string,
  _scanResults: any,
  techStack: TechStack,
  candidateFiles: CandidateFile[]
): Promise<
  Array<{
    filePath: string;
    format: 'jsdoc' | 'docstring' | 'markdown';
    content: string;
  }>
> {
  console.log(`📚 Generating documentation for analysis ${analysisId}`);
  console.log(
    `📖 Tech stack context: ${techStack.primary.join(', ')} | ${techStack.frameworks.join(', ')}`
  );
  console.log(
    `📄 Processing ${candidateFiles.length} candidate files for documentation`
  );

  // TODO: Implement actual documentation generation based on candidate files
  // - Function/class documentation for high-priority files
  // - API documentation for backend components
  // - README improvements
  // - Code comments for complex utility functions

  // Simulate documentation generation
  await new Promise((resolve) => setTimeout(resolve, 1000));

  const docArtifacts = [];

  // Generate TypeScript-specific documentation
  if (techStack.primary.includes('typescript')) {
    docArtifacts.push({
      filePath: 'src/utils/helper.ts',
      format: 'jsdoc' as const,
      content:
        '/**\n * Processes input data and returns formatted output\n * @param {T} data - The input data to process\n * @returns {Promise<string>} Formatted output string\n * @template T - The type of input data\n */',
    });
  }

  // Generate Vue-specific documentation
  if (techStack.frameworks.includes('vue')) {
    docArtifacts.push({
      filePath: 'src/components/README.md',
      format: 'markdown' as const,
      content: `# Vue Components Documentation\n\n## Component Structure\nThis project uses Vue 3 with ${techStack.primary.includes('typescript') ? 'TypeScript' : 'JavaScript'}.\n\n### Usage\n\`\`\`vue\n<template>\n  <Button @click="handleClick">Click me</Button>\n</template>\n\`\`\``,
    });
  }

  // Generate React-specific documentation
  if (techStack.frameworks.includes('react')) {
    docArtifacts.push({
      filePath: 'src/components/README.md',
      format: 'markdown' as const,
      content: `# React Components Documentation\n\n## Component Structure\nThis project uses React with ${techStack.primary.includes('typescript') ? 'TypeScript' : 'JavaScript'}.\n\n### Usage\n\`\`\`jsx\nimport { Button } from './Button';\n\n<Button onClick={handleClick}>Click me</Button>\n\`\`\``,
    });
  }

  // Generate Express API documentation
  if (techStack.frameworks.includes('express')) {
    docArtifacts.push({
      filePath: 'docs/API.md',
      format: 'markdown' as const,
      content: `# API Documentation\n\n## Express Server\nThis server uses Express.js with ${techStack.primary.includes('typescript') ? 'TypeScript' : 'JavaScript'}.\n\n### Endpoints\n\n#### GET /api/health\nReturns server health status.\n\n**Response:**\n\`\`\`json\n{\n  "status": "ok",\n  "timestamp": "2025-10-14T10:00:00Z"\n}\n\`\`\``,
    });
  }

  // Generate general project README
  docArtifacts.push({
    filePath: 'README.md',
    format: 'markdown' as const,
    content: generateProjectReadme(techStack),
  });

  return docArtifacts;
}

/**
 * Generate a comprehensive project README based on detected tech stack
 */
function generateProjectReadme(techStack: TechStack): string {
  const sections = [];

  sections.push('# Project Documentation\n');
  sections.push('## Tech Stack\n');

  if (techStack.primary.length > 0) {
    sections.push(`**Languages:** ${techStack.primary.join(', ')}\n`);
  }

  if (techStack.frameworks.length > 0) {
    sections.push(`**Frameworks:** ${techStack.frameworks.join(', ')}\n`);
  }

  if (techStack.buildTools.length > 0) {
    sections.push(`**Build Tools:** ${techStack.buildTools.join(', ')}\n`);
  }

  if (techStack.testing.length > 0) {
    sections.push(`**Testing:** ${techStack.testing.join(', ')}\n`);
  }

  sections.push(`**Package Manager:** ${techStack.packageManager}\n`);

  sections.push('\n## Getting Started\n');
  sections.push(
    `1. Install dependencies: \`${techStack.packageManager} install\`\n`
  );

  if (techStack.buildTools.includes('vite')) {
    sections.push('2. Start development server: `npm run dev`\n');
    sections.push('3. Build for production: `npm run build`\n');
  } else if (techStack.frameworks.includes('express')) {
    sections.push('2. Start development server: `npm run dev`\n');
    sections.push('3. Start production server: `npm start`\n');
  }

  if (techStack.testing.length > 0) {
    sections.push('4. Run tests: `npm test`\n');
  }

  sections.push('\n## Project Structure\n');

  if (techStack.frameworks.includes('vue')) {
    sections.push('```\n');
    sections.push('src/\n');
    sections.push('  components/     # Vue components\n');
    sections.push('  composables/    # Vue composables\n');
    sections.push('  views/          # Vue views/pages\n');
    sections.push('  router/         # Vue router configuration\n');
    sections.push('```\n');
  } else if (techStack.frameworks.includes('react')) {
    sections.push('```\n');
    sections.push('src/\n');
    sections.push('  components/     # React components\n');
    sections.push('  hooks/          # Custom React hooks\n');
    sections.push('  pages/          # React pages\n');
    sections.push('  utils/          # Utility functions\n');
    sections.push('```\n');
  } else if (techStack.frameworks.includes('express')) {
    sections.push('```\n');
    sections.push('src/\n');
    sections.push('  routes/         # Express routes\n');
    sections.push('  middleware/     # Express middleware\n');
    sections.push('  controllers/    # Route controllers\n');
    sections.push('  models/         # Data models\n');
    sections.push('```\n');
  }

  return sections.join('');
}

/**
 * Persist analysis results to database with proper diff generation
 */
async function persistResults(
  analysisId: string,
  suggestions: any[],
  docArtifacts: any[]
): Promise<void> {
  console.log(
    `💾 Persisting ${suggestions.length} suggestions and ${docArtifacts.length} artifacts for analysis ${analysisId}`
  );

  try {
    // Save suggestions with unified diff generation
    for (const suggestion of suggestions) {
      // Map the unified suggestion format to database schema
      const dbSuggestion = await buildSuggestionForDatabase(
        suggestion,
        analysisId
      );

      await prisma.suggestion.create({
        data: dbSuggestion,
      });
    }

    // Save documentation artifacts
    for (const artifact of docArtifacts) {
      // Map the unified artifact format to database schema
      const dbArtifact = buildArtifactForDatabase(artifact, analysisId);

      await prisma.docArtifact.create({
        data: dbArtifact,
      });
    }

    console.log(
      `✅ Successfully persisted ${suggestions.length} suggestions and ${docArtifacts.length} artifacts`
    );
  } catch (error) {
    console.error(`❌ Failed to persist results:`, error);
    throw error;
  }
}

/**
 * Build suggestion data for database insertion with unified diff generation
 */
async function buildSuggestionForDatabase(
  suggestion: any,
  analysisId: string
): Promise<any> {
  // Extract file and line information
  const filePath = suggestion.filePath || suggestion.file || 'unknown';
  const startLine = suggestion.lineStart || suggestion.line || 1;
  const endLine = suggestion.lineEnd || suggestion.line || startLine;

  // Determine kind based on suggestion type
  const kind = determineSuggestionKind(suggestion.type);

  // Determine severity based on priority and type
  const severity = determineSuggestionSeverity(
    suggestion.priority,
    suggestion.type
  );

  // Build unified diff if we have before/after content
  let diff = '';
  if (suggestion.beforeCode && suggestion.afterCode) {
    diff = buildUnifiedDiff(
      suggestion.beforeCode,
      suggestion.afterCode,
      filePath,
      startLine
    );
  } else if (suggestion.diff) {
    diff = suggestion.diff;
  } else if (suggestion.content) {
    // For documentation suggestions without explicit before/after
    diff = buildDocumentationDiff(suggestion.content, filePath, startLine);
  }

  // Build comprehensive description
  const description = buildSuggestionDescription(suggestion);

  return {
    analysisId,
    filePath,
    startLine,
    endLine,
    kind,
    title: suggestion.title || `${suggestion.type} suggestion`,
    description,
    diff,
    severity,
  };
}

/**
 * Build artifact data for database insertion
 */
function buildArtifactForDatabase(artifact: any, analysisId: string): any {
  // Extract file path
  const filePath = artifact.filePath || artifact.file || 'generated';

  // Determine format based on artifact type and content
  const format = determineArtifactFormat(artifact);

  return {
    analysisId,
    filePath,
    format,
    content: artifact.content || '',
  };
}

/**
 * Determine suggestion kind for database
 */
function determineSuggestionKind(type: string): string {
  const refactorTypes = [
    'performance',
    'maintainability',
    'bug',
    'security',
    'api-migration',
    'modernization',
    'best-practice',
    'style',
    'structure',
  ];

  const docTypes = ['documentation', 'jsdoc', 'docstring', 'comment', 'readme'];

  if (docTypes.includes(type.toLowerCase())) {
    return 'docs';
  } else if (refactorTypes.includes(type.toLowerCase())) {
    return 'refactor';
  } else {
    // Default to refactor for unknown types
    return 'refactor';
  }
}

/**
 * Determine suggestion severity for database
 */
function determineSuggestionSeverity(priority: string, type: string): string {
  // Security and bug issues are always high severity
  if (type === 'security' || type === 'bug') {
    return 'error';
  }

  // Map priority to severity
  switch (priority) {
    case 'critical':
      return 'error';
    case 'high':
      return 'warn';
    case 'medium':
    case 'low':
    default:
      return 'info';
  }
}

/**
 * Build unified diff from before/after content
 */
function buildUnifiedDiff(
  beforeCode: string,
  afterCode: string,
  filePath: string,
  startLine: number
): string {
  // Create a proper unified diff
  const diff = createPatch(filePath, beforeCode, afterCode, 'Before', 'After', {
    context: 3,
  });

  // Adjust line numbers to match the actual file position
  if (startLine > 1) {
    return adjustDiffLineNumbers(diff, startLine);
  }

  return diff;
}

/**
 * Build documentation diff for pure documentation suggestions
 */
function buildDocumentationDiff(
  content: string,
  filePath: string,
  line: number
): string {
  // For documentation suggestions, create a diff that shows the addition
  const beforeLine = `// Line ${line}`;
  const afterLine = `${content}\n// Line ${line}`;

  return buildUnifiedDiff(beforeLine, afterLine, filePath, line);
}

/**
 * Adjust diff line numbers to match file position
 */
function adjustDiffLineNumbers(diff: string, offset: number): string {
  const lines = diff.split('\n');
  const adjustedLines = lines.map((line) => {
    if (line.startsWith('@@')) {
      // Adjust the line range in the diff header
      return line.replace(
        /@@\s*-(\d+),?(\d*)\s*\+(\d+),?(\d*)\s*@@/,
        (_match, oldStart, oldCount, newStart, newCount) => {
          const adjustedOldStart = parseInt(oldStart) + offset - 1;
          const adjustedNewStart = parseInt(newStart) + offset - 1;
          return `@@ -${adjustedOldStart}${oldCount ? ',' + oldCount : ''} +${adjustedNewStart}${newCount ? ',' + newCount : ''} @@`;
        }
      );
    }
    return line;
  });

  return adjustedLines.join('\n');
}

/**
 * Build comprehensive suggestion description
 */
function buildSuggestionDescription(suggestion: any): string {
  let description = suggestion.description || '';

  // Add reasoning if available
  if (suggestion.reasoning) {
    description += `\n\n**Reasoning:** ${suggestion.reasoning}`;
  }

  // Add impact information
  if (suggestion.impact) {
    description += `\n\n**Impact:** ${suggestion.impact}`;
  }

  // Add effort estimation
  if (suggestion.effort) {
    description += `\n\n**Effort:** ${suggestion.effort}`;
  }

  // Add benefits if available
  if (
    suggestion.benefits &&
    Array.isArray(suggestion.benefits) &&
    suggestion.benefits.length > 0
  ) {
    description += `\n\n**Benefits:**\n${suggestion.benefits.map((b: any) => `- ${b}`).join('\n')}`;
  }

  // Add risks if available
  if (
    suggestion.risks &&
    Array.isArray(suggestion.risks) &&
    suggestion.risks.length > 0
  ) {
    description += `\n\n**Risks:**\n${suggestion.risks.map((r: any) => `- ${r}`).join('\n')}`;
  }

  // Add source information if available
  if (suggestion.source) {
    description += `\n\n**Source:** ${suggestion.source}`;
  }

  // Add tags if available
  if (
    suggestion.tags &&
    Array.isArray(suggestion.tags) &&
    suggestion.tags.length > 0
  ) {
    description += `\n\n**Tags:** ${suggestion.tags.join(', ')}`;
  }

  return description.trim();
}

/**
 * Determine artifact format for database
 */
function determineArtifactFormat(artifact: any): string {
  // Check explicit format first
  if (artifact.format) {
    return artifact.format;
  }

  // Determine from type
  switch (artifact.type) {
    case 'diff':
      return 'diff';
    case 'file':
      return determineFormatFromLanguage(artifact.language);
    case 'snippet':
      return determineFormatFromLanguage(artifact.language);
    case 'documentation':
      return 'markdown';
    case 'config':
      return 'json';
    default:
      return 'text';
  }
}

/**
 * Determine format from programming language
 */
function determineFormatFromLanguage(language?: string): string {
  if (!language) return 'text';

  switch (language.toLowerCase()) {
    case 'javascript':
    case 'typescript':
    case 'vue':
      return 'jsdoc';
    case 'python':
      return 'docstring';
    case 'markdown':
      return 'markdown';
    case 'json':
      return 'json';
    default:
      return 'text';
  }
}

/**
 * Update analysis status and summary with comprehensive information
 */
async function updateAnalysisStatus(
  analysisId: string,
  status: 'running' | 'completed' | 'failed',
  suggestionsCount: number,
  docsCount: number,
  error?: string,
  additionalData?: {
    techStack?: TechStack;
    filesScanned?: number;
    candidateFiles?: number;
    llmSuggestionsCount?: number;
    frameworkSuggestionsCount?: number;
    processingTimeMs?: number;
    step?: string;
  }
): Promise<void> {
  const summary = buildAnalysisSummary(
    status,
    suggestionsCount,
    docsCount,
    error,
    additionalData
  );

  console.log(`📊 Updating analysis ${analysisId}: ${status} - ${summary}`);

  await prisma.analysis.update({
    where: { id: analysisId },
    data: {
      status,
      summary,
      updatedAt: new Date(),
    },
  });
}

/**
 * Build comprehensive analysis summary based on status and data
 */
function buildAnalysisSummary(
  status: 'running' | 'completed' | 'failed',
  suggestionsCount: number,
  docsCount: number,
  error?: string,
  additionalData?: {
    techStack?: TechStack;
    filesScanned?: number;
    candidateFiles?: number;
    llmSuggestionsCount?: number;
    frameworkSuggestionsCount?: number;
    processingTimeMs?: number;
    step?: string;
  }
): string {
  switch (status) {
    case 'running':
      return buildRunningSummary(additionalData?.step);

    case 'completed':
      return buildCompletedSummary(suggestionsCount, docsCount, additionalData);

    case 'failed':
      return buildFailedSummary(error, additionalData?.step);

    default:
      return 'Analysis status unknown';
  }
}

/**
 * Build summary for running analysis
 */
function buildRunningSummary(step?: string): string {
  const stepDescriptions: Record<string, string> = {
    initialize: 'Initializing analysis...',
    checkout: 'Checking out repository code...',
    'tech-stack': 'Detecting technology stack...',
    candidates: 'Collecting candidate files...',
    static: 'Performing static code analysis...',
    llm: 'Generating AI-powered suggestions...',
    aggregate: 'Aggregating suggestions from multiple sources...',
    persist: 'Building diffs and storing results...',
    docs: 'Generating documentation...',
    cleanup: 'Finalizing and cleaning up...',
  };

  if (step && stepDescriptions[step]) {
    return stepDescriptions[step];
  }

  return 'Analysis in progress...';
}

/**
 * Build comprehensive summary for completed analysis
 */
function buildCompletedSummary(
  suggestionsCount: number,
  docsCount: number,
  additionalData?: {
    techStack?: TechStack;
    filesScanned?: number;
    candidateFiles?: number;
    llmSuggestionsCount?: number;
    frameworkSuggestionsCount?: number;
    processingTimeMs?: number;
  }
): string {
  const parts = [];

  // Main results
  parts.push(
    `Analysis completed: ${suggestionsCount} suggestions, ${docsCount} artifacts`
  );

  // Tech stack information
  if (additionalData?.techStack) {
    const tech = additionalData.techStack;
    const techSummary = [
      ...tech.primary,
      ...tech.frameworks.slice(0, 2), // Limit to avoid long summaries
    ].join(', ');

    if (techSummary) {
      parts.push(`Tech stack: ${techSummary}`);
    }
  }

  // File analysis statistics
  if (
    additionalData?.filesScanned !== undefined &&
    additionalData?.candidateFiles !== undefined
  ) {
    parts.push(
      `Files: ${additionalData.candidateFiles} candidates, ${additionalData.filesScanned} analyzed`
    );
  }

  // Source breakdown
  if (
    additionalData?.llmSuggestionsCount !== undefined &&
    additionalData?.frameworkSuggestionsCount !== undefined
  ) {
    const total =
      additionalData.llmSuggestionsCount +
      additionalData.frameworkSuggestionsCount;
    if (total > 0) {
      parts.push(
        `Sources: ${additionalData.llmSuggestionsCount} AI, ${additionalData.frameworkSuggestionsCount} framework`
      );
    }
  }

  // Performance information
  if (additionalData?.processingTimeMs !== undefined) {
    const timeInSeconds = (additionalData.processingTimeMs / 1000).toFixed(1);
    parts.push(`Completed in ${timeInSeconds}s`);
  }

  return parts.join(' | ');
}

/**
 * Build summary for failed analysis
 */
function buildFailedSummary(error?: string, step?: string): string {
  let summary = 'Analysis failed';

  if (step) {
    summary += ` during ${step} step`;
  }

  if (error) {
    // Truncate very long error messages
    const truncatedError =
      error.length > 100 ? error.substring(0, 100) + '...' : error;
    summary += `: ${truncatedError}`;
  }

  return summary;
}

/**
 * Update analysis status for specific pipeline steps
 */
async function updateAnalysisStep(
  analysisId: string,
  step: string,
  data?: any
): Promise<void> {
  await updateAnalysisStatus(analysisId, 'running', 0, 0, undefined, {
    step,
    ...data,
  });
}

/**
 * Clean up temporary workspace
 */
async function cleanupWorkspace(workingDir: string): Promise<void> {
  console.log(`🧹 Cleaning up workspace: ${workingDir}`);

  try {
    // Get the parent temp directory (one level up from the actual repo)
    const tempDir = path.dirname(workingDir);

    if (fs.existsSync(tempDir)) {
      // Remove the entire temp directory recursively
      fs.rmSync(tempDir, { recursive: true, force: true });
      console.log(`✅ Successfully cleaned up workspace: ${tempDir}`);
    } else {
      console.log(`⚠️  Workspace directory not found: ${tempDir}`);
    }
  } catch (error) {
    console.error(
      `❌ Failed to cleanup workspace: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
    // Don't throw error, just log it as cleanup failure shouldn't fail the job
  }
}

/**
 * Aggregate LLM suggestions with framework-specific suggestors
 */
async function aggregateSuggestions(
  candidateFiles: any[],
  llmSuggestions: any[],
  techStack: TechStack,
  repositoryPath: string
): Promise<{ suggestions: any[]; artifacts: any[]; summary: string }> {
  console.log('🔀 Starting suggestion aggregation...');

  const frameworkSuggestions: any[] = [];
  const frameworkArtifacts: any[] = [];

  // Import framework suggestors
  const { default: analyzeVueComponent } = await import(
    '../../services/suggestors/vue.js'
  );
  const { generateJsDocOrDocstring } = await import(
    '../../services/suggestors/docs.js'
  );
  const { analyzeNodeServer } = await import(
    '../../services/suggestors/node.js'
  );

  // Determine which suggestors to run based on tech stack
  const suggestorsToRun = determineSuggestorsFromTechStack(techStack);
  console.log(`📋 Will run suggestors: ${suggestorsToRun.join(', ')}`);

  // Run framework-specific suggestors
  for (const file of candidateFiles) {
    const filePath = path.join(repositoryPath, file.path);

    try {
      // Read file content
      const fileContent = await fsPromises.readFile(filePath, 'utf-8');

      // Run Vue suggestor for .vue files
      if (suggestorsToRun.includes('vue') && file.path.endsWith('.vue')) {
        console.log(`🔍 Running Vue analysis on ${file.path}`);
        const vueResult = await analyzeVueComponent(filePath, fileContent);
        frameworkSuggestions.push(...vueResult.suggestions);
        frameworkArtifacts.push(...vueResult.artifacts);
      }

      // Run documentation suggestor for source files
      if (suggestorsToRun.includes('docs') && isDocumentableFile(file.path)) {
        console.log(`📚 Running documentation analysis on ${file.path}`);
        const language = detectLanguageFromPath(file.path) as any; // Cast to avoid type issues
        const docsResult = generateJsDocOrDocstring(
          filePath,
          fileContent,
          language
        );
        frameworkSuggestions.push(...docsResult.suggestions);
        frameworkArtifacts.push(...docsResult.artifacts);
      }

      // Run Node.js suggestor for JavaScript/TypeScript files
      if (
        suggestorsToRun.includes('node') &&
        (file.path.endsWith('.js') || file.path.endsWith('.ts'))
      ) {
        console.log(`⚡ Running Node.js analysis on ${file.path}`);
        const nodeResult = await analyzeNodeServer(filePath, fileContent);
        frameworkSuggestions.push(...nodeResult.suggestions);
        frameworkArtifacts.push(...nodeResult.artifacts);
      }
    } catch (error) {
      console.warn(
        `⚠️ Failed to analyze ${file.path} with framework suggestors:`,
        error
      );
    }
  }

  // Merge and deduplicate suggestions
  const mergedSuggestions = mergeSuggestions(
    llmSuggestions,
    frameworkSuggestions
  );

  // Rank and prioritize suggestions
  const rankedSuggestions = rankSuggestions(mergedSuggestions);

  console.log(
    `✅ Aggregation complete: ${llmSuggestions.length} LLM + ${frameworkSuggestions.length} framework = ${rankedSuggestions.length} final suggestions`
  );

  return {
    suggestions: rankedSuggestions,
    artifacts: frameworkArtifacts,
    summary: `Aggregated ${rankedSuggestions.length} suggestions from LLM analysis and framework-specific suggestors`,
  };
}

/**
 * Determine which suggestors to run based on detected tech stack
 */
function determineSuggestorsFromTechStack(techStack: TechStack): string[] {
  const suggestors: string[] = [];

  // Always run documentation suggestor
  suggestors.push('docs');

  // Vue suggestor
  if (
    techStack.frameworks.includes('vue') ||
    techStack.frameworks.includes('nuxt')
  ) {
    suggestors.push('vue');
  }

  // Node.js suggestor
  if (
    techStack.primary.includes('javascript') ||
    techStack.primary.includes('typescript') ||
    techStack.frameworks.includes('express') ||
    techStack.frameworks.includes('fastify') ||
    techStack.frameworks.includes('koa')
  ) {
    suggestors.push('node');
  }

  // React suggestor (when implemented)
  if (
    techStack.frameworks.includes('react') ||
    techStack.frameworks.includes('next')
  ) {
    // suggestors.push('react');
  }

  return suggestors;
}

/**
 * Check if a file should be analyzed for documentation
 */
function isDocumentableFile(filePath: string): boolean {
  const documentableExtensions = [
    '.js',
    '.ts',
    '.jsx',
    '.tsx',
    '.vue',
    '.py',
    '.java',
    '.cs',
    '.go',
    '.rs',
  ];
  return documentableExtensions.some((ext) => filePath.endsWith(ext));
}

/**
 * Detect programming language from file path
 */
function detectLanguageFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();

  const languageMap: Record<string, string> = {
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.vue': 'vue',
    '.py': 'python',
    '.java': 'java',
    '.cs': 'csharp',
    '.go': 'go',
    '.rs': 'rust',
    '.cpp': 'cpp',
    '.c': 'c',
    '.php': 'php',
    '.rb': 'ruby',
  };

  return languageMap[ext] || 'unknown';
}

/**
 * Merge and deduplicate suggestions from different sources
 */
function mergeSuggestions(
  llmSuggestions: any[],
  frameworkSuggestions: any[]
): any[] {
  // Create a map to track suggestions by their key characteristics
  const suggestionMap = new Map<string, any>();

  // Add LLM suggestions first (they get priority in case of duplicates)
  for (const suggestion of llmSuggestions) {
    const key = createSuggestionKey(suggestion);
    suggestionMap.set(key, {
      ...suggestion,
      source: 'llm',
    });
  }

  // Add framework suggestions, but avoid duplicates
  for (const suggestion of frameworkSuggestions) {
    const key = createSuggestionKey(suggestion);

    if (!suggestionMap.has(key)) {
      suggestionMap.set(key, {
        ...suggestion,
        source: 'framework',
      });
    } else {
      // If we have a duplicate, enhance the existing suggestion
      const existing = suggestionMap.get(key)!;
      existing.source = 'both'; // Mark as coming from both sources

      // Merge additional context if available
      if (suggestion.reasoning && !existing.reasoning) {
        existing.reasoning = suggestion.reasoning;
      }
      if (suggestion.benefits && Array.isArray(suggestion.benefits)) {
        existing.benefits = [
          ...new Set([...(existing.benefits || []), ...suggestion.benefits]),
        ];
      }
    }
  }

  return Array.from(suggestionMap.values());
}

/**
 * Create a unique key for a suggestion to detect duplicates
 */
function createSuggestionKey(suggestion: any): string {
  // Use type, title, and file context to create a unique key
  const type = suggestion.type || 'unknown';
  const title = (suggestion.title || '').toLowerCase().trim();
  const file = suggestion.filePath || suggestion.file || '';
  const line = suggestion.line || suggestion.lineStart || 0;

  // Normalize title to catch similar suggestions
  const normalizedTitle = title
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s]/g, '')
    .substring(0, 50);

  return `${type}:${normalizedTitle}:${file}:${Math.floor(line / 10)}`;
}

/**
 * Rank and prioritize suggestions based on multiple criteria
 */
function rankSuggestions(suggestions: any[]): any[] {
  // Create a scoring function
  const scoreSuggestion = (suggestion: any): number => {
    let score = 0;

    // Priority scoring
    const priorityScores = {
      critical: 100,
      high: 80,
      medium: 60,
      low: 40,
    };
    score +=
      priorityScores[suggestion.priority as keyof typeof priorityScores] || 50;

    // Type scoring (some types are more important)
    const typeScores = {
      security: 20,
      performance: 15,
      bug: 15,
      maintainability: 10,
      'api-migration': 10,
      modernization: 8,
      documentation: 5,
      style: 3,
    };
    score += typeScores[suggestion.type as keyof typeof typeScores] || 5;

    // Effort scoring (prefer low effort, high impact)
    const effortScores = {
      low: 10,
      medium: 5,
      high: 0,
    };
    score += effortScores[suggestion.effort as keyof typeof effortScores] || 0;

    // Source scoring (both sources = higher confidence)
    if (suggestion.source === 'both') {
      score += 15;
    } else if (suggestion.source === 'llm') {
      score += 10;
    } else {
      score += 8;
    }

    // Line number preference (earlier in file = more important structure)
    const line = suggestion.line || suggestion.lineStart || 0;
    if (line > 0 && line <= 50) {
      score += 5; // Early in file is often more structural
    }

    return score;
  };

  // Sort by score (descending)
  return suggestions
    .map((suggestion) => ({
      ...suggestion,
      score: scoreSuggestion(suggestion),
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ score, ...suggestion }) => suggestion); // Remove score from final output
}
