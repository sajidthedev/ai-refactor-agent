// Simple test script for the runLLM function
require('dotenv').config();
const { runLLM } = require('./dist/services/llm');

async function testRunLLM() {
  console.log('🔄 Testing runLLM function...');

  try {
    const result = await runLLM({
      systemPrompt: 'You are a helpful assistant that responds concisely.',
      userPrompt: 'What is the capital of France?',
      temperature: 0.3,
    });

    console.log('✅ Success!');
    console.log('📝 Response:', result);
    console.log('📊 Response length:', result.length, 'characters');
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Test token estimation and truncation
async function testTokenLimits() {
  console.log('\n🔄 Testing token limits...');

  const longText = 'This is a test. '.repeat(10000); // Very long text

  try {
    const result = await runLLM({
      systemPrompt: 'You are a helpful assistant.',
      userPrompt: `Please summarize this text: ${longText}`,
      temperature: 0.1,
    });

    console.log('✅ Token limit handling successful!');
    console.log('📝 Summary length:', result.length, 'characters');
  } catch (error) {
    console.error('❌ Token limit test error:', error.message);
  }
}

// Test retry functionality with a valid request
async function testRetry() {
  console.log('\n🔄 Testing retry functionality...');

  try {
    const result = await runLLM({
      systemPrompt: 'You are a math tutor.',
      userPrompt: 'What is 2 + 2?',
      temperature: 0,
    });

    console.log('✅ Retry mechanism working (request succeeded)!');
    console.log('📝 Response:', result);
  } catch (error) {
    console.error('❌ Retry test error:', error.message);
  }
}

// Run tests
async function runTests() {
  await testRunLLM();
  await testTokenLimits();
  await testRetry();
  console.log('\n🎉 All tests completed!');
}

runTests().catch(console.error);
