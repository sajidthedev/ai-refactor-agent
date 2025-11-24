# Vue Component Suggestor

This file provides Vue.js-specific code analysis and modernization suggestions.

## Features

### Component API Detection

- **Options API**: Traditional Vue 2 style components
- **Composition API**: Modern Vue 3 with `setup()` function
- **Script Setup**: Latest Vue 3 syntax with `<script setup>`
- **Mixed**: Components using both APIs

### Migration Suggestions

- **Options to Composition API**: Convert data, computed, methods, watchers
- **Script Setup Conversion**: Modernize to `<script setup>` syntax
- **TypeScript Integration**: Add TypeScript support
- **Performance Optimizations**: Suggest `v-memo`, reactive patterns

## Usage Example

```typescript
import { analyzeVueComponent } from './services/suggestors/vue';

// Example Vue component (Options API)
const vueComponent = `
<template>
  <div>
    <h1>{{ title }}</h1>
    <p>Count: {{ count }}</p>
    <button @click="increment">Increment</button>
  </div>
</template>

<script>
export default {
  name: 'CounterComponent',
  props: ['initialValue'],
  data() {
    return {
      count: this.initialValue || 0,
      title: 'Vue Counter'
    }
  },
  computed: {
    doubleCount() {
      return this.count * 2
    }
  },
  methods: {
    increment() {
      this.count++
    },
    reset() {
      this.count = 0
    }
  },
  mounted() {
    console.log('Component mounted')
  }
}
</script>
`;

// Analyze the component
async function analyzeComponent() {
  const result = await analyzeVueComponent('Counter.vue', vueComponent);

  console.log('Component Info:', result.componentInfo);
  console.log('API Type:', result.componentInfo.apiType); // 'options'
  console.log('Suggestions:', result.suggestions.length);

  // Print suggestions
  result.suggestions.forEach((suggestion) => {
    console.log(`\\n${suggestion.title}`);
    console.log(`Priority: ${suggestion.priority}`);
    console.log(`Type: ${suggestion.type}`);
    console.log(`Effort: ${suggestion.effort}`);
    console.log('Benefits:', suggestion.benefits.join(', '));
    console.log('\\nBefore:');
    console.log(suggestion.beforeCode);
    console.log('\\nAfter:');
    console.log(suggestion.afterCode);
    console.log('\\nDiff:');
    console.log(suggestion.diff);
  });

  console.log('\\nSummary:');
  console.log(`Total suggestions: ${result.summary.totalSuggestions}`);
  console.log(`Migration recommended: ${result.summary.migrationRecommended}`);
  console.log(`Script setup recommended: ${result.summary.scriptSetupRecommended}`);
  console.log(`Modernization score: ${result.summary.modernizationScore}/100`);
}
```

## Analysis Output

The analyzer provides detailed information about:

### Component Information

```typescript
{
  apiType: 'options' | 'composition' | 'script-setup' | 'mixed' | 'unknown',
  hasScriptSetup: boolean,
  hasOptionsAPI: boolean,
  hasCompositionAPI: boolean,
  scriptLang: 'js' | 'ts' | 'unknown',
  features: {
    hasProps: boolean,
    hasEmits: boolean,
    hasData: boolean,
    hasComputed: boolean,
    hasMethods: boolean,
    hasWatchers: boolean,
    hasLifecycle: boolean,
    hasRefs: boolean,
    hasReactive: boolean,
    hasImports: boolean
  },
  complexity: 'low' | 'medium' | 'high'
}
```

### Migration Suggestions

```typescript
{
  type: 'api-migration' | 'script-setup' | 'best-practice' | 'performance' | 'modernization',
  priority: 'high' | 'medium' | 'low',
  title: string,
  description: string,
  reasoning: string,
  beforeCode: string,
  afterCode: string,
  diff: string, // Unified diff format
  lineStart: number,
  lineEnd: number,
  effort: 'low' | 'medium' | 'high',
  benefits: string[],
  breakingChanges: string[]
}
```

## Integration with Analysis Worker

```typescript
import { analyzeVueComponent } from '../services/suggestors/vue';

export async function processVueFile(filePath: string, content: string) {
  try {
    const result = await analyzeVueComponent(filePath, content);

    // Convert to standardized format for the main analysis pipeline
    const suggestions = result.suggestions.map((suggestion) => ({
      file: result.filePath,
      line: suggestion.lineStart,
      endLine: suggestion.lineEnd,
      severity:
        suggestion.priority === 'high'
          ? 'high'
          : suggestion.priority === 'medium'
            ? 'medium'
            : 'low',
      category: suggestion.type,
      title: suggestion.title,
      description: suggestion.description,
      suggestedCode: suggestion.afterCode,
      reasoning: suggestion.reasoning,
      confidence: suggestion.effort === 'low' ? 0.9 : suggestion.effort === 'medium' ? 0.7 : 0.5,
    }));

    return {
      suggestions,
      summary: {
        totalIssues: result.summary.totalSuggestions,
        modernizationScore: result.summary.modernizationScore,
        recommendedActions: [
          ...(result.summary.migrationRecommended ? ['Migrate to Composition API'] : []),
          ...(result.summary.scriptSetupRecommended ? ['Convert to script setup'] : []),
        ],
      },
    };
  } catch (error) {
    console.error('Vue analysis failed:', error);
    return { suggestions: [], summary: { totalIssues: 0 } };
  }
}
```

## Supported Transformations

### 1. Data Function to Reactive Refs

**Before (Options API):**

```javascript
data() {
  return {
    count: 0,
    message: 'Hello'
  }
}
```

**After (Composition API):**

```javascript
const count = ref(0);
const message = ref('Hello');
```

### 2. Computed Properties

**Before:**

```javascript
computed: {
  doubleCount() {
    return this.count * 2
  }
}
```

**After:**

```javascript
const doubleCount = computed(() => count.value * 2);
```

### 3. Methods to Functions

**Before:**

```javascript
methods: {
  increment() {
    this.count++
  }
}
```

**After:**

```javascript
const increment = () => {
  count.value++;
};
```

### 4. Script Setup Conversion

**Before:**

```vue
<script>
import { defineComponent, ref } from 'vue';

export default defineComponent({
  setup() {
    const count = ref(0);
    return { count };
  },
});
</script>
```

**After:**

```vue
<script setup>
import { ref } from 'vue';

const count = ref(0);
</script>
```

## Future Enhancements

- More sophisticated AST transformations
- Vue Router and Pinia integration analysis
- Component composition patterns
- Accessibility improvements
- Performance optimization suggestions
- Vue 3 feature adoption recommendations
