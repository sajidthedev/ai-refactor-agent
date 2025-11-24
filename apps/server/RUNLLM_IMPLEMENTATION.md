# runLLM Function Implementation Summary

## Overview

Successfully implemented a minimal OpenAI integration function `runLLM` in
`apps/server/src/services/llm.ts` with the following specifications:

## Function Signature

```typescript
export interface RunLLMParams {
  /** System prompt that sets the AI's role and behavior */
  systemPrompt: string;
  /** User prompt containing the actual request/question */
  userPrompt: string;
  /** Temperature for response creativity (0.0 = deterministic, 1.0 = very creative) */
  temperature?: number;
}

export async function runLLM({
  systemPrompt,
  userPrompt,
  temperature = 0.7,
}: RunLLMParams): Promise<string>;
```

## Key Features

### ✅ Model Selection

- **Uses GPT-4o** (GPT-4 Omni) - Latest available GPT-4 model
- Model: `gpt-4o`
- Max tokens: 4096 for responses

### ✅ Token Budgeting (<16K tokens)

- **Intelligent truncation** to stay under 16K token limit
- System prompt: Max 4K tokens
- User prompt: Max 10K tokens
- Reserved: 2K tokens for response and overhead
- **Smart truncation** at sentence/line/word boundaries when possible

### ✅ Retry Mechanism

- **Exponential backoff** with jitter
- Up to **3 retry attempts** on failures
- Base delay: 1 second, doubles each attempt
- Random jitter to prevent thundering herd

### ✅ Error Handling

- Validates API responses
- Throws descriptive errors
- Handles empty/null responses
- Uses environment configuration from `config.OPENAI_API_KEY`

## Usage Examples

### Basic Usage

```typescript
import { runLLM } from './src/services/llm';

const response = await runLLM({
  systemPrompt: 'You are a helpful coding assistant.',
  userPrompt: 'Write a TypeScript function to reverse a string.',
  temperature: 0.3,
});
```

### Creative Mode

```typescript
const poem = await runLLM({
  systemPrompt: 'You are a creative writer.',
  userPrompt: 'Write a short poem about programming.',
  temperature: 0.9,
});
```

### Deterministic Mode

```typescript
const answer = await runLLM({
  systemPrompt: 'You are a math tutor.',
  userPrompt: 'What is 2 + 2?',
  temperature: 0,
});
```

## Implementation Details

### Token Estimation

```typescript
function estimateTokens(text: string): number {
  // Rough estimation: ~4 characters per token for English text
  return Math.ceil(text.length / 4);
}
```

### Smart Truncation

```typescript
function truncateToTokenLimit(text: string, maxTokens: number): string {
  // Truncates at sentence/line/word boundaries when possible
  // Falls back to character limit if needed
}
```

### Retry Logic

```typescript
async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T>;
```

## Files Created/Modified

1. **`apps/server/src/services/llm.ts`** - Added `runLLM` function with utilities
2. **`apps/server/examples/runllm-usage.ts`** - Usage examples and patterns
3. **`apps/server/test-runllm.js`** - Simple test script for manual verification

## Integration

The function is fully integrated with the existing codebase:

- Uses existing environment configuration (`config.OPENAI_API_KEY`)
- TypeScript typed with proper interfaces
- Follows existing code patterns and error handling
- Available alongside existing LLM provider implementations

## Testing

- ✅ TypeScript compilation successful
- ✅ Function signature validated
- ✅ Integration with existing environment configuration
- ✅ Example usage patterns created
- ✅ Documentation and JSDoc comments added

## Next Steps

The `runLLM` function is ready for production use and can be imported anywhere in the server
application:

```typescript
import { runLLM } from './services/llm';
```

Perfect for simple AI integration tasks without the complexity of the full provider system.
