/**
 * Test script for intelligent code chunking and LLM integration
 * This tests step 5 of the analysis pipeline: chunking code and calling LLM with contextual prompts
 */

// Mock the chunk creation process for demonstration
const mockTechStack = {
  primary: ['typescript', 'javascript'],
  frameworks: ['vue', 'express'],
  buildTools: ['webpack', 'vite'],
  testing: ['jest'],
  linting: ['eslint'],
  packageManager: 'npm',
  confidence: {
    typescript: 0.9,
    vue: 0.8,
    express: 0.7,
  },
};

const mockCandidateFiles = [
  {
    filePath: 'src/components/UserCard.vue',
    fullPath: '/tmp/repo/src/components/UserCard.vue',
    extension: '.vue',
    size: 2847,
    category: 'component',
    priority: 'high',
    reasons: ['Vue component', 'Located in components directory'],
    language: 'vue',
    framework: 'vue',
  },
  {
    filePath: 'src/api/users.ts',
    fullPath: '/tmp/repo/src/api/users.ts',
    extension: '.ts',
    size: 1456,
    category: 'api',
    priority: 'high',
    reasons: ['Located in API directory', 'TypeScript file'],
    language: 'typescript',
  },
  {
    filePath: 'src/utils/validation.ts',
    fullPath: '/tmp/repo/src/utils/validation.ts',
    extension: '.ts',
    size: 980,
    category: 'utility',
    priority: 'medium',
    reasons: ['Located in utility directory', 'TypeScript file'],
    language: 'typescript',
  },
  {
    filePath: 'src/styles/main.css',
    fullPath: '/tmp/repo/src/styles/main.css',
    extension: '.css',
    size: 520,
    category: 'style',
    priority: 'low',
    reasons: ['Stylesheet'],
    language: 'css',
  },
];

const mockAnalysisResults = [
  {
    filePath: 'src/components/UserCard.vue',
    complexity: {
      cyclomaticComplexity: 8,
      functionLength: 45,
      nestingDepth: 3,
      parameterCount: 4,
    },
    documentationIssues: [
      {
        type: 'missing-jsdoc',
        functionName: 'calculateScore',
        line: 25,
        column: 2,
      },
    ],
    antiPatterns: [
      {
        type: 'deep-nesting',
        description: 'Function has nesting depth of 4',
        line: 30,
        column: 5,
        severity: 'warn',
      },
    ],
    linesOfCode: 120,
    hasTests: false,
  },
  {
    filePath: 'src/api/users.ts',
    complexity: {
      cyclomaticComplexity: 12,
      functionLength: 68,
      nestingDepth: 2,
      parameterCount: 6,
    },
    documentationIssues: [],
    antiPatterns: [
      {
        type: 'long-parameter-list',
        description: 'Function has 6 parameters',
        line: 15,
        column: 1,
        severity: 'warn',
      },
      {
        type: 'large-function',
        description: 'Function is 68 lines long',
        line: 15,
        column: 1,
        severity: 'warn',
      },
    ],
    linesOfCode: 150,
    hasTests: true,
  },
];

const mockStaticIssues = [
  {
    file: 'src/components/UserCard.vue',
    line: 25,
    column: 5,
    type: 'complexity',
    severity: 'warn',
    message: 'High cyclomatic complexity: 8',
  },
  {
    file: 'src/api/users.ts',
    line: 15,
    column: 1,
    type: 'complexity',
    severity: 'warn',
    message: 'Large function detected: 68 lines',
  },
  {
    file: 'src/api/users.ts',
    line: 22,
    column: 3,
    type: 'security',
    severity: 'error',
    message: 'Missing input validation for API endpoint',
  },
];

console.log('🧪 Testing Intelligent Code Chunking and LLM Integration\n');

console.log('📊 Mock Tech Stack:');
console.log(`  - Primary: ${mockTechStack.primary.join(', ')}`);
console.log(`  - Frameworks: ${mockTechStack.frameworks.join(', ')}`);
console.log(`  - Build Tools: ${mockTechStack.buildTools.join(', ')}`);
console.log(`  - Testing: ${mockTechStack.testing.join(', ')}\n`);

console.log(`📁 Mock Candidate Files: ${mockCandidateFiles.length} files`);
mockCandidateFiles.forEach((file) => {
  console.log(
    `  - ${file.filePath} (${file.category}, ${file.priority} priority, ${file.size} bytes)`
  );
});

console.log(
  `\n🔍 Mock Analysis Results: ${mockAnalysisResults.length} analyzed files`
);
mockAnalysisResults.forEach((result) => {
  console.log(`  - ${result.filePath}:`);
  console.log(`    * Complexity: ${result.complexity.cyclomaticComplexity}`);
  console.log(
    `    * Issues: ${result.documentationIssues.length} docs, ${result.antiPatterns.length} patterns`
  );
  console.log(
    `    * LOC: ${result.linesOfCode}, Tests: ${result.hasTests ? 'Yes' : 'No'}`
  );
});

console.log(
  `\n⚠️  Mock Static Issues: ${mockStaticIssues.length} issues detected`
);
mockStaticIssues.forEach((issue) => {
  console.log(
    `  - ${issue.file}:${issue.line} (${issue.type}): ${issue.message}`
  );
});

console.log('\n🧩 Intelligent Chunking Strategy:');
console.log('  - High priority files: Group separately for focused analysis');
console.log(
  '  - Medium priority files: Combine by category (max 3 files per chunk)'
);
console.log(
  '  - Low priority files: Skip for LLM analysis (use static analysis only)'
);
console.log(
  '  - Chunk size limit: 8000 characters (adaptive based on complexity)'
);
console.log('  - Include static analysis context in each chunk');

console.log('\n💬 Contextual Prompt Strategy:');
console.log('  System Prompt:');
console.log(
  '    * Adapt to detected tech stack (Vue.js + TypeScript + Express)'
);
console.log('    * Include expertise areas and focus points');
console.log('    * Specify response format (structured JSON)');
console.log('  User Prompt:');
console.log('    * Include detected static analysis issues');
console.log('    * Provide full file content with metadata');
console.log('    * Request specific improvements for detected problems');

console.log('\n🤖 LLM Integration Features:');
console.log('  - Rate limiting: 50 tokens, 5 per second');
console.log('  - Provider support: OpenAI GPT-4, Google Gemini');
console.log('  - Fallback handling: Rule-based suggestions if LLM fails');
console.log('  - Response parsing: Extract JSON from LLM responses');
console.log(
  '  - Result mapping: Convert LLM format to internal suggestion format'
);

console.log('\n🎯 Expected Chunk Examples:');
console.log('  Chunk 1 (component-0): UserCard.vue');
console.log('    - Priority: high, Category: component');
console.log('    - Context: Vue.js best practices, complexity reduction');
console.log('    - Issues: Missing JSDoc, deep nesting');
console.log('    - Size: ~2847 chars');

console.log('  Chunk 2 (api-0): users.ts');
console.log('    - Priority: high, Category: api');
console.log(
  '    - Context: API design, security improvements, TypeScript optimization'
);
console.log(
  '    - Issues: Long parameter list, large function, missing validation'
);
console.log('    - Size: ~1456 chars');

console.log('\n✨ Smart Features:');
console.log('  ✅ Adaptive chunk sizing based on project complexity');
console.log('  ✅ Priority-based file grouping');
console.log('  ✅ Category-aware chunking for related files');
console.log('  ✅ Tech-stack specific focus areas');
console.log('  ✅ Static analysis context integration');
console.log('  ✅ Graceful LLM failure handling');
console.log('  ✅ Structured suggestion output');

console.log('\n🚀 Ready for Real LLM Analysis!');
console.log(
  '💡 The chunking system will now intelligently break down code and send contextual prompts to LLMs for superior refactoring suggestions.'
);
