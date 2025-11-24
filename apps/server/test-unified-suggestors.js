// Test script for unified suggestor interfaces
const { analyzeVueComponent } = require('./dist/services/suggestors/vue.js');
const { analyzeNodeServer } = require('./dist/services/suggestors/node.js');
const {
  generateJsDocOrDocstring,
} = require('./dist/services/suggestors/docs.js');

async function testUnifiedSuggestors() {
  console.log('🧪 Testing Unified Suggestor Interfaces...\n');

  // Test Vue suggestor
  console.log('📝 Testing Vue Suggestor:');
  try {
    const vueCode = `
<template>
  <div>{{ message }}</div>
</template>

<script>
export default {
  data() {
    return {
      message: 'Hello Vue!'
    }
  },
  methods: {
    updateMessage() {
      this.message = 'Updated!';
    }
  }
}
</script>
    `;

    const vueResult = await analyzeVueComponent('/test/component.vue', vueCode);
    console.log('✅ Vue Suggestions:', vueResult.suggestions.length);
    console.log('✅ Vue Artifacts:', vueResult.artifacts.length);
    console.log('✅ Vue Summary:', vueResult.summary);
    console.log('');
  } catch (error) {
    console.log('❌ Vue test failed:', error.message);
  }

  // Test Node.js suggestor
  console.log('📝 Testing Node.js Suggestor:');
  try {
    const nodeCode = `
const express = require('express');
const app = express();

app.get('/', (req, res) => {
  console.log('Request received');
  res.json({ message: 'Hello World' });
});

app.listen(3000);
    `;

    const nodeResult = await analyzeNodeServer('/test/server.js', nodeCode);
    console.log('✅ Node Suggestions:', nodeResult.suggestions.length);
    console.log('✅ Node Artifacts:', nodeResult.artifacts.length);
    console.log('✅ Node Summary:', nodeResult.summary);
    console.log('');
  } catch (error) {
    console.log('❌ Node test failed:', error.message);
  }

  // Test Documentation suggestor
  console.log('📝 Testing Documentation Suggestor:');
  try {
    const jsCode = `
function calculateTotal(price, tax) {
  return price + tax;
}

class Calculator {
  add(a, b) {
    return a + b;
  }
}
    `;

    const docsResult = generateJsDocOrDocstring(
      '/test/utils.js',
      jsCode,
      'javascript'
    );
    console.log('✅ Docs Suggestions:', docsResult.suggestions.length);
    console.log('✅ Docs Artifacts:', docsResult.artifacts.length);
    console.log('✅ Docs Summary:', docsResult.summary);
    console.log('');
  } catch (error) {
    console.log('❌ Docs test failed:', error.message);
  }

  console.log('✅ All unified suggestor tests completed!');
}

testUnifiedSuggestors().catch(console.error);
