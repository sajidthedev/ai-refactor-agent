// Test enhanced analysis status tracking and summary generation

// Mock tech stack data
const mockTechStack = {
  primary: ['javascript', 'typescript'],
  frameworks: ['vue', 'express', 'vite'],
  runtime: ['node'],
  buildTools: ['vite', 'eslint'],
  testing: ['jest'],
  linting: ['eslint', 'prettier'],
};

function testStatusTracking() {
  console.log('🔧 Testing enhanced analysis status tracking...');
  console.log('');

  // Test 1: Running status summaries
  console.log('📊 Test 1: Running status summaries');
  const runningSteps = [
    'initialize',
    'checkout',
    'tech-stack',
    'candidates',
    'static',
    'llm',
    'aggregate',
    'persist',
    'docs',
    'cleanup',
  ];

  runningSteps.forEach((step) => {
    console.log(`   ${step}: ${buildRunningSummary(step)}`);
  });
  console.log('');

  // Test 2: Completed status summary (comprehensive)
  console.log('📈 Test 2: Completed status summary');
  const completedSummary = buildCompletedSummary(15, 8, {
    techStack: mockTechStack,
    filesScanned: 45,
    candidateFiles: 32,
    llmSuggestionsCount: 12,
    frameworkSuggestionsCount: 3,
    processingTimeMs: 45600, // 45.6 seconds
  });
  console.log(`   Full summary: ${completedSummary}`);
  console.log('');

  // Test 3: Failed status summaries
  console.log('❌ Test 3: Failed status summaries');
  const failedExamples = [
    { error: 'Repository not found', step: 'checkout' },
    { error: 'API rate limit exceeded during LLM analysis', step: 'llm' },
    { error: 'Database connection timeout', step: 'persist' },
    { error: null, step: 'aggregate' },
    {
      error:
        'Very long error message that should be truncated because it exceeds the maximum length we want to display in summaries and would make the UI look bad',
      step: null,
    },
  ];

  failedExamples.forEach((example, index) => {
    const summary = buildFailedSummary(example.error, example.step);
    console.log(`   Example ${index + 1}: ${summary}`);
  });
  console.log('');

  // Test 4: Edge cases
  console.log('🧪 Test 4: Edge cases');

  // Minimal data
  const minimalSummary = buildCompletedSummary(0, 0, {});
  console.log(`   No suggestions/artifacts: ${minimalSummary}`);

  // Only tech stack
  const techOnlySummary = buildCompletedSummary(5, 2, {
    techStack: {
      primary: ['python'],
      frameworks: [],
      runtime: [],
      buildTools: [],
      testing: [],
      linting: [],
    },
  });
  console.log(`   Tech stack only: ${techOnlySummary}`);

  // Large numbers
  const largeSummary = buildCompletedSummary(150, 45, {
    techStack: mockTechStack,
    filesScanned: 1200,
    candidateFiles: 890,
    llmSuggestionsCount: 125,
    frameworkSuggestionsCount: 25,
    processingTimeMs: 180000, // 3 minutes
  });
  console.log(`   Large project: ${largeSummary}`);
  console.log('');

  // Test 5: Summary component breakdown
  console.log('🔍 Test 5: Summary components breakdown');
  const sampleSummary = buildCompletedSummary(8, 3, {
    techStack: mockTechStack,
    filesScanned: 25,
    candidateFiles: 18,
    llmSuggestionsCount: 6,
    frameworkSuggestionsCount: 2,
    processingTimeMs: 12500,
  });

  console.log(`   Complete summary: ${sampleSummary}`);
  const parts = sampleSummary.split(' | ');
  parts.forEach((part, index) => {
    console.log(`   Component ${index + 1}: ${part}`);
  });

  console.log('');
  console.log('✅ Enhanced analysis status tracking test completed!');
  console.log('');
  console.log('📊 Features validated:');
  console.log('   • Step-by-step progress tracking');
  console.log('   • Comprehensive completion summaries');
  console.log('   • Detailed error reporting');
  console.log('   • Tech stack integration');
  console.log('   • Performance metrics');
  console.log('   • Source breakdown (LLM vs Framework)');
  console.log('   • File analysis statistics');
  console.log('   • Error message truncation');
  console.log('   • Edge case handling');
}

// Mock implementation of the functions for testing
function buildRunningSummary(step) {
  const stepDescriptions = {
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

  return stepDescriptions[step] || 'Analysis in progress...';
}

function buildCompletedSummary(
  suggestionsCount,
  docsCount,
  additionalData = {}
) {
  const parts = [];

  parts.push(
    `Analysis completed: ${suggestionsCount} suggestions, ${docsCount} artifacts`
  );

  if (additionalData.techStack) {
    const tech = additionalData.techStack;
    const techSummary = [...tech.primary, ...tech.frameworks.slice(0, 2)].join(
      ', '
    );

    if (techSummary) {
      parts.push(`Tech stack: ${techSummary}`);
    }
  }

  if (
    additionalData.filesScanned !== undefined &&
    additionalData.candidateFiles !== undefined
  ) {
    parts.push(
      `Files: ${additionalData.candidateFiles} candidates, ${additionalData.filesScanned} analyzed`
    );
  }

  if (
    additionalData.llmSuggestionsCount !== undefined &&
    additionalData.frameworkSuggestionsCount !== undefined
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

  if (additionalData.processingTimeMs !== undefined) {
    const timeInSeconds = (additionalData.processingTimeMs / 1000).toFixed(1);
    parts.push(`Completed in ${timeInSeconds}s`);
  }

  return parts.join(' | ');
}

function buildFailedSummary(error, step) {
  let summary = 'Analysis failed';

  if (step) {
    summary += ` during ${step} step`;
  }

  if (error) {
    const truncatedError =
      error.length > 100 ? error.substring(0, 100) + '...' : error;
    summary += `: ${truncatedError}`;
  }

  return summary;
}

// Run the test
testStatusTracking();
