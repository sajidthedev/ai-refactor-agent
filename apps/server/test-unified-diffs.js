// Test unified diff generation and database persistence
import { createPatch } from 'diff';

// Mock suggestion data to test the diff generation
const mockSuggestion = {
  id: 'test-1',
  type: 'performance',
  priority: 'high',
  title: 'Optimize loop performance',
  description: 'Replace for loop with more efficient implementation',
  filePath: 'src/utils/helper.js',
  lineStart: 15,
  lineEnd: 20,
  beforeCode: `for (let i = 0; i < items.length; i++) {
  const item = items[i];
  if (item.active) {
    results.push(item);
  }
}`,
  afterCode: `const activeItems = items.filter(item => item.active);
results.push(...activeItems);`,
  benefits: [
    'Improved readability',
    'Better performance',
    'Functional programming',
  ],
  risks: ['Slight memory overhead'],
  source: 'llm',
};

const mockArtifact = {
  id: 'artifact-1',
  type: 'diff',
  title: 'Performance optimization diff',
  description: 'Complete diff showing the performance improvement',
  content: 'Generated diff content...',
  filePath: 'src/utils/helper.js',
  language: 'javascript',
};

function testUnifiedDiffGeneration() {
  console.log('🔧 Testing unified diff generation...');

  // Test basic diff generation
  const diff = createPatch(
    mockSuggestion.filePath,
    mockSuggestion.beforeCode,
    mockSuggestion.afterCode,
    'Before',
    'After',
    { context: 3 }
  );

  console.log('📄 Generated diff:');
  console.log(diff);
  console.log('');

  // Test database mapping
  console.log('💾 Database mapping test:');

  // Simulate the database mapping logic
  const dbSuggestion = {
    filePath: mockSuggestion.filePath,
    startLine: mockSuggestion.lineStart,
    endLine: mockSuggestion.lineEnd,
    kind: 'refactor', // performance -> refactor
    title: mockSuggestion.title,
    description: buildMockDescription(mockSuggestion),
    diff: diff,
    severity: 'warn', // high priority -> warn
  };

  console.log('Mapped suggestion for database:');
  console.log(JSON.stringify(dbSuggestion, null, 2));
  console.log('');

  const dbArtifact = {
    filePath: mockArtifact.filePath,
    format: 'jsdoc', // javascript -> jsdoc
    content: mockArtifact.content,
  };

  console.log('Mapped artifact for database:');
  console.log(JSON.stringify(dbArtifact, null, 2));

  console.log(
    '✅ Unified diff generation and database mapping test completed!'
  );
}

function buildMockDescription(suggestion) {
  let description = suggestion.description || '';

  if (suggestion.benefits && Array.isArray(suggestion.benefits)) {
    description += `\n\n**Benefits:**\n${suggestion.benefits.map((b) => `- ${b}`).join('\n')}`;
  }

  if (suggestion.risks && Array.isArray(suggestion.risks)) {
    description += `\n\n**Risks:**\n${suggestion.risks.map((r) => `- ${r}`).join('\n')}`;
  }

  if (suggestion.source) {
    description += `\n\n**Source:** ${suggestion.source}`;
  }

  return description.trim();
}

// Run the test
testUnifiedDiffGeneration();
