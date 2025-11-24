import { runLLM } from '../src/services/llm';

/**
 * Example usage of the runLLM function
 *
 * Features demonstrated:
 * - Basic usage with system and user prompts
 * - Temperature control for creativity
 * - Token budgeting (automatic truncation)
 * - Retry mechanism (automatic with exponential backoff)
 */

async function example1_BasicUsage() {
  console.log('🔄 Example 1: Basic Usage');

  const response = await runLLM({
    systemPrompt: 'You are a helpful coding assistant.',
    userPrompt: 'Write a simple TypeScript function to reverse a string.',
    temperature: 0.3,
  });

  console.log('Response:', response);
}

async function example2_CreativeMode() {
  console.log('\n🔄 Example 2: Creative Mode (higher temperature)');

  const response = await runLLM({
    systemPrompt: 'You are a creative writer.',
    userPrompt: 'Write a short poem about programming.',
    temperature: 0.9,
  });

  console.log('Response:', response);
}

async function example3_LongPrompt() {
  console.log('\n🔄 Example 3: Long Prompt (tests token truncation)');

  const longCode = `
  // This is a very long code example that might exceed token limits
  function complexFunction() {
    ${'// This is a comment line\n'.repeat(1000)}
    return "Hello World";
  }
  `;

  const response = await runLLM({
    systemPrompt: 'You are a code reviewer. Provide concise feedback.',
    userPrompt: `Please review this code and suggest improvements:\n\n${longCode}`,
    temperature: 0.1,
  });

  console.log('Response:', response);
}

async function example4_ErrorHandling() {
  console.log('\n🔄 Example 4: Error Handling');

  try {
    // This should work fine, demonstrating the retry mechanism
    const response = await runLLM({
      systemPrompt: 'You are a helpful assistant.',
      userPrompt: 'What is the meaning of life?',
      temperature: 0.5,
    });

    console.log('Response:', response);
  } catch (error) {
    console.error('Error caught:', (error as Error).message);
    // The function includes automatic retry with exponential backoff
    // This will only throw after 3 retry attempts
  }
}

// Configuration examples
const examples: Array<() => Promise<void>> = [
  example1_BasicUsage,
  example2_CreativeMode,
  example3_LongPrompt,
  example4_ErrorHandling,
];

async function runExamples() {
  console.log('🚀 Running runLLM examples...\n');

  for (const example of examples) {
    try {
      await example();
      console.log('✅ Example completed successfully\n');
    } catch (error) {
      console.error('❌ Example failed:', (error as Error).message, '\n');
    }
  }

  console.log('🎉 All examples completed!');
}

// Uncomment to run examples
// runExamples().catch(console.error);

export { runExamples };
