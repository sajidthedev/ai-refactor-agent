# LLM Service Usage Examples

This file demonstrates how to use the LLM service for code analysis and documentation generation.

## Basic Usage

```typescript
import { LLMService, RefactorAnalysisInput, DocGenInput } from '../services';

// Initialize the service (uses environment variable LLM_PROVIDER)
const llmService = new LLMService();

// Or specify provider explicitly
const openaiService = new LLMService('openai');
const geminiService = new LLMService('gemini');
```

## Refactor Analysis

```typescript
// Prepare input
const analysisInput: RefactorAnalysisInput = {
  files: [
    {
      path: 'src/example.js',
      content: `
        function calculateTotal(items) {
          var total = 0;
          for (var i = 0; i < items.length; i++) {
            total += items[i].price;
          }
          return total;
        }
      `,
      language: 'javascript',
    },
  ],
  analysisType: 'all', // 'security' | 'performance' | 'maintainability' | 'best-practices' | 'all'
  contextInfo: {
    projectType: 'web-application',
    framework: 'Node.js',
    description: 'E-commerce backend API',
  },
};

// Run analysis (non-streaming)
const result = await llmService.runRefactorAnalysis(analysisInput);
console.log('Found', result.summary.totalIssues, 'issues');
console.log('High priority:', result.summary.highPriority);

// Run analysis with streaming
for await (const chunk of llmService.runRefactorAnalysisStream(analysisInput)) {
  if (chunk.suggestions) {
    console.log('Received', chunk.suggestions.length, 'suggestions so far');
  }
}
```

## Documentation Generation

```typescript
// Prepare input
const docInput: DocGenInput = {
  files: [
    {
      path: 'src/api/users.js',
      content: `
        const express = require('express');
        const router = express.Router();
        
        // GET /api/users - List all users
        router.get('/', async (req, res) => {
          // Implementation here
        });
        
        // POST /api/users - Create new user
        router.post('/', async (req, res) => {
          // Implementation here
        });
        
        module.exports = router;
      `,
      language: 'javascript',
    },
  ],
  docType: 'api', // 'api' | 'readme' | 'technical' | 'user-guide'
  style: 'technical', // 'formal' | 'casual' | 'technical'
  targetAudience: 'developers', // 'developers' | 'users' | 'stakeholders'
  contextInfo: {
    projectName: 'User Management API',
    projectDescription: 'RESTful API for user account management',
    version: '1.0.0',
  },
};

// Generate documentation (non-streaming)
const docResult = await llmService.runDocGen(docInput);
console.log('Generated documentation:');
console.log(docResult.documentation);

// Generate documentation with streaming
for await (const chunk of llmService.runDocGenStream(docInput)) {
  if (chunk.documentation) {
    console.log('Documentation chunk:', chunk.documentation.slice(-100));
  }
}
```

## Integration with Analysis Worker

```typescript
import { Job } from 'bullmq';
import { LLMService, RefactorAnalysisInput } from '../services';

export async function processAnalysisJob(job: Job) {
  const { repositoryId, files } = job.data;

  // Initialize LLM service
  const llmService = new LLMService();

  // Prepare analysis input
  const analysisInput: RefactorAnalysisInput = {
    files: files.map((file) => ({
      path: file.path,
      content: file.content,
      language: detectLanguage(file.path),
    })),
    analysisType: 'all',
    contextInfo: {
      projectType: 'web-application',
      description: 'Automated code analysis',
    },
  };

  try {
    // Run analysis with streaming for real-time updates
    let latestResult;
    for await (const chunk of llmService.runRefactorAnalysisStream(analysisInput)) {
      latestResult = chunk;

      // Update job progress
      if (chunk.suggestions) {
        await job.updateProgress({
          stage: 'analysis',
          suggestionsFound: chunk.suggestions.length,
          provider: llmService.getProviderName(),
        });
      }
    }

    // Save results to database
    if (latestResult) {
      await saveAnalysisResults(repositoryId, latestResult);
    }

    return latestResult;
  } catch (error) {
    console.error('LLM analysis failed:', error);
    throw error;
  }
}

function detectLanguage(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    java: 'java',
    cpp: 'cpp',
    c: 'c',
    cs: 'csharp',
    php: 'php',
    rb: 'ruby',
    go: 'go',
    rs: 'rust',
  };
  return languageMap[ext || ''] || 'text';
}
```

## Error Handling and Rate Limiting

The LLM service includes built-in rate limiting and error handling:

```typescript
try {
  const result = await llmService.runRefactorAnalysis(input);
} catch (error) {
  if (error.message.includes('Rate limit exceeded')) {
    // Wait and retry
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const result = await llmService.runRefactorAnalysis(input);
  } else {
    // Handle other errors
    console.error('Analysis failed:', error);
  }
}
```

## Custom Prompt Building

You can also use the prompt builders directly:

```typescript
import { PromptBuilder } from '../services';

const customPrompt = PromptBuilder.buildRefactorAnalysisPrompt({
  files: [...],
  analysisType: 'security',
  contextInfo: { ... }
});

console.log('Generated prompt:', customPrompt);
```

## Environment Configuration

Set these environment variables:

```bash
# Required
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...

# Optional - defaults to 'openai'
LLM_PROVIDER=openai  # or 'gemini'
```

## Rate Limiting Configuration

The service uses token bucket rate limiting:

- OpenAI: 50 tokens max, 5 tokens/second refill
- Gemini: 30 tokens max, 3 tokens/second refill

Each analysis operation consumes:

- Refactor analysis: 10 tokens
- Documentation generation: 15 tokens
