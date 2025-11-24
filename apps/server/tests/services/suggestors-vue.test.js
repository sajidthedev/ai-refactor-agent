"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vue_1 = __importDefault(require("../../src/services/suggestors/vue"));
describe('Vue Suggestor', () => {
    describe('Options API Analysis', () => {
        it('should analyze basic Options API component', async () => {
            const vueCode = `
<template>
  <div>
    <p>{{ message }}</p>
    <button @click="increment">{{ count }}</button>
  </div>
</template>

<script>
export default {
  name: 'Counter',
  data() {
    return {
      count: 0,
      message: 'Hello Vue!'
    }
  },
  methods: {
    increment() {
      this.count++
    }
  },
  computed: {
    doubleCount() {
      return this.count * 2
    }
  },
  mounted() {
    console.log('Component mounted')
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('Counter.vue', vueCode);
            expect(result.suggestions).toHaveLength(3);
            expect(result.artifacts).toHaveLength(2);
            expect(result.summary).toContain('Vue options component');
            const migrationSuggestion = result.suggestions.find((s) => s.title.includes('data()') && s.title.includes('reactive refs'));
            expect(migrationSuggestion).toBeDefined();
            expect(migrationSuggestion?.type).toBe('api-migration');
            expect(migrationSuggestion?.priority).toBe('high');
            const scriptSetupSuggestion = result.suggestions.find((s) => s.title.includes('<script setup>'));
            expect(scriptSetupSuggestion).toBeDefined();
            expect(scriptSetupSuggestion?.type).toBe('script-setup');
            const migrationGuide = result.artifacts.find((a) => a.title.includes('Migration Guide'));
            expect(migrationGuide).toBeDefined();
            expect(migrationGuide?.type).toBe('documentation');
            expect(migrationGuide?.content).toContain('## Overview');
        });
        it('should detect complex Options API component', async () => {
            const complexVueCode = `
<script>
export default {
  name: 'ComplexComponent',
  props: ['items', 'config'],
  emits: ['update', 'delete'],
  data() {
    return {
      loading: false,
      error: null,
      localItems: []
    }
  },
  computed: {
    filteredItems() {
      return this.localItems.filter(item => item.active)
    },
    itemCount() {
      return this.filteredItems.length
    },
    hasError() {
      return this.error !== null
    }
  },
  methods: {
    async loadData() {
      this.loading = true
      try {
        const data = await fetchData()
        this.localItems = data
      } catch (err) {
        this.error = err.message
      } finally {
        this.loading = false
      }
    },
    handleUpdate(item) {
      this.$emit('update', item)
    },
    handleDelete(id) {
      this.$emit('delete', id)
    }
  },
  watch: {
    items: {
      handler(newItems) {
        this.localItems = [...newItems]
      },
      immediate: true
    }
  },
  beforeMount() {
    this.loadData()
  },
  mounted() {
    console.log('Complex component mounted')
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('ComplexComponent.vue', complexVueCode);
            expect(result.suggestions.length).toBeGreaterThan(3);
            const performanceSuggestion = result.suggestions.find((s) => s.title.includes('v-memo'));
            expect(performanceSuggestion).toBeDefined();
            expect(performanceSuggestion?.type).toBe('performance');
            const modernizationSuggestion = result.suggestions.find((s) => s.title.includes('defineProps'));
            expect(modernizationSuggestion).toBeDefined();
            expect(modernizationSuggestion?.type).toBe('modernization');
        });
        it('should generate correct composition API conversion', async () => {
            const simpleOptionsCode = `
<script>
export default {
  data() {
    return {
      count: 0,
      message: 'Hello'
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
    }
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('Simple.vue', simpleOptionsCode);
            const dataSuggestion = result.suggestions.find((s) => s.title.includes('data()') && s.title.includes('reactive refs'));
            expect(dataSuggestion).toBeDefined();
            expect(dataSuggestion?.benefits).toContain('Better TypeScript inference');
            expect(dataSuggestion?.benefits).toContain('Improved tree-shaking');
            const computedSuggestion = result.suggestions.find((s) => s.title.includes('computed properties'));
            expect(computedSuggestion).toBeDefined();
            expect(computedSuggestion?.benefits).toContain('Better performance tracking');
            const methodsSuggestion = result.suggestions.find((s) => s.title.includes('methods'));
            expect(methodsSuggestion).toBeDefined();
            expect(methodsSuggestion?.benefits).toContain('Better code organization');
        });
    });
    describe('Composition API Analysis', () => {
        it('should analyze Composition API component', async () => {
            const compositionCode = `
<template>
  <div>{{ count }}</div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'

export default {
  setup() {
    const count = ref(0)
    const doubleCount = computed(() => count.value * 2)

    const increment = () => {
      count.value++
    }

    onMounted(() => {
      console.log('Mounted')
    })

    return {
      count,
      doubleCount,
      increment
    }
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('CompositionComponent.vue', compositionCode);
            const scriptSetupSuggestion = result.suggestions.find((s) => s.title.includes('<script setup>'));
            expect(scriptSetupSuggestion).toBeDefined();
            expect(scriptSetupSuggestion?.priority).toBe('high');
            expect(scriptSetupSuggestion?.benefits).toContain('Less boilerplate code');
            expect(scriptSetupSuggestion?.benefits).toContain('Automatic component registration');
        });
        it('should analyze mixed API component', async () => {
            const mixedCode = `
<script>
import { ref, onMounted } from 'vue'

export default {
  props: ['initialValue'],
  emits: ['update'],
  data() {
    return {
      optionsData: 'hello'
    }
  },
  setup(props, { emit }) {
    const compositionRef = ref(props.initialValue)

    onMounted(() => {
      emit('update', compositionRef.value)
    })

    return {
      compositionRef
    }
  },
  methods: {
    optionsMethod() {
      return this.optionsData
    }
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('MixedComponent.vue', mixedCode);
            const suggestions = result.suggestions;
            expect(suggestions.length).toBeGreaterThan(0);
            const migrationSuggestions = suggestions.filter((s) => s.type === 'api-migration');
            expect(migrationSuggestions.length).toBeGreaterThan(0);
        });
    });
    describe('Script Setup Analysis', () => {
        it('should analyze script setup component', async () => {
            const scriptSetupCode = `
<template>
  <div>
    <p>{{ message }}</p>
    <button @click="increment">{{ count }}</button>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const count = ref(0)
const message = ref('Hello Vue 3!')

const doubleCount = computed(() => count.value * 2)

const increment = () => {
  count.value++
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('ScriptSetupComponent.vue', scriptSetupCode);
            expect(result.suggestions.length).toBeLessThan(3);
            expect(result.summary).toContain('Vue script-setup component');
            const tsSuggestion = result.suggestions.find((s) => s.title.includes('TypeScript'));
            expect(tsSuggestion).toBeDefined();
            expect(tsSuggestion?.type).toBe('modernization');
        });
        it('should analyze script setup with TypeScript', async () => {
            const scriptSetupTsCode = `
<template>
  <div>
    <p>{{ user.name }}</p>
    <span>Age: {{ user.age }}</span>
  </div>
</template>

<script setup lang="ts">
interface User {
  name: string;
  age: number;
}

const props = defineProps<{
  initialUser: User;
}>()

const emit = defineEmits<{
  update: [user: User];
}>()

const user = ref<User>(props.initialUser)

const updateUser = (newUser: User) => {
  user.value = newUser
  emit('update', newUser)
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('TypedComponent.vue', scriptSetupTsCode);
            expect(result.suggestions.length).toBeLessThanOrEqual(2);
            expect(result.summary).toContain('Vue script-setup component');
            const noDataSuggestion = result.suggestions.find((s) => s.title.includes('data()'));
            expect(noDataSuggestion).toBeUndefined();
            const noScriptSetupSuggestion = result.suggestions.find((s) => s.title.includes('<script setup>'));
            expect(noScriptSetupSuggestion).toBeUndefined();
        });
    });
    describe('Migration Suggestions', () => {
        it('should suggest TypeScript migration for JS components', async () => {
            const jsComponent = `
<script>
export default {
  name: 'JSComponent',
  data() {
    return {
      count: 0
    }
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('JSComponent.vue', jsComponent);
            const tsSuggestion = result.suggestions.find((s) => s.title.includes('TypeScript'));
            expect(tsSuggestion).toBeDefined();
            expect(tsSuggestion?.type).toBe('modernization');
            expect(tsSuggestion?.benefits).toContain('Compile-time error detection');
            expect(tsSuggestion?.risks).toContain('May require prop type definitions');
        });
        it('should suggest performance optimizations for complex components', async () => {
            const complexComponent = `
<script>
export default {
  data() {
    return {
      items: [],
      filters: {},
      sortBy: 'name',
      sortOrder: 'asc',
      loading: false,
      error: null,
      cache: new Map(),
      watchers: [],
      config: {}
    }
  },
  computed: {
    filteredItems() { return this.items.filter(i => i.active) },
    sortedItems() { return this.filteredItems.sort() },
    groupedItems() { return this.sortedItems.reduce(() => {}, {}) },
    totalItems() { return this.groupedItems.length },
    hasItems() { return this.totalItems > 0 }
  },
  methods: {
    method1() {}, method2() {}, method3() {}, method4() {},
    method5() {}, method6() {}, method7() {}
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('ComplexComponent.vue', complexComponent);
            const performanceSuggestion = result.suggestions.find((s) => s.type === 'performance');
            expect(performanceSuggestion).toBeDefined();
            expect(performanceSuggestion?.title).toContain('v-memo');
            expect(performanceSuggestion?.benefits).toContain('Improved render performance');
        });
    });
    describe('Artifact Generation', () => {
        it('should generate diff artifact for Options API migration', async () => {
            const optionsCode = `
<script>
export default {
  data() {
    return { count: 0 }
  },
  methods: {
    increment() { this.count++ }
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('TestComponent.vue', optionsCode);
            const diffArtifact = result.artifacts.find((a) => a.type === 'diff' && a.title.includes('Composition API'));
            expect(diffArtifact).toBeDefined();
            expect(diffArtifact?.content).toContain('@@');
            expect(diffArtifact?.content).toContain('import');
            expect(diffArtifact?.content).toContain('setup');
        });
        it('should generate script setup conversion artifact', async () => {
            const compositionCode = `
<script>
import { ref, computed } from 'vue'

export default {
  setup() {
    const count = ref(0)
    const doubleCount = computed(() => count.value * 2)

    return { count, doubleCount }
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('TestComponent.vue', compositionCode);
            const setupArtifact = result.artifacts.find((a) => a.type === 'diff' && a.title.includes('Script Setup'));
            expect(setupArtifact).toBeDefined();
            expect(setupArtifact?.content).toContain('@@');
        });
        it('should generate migration guide for complex components', async () => {
            const complexCode = `
<script>
export default {
  props: ['data'],
  emits: ['update'],
  data() { return { items: [] } },
  computed: { count() { return this.items.length } },
  methods: {
    add() {}, remove() {}, update() {},
    sort() {}, filter() {}, validate() {}
  },
  watch: { data() {} },
  mounted() {},
  beforeUnmount() {}
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('ComplexComponent.vue', complexCode);
            const guide = result.artifacts.find((a) => a.type === 'documentation' && a.title.includes('Migration Guide'));
            expect(guide).toBeDefined();
            expect(guide?.content).toContain('# Vue Component Migration Guide');
            expect(guide?.content).toContain('## Overview');
            expect(guide?.content).toContain('## Critical Priority');
            expect(guide?.content).toContain('## Implementation Order');
        });
    });
    describe('Component Structure Detection', () => {
        it('should correctly identify API types', async () => {
            const testCases = [
                {
                    code: '<script>export default { data() { return {} } }</script>',
                    expectedType: 'options',
                },
                {
                    code: '<script>import { ref } from "vue"; export default { setup() { return {} } }</script>',
                    expectedType: 'composition',
                },
                {
                    code: '<script setup>import { ref } from "vue"</script>',
                    expectedType: 'script-setup',
                },
                {
                    code: '<script>export default { data() {}, setup() {} }</script>',
                    expectedType: 'mixed',
                },
            ];
            for (const testCase of testCases) {
                const result = await (0, vue_1.default)('test.vue', testCase.code);
                expect(result.summary).toContain(`Vue ${testCase.expectedType} component`);
            }
        });
        it('should detect language correctly', async () => {
            const tsCode = `
<script lang="ts">
interface Props {
  message: string;
}
export default {}
</script>
      `.trim();
            const result = await (0, vue_1.default)('test.vue', tsCode);
            const tsSuggestion = result.suggestions.find((s) => s.title.includes('TypeScript'));
            expect(tsSuggestion).toBeUndefined();
        });
        it('should handle malformed Vue files gracefully', async () => {
            const malformedCode = `
<template>
  <div>{{ unclosedBrace
</template>

<script>
export default {
  data() {
    return {
      // missing closing brace
</script>
      `.trim();
            const result = await (0, vue_1.default)('malformed.vue', malformedCode);
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('Failed to analyze');
        });
    });
    describe('Edge Cases', () => {
        it('should handle empty script content', async () => {
            const emptyScript = `
<template>
  <div>Static content</div>
</template>

<script>
</script>
      `.trim();
            const result = await (0, vue_1.default)('empty.vue', emptyScript);
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('No script content found');
        });
        it('should handle template-only components', async () => {
            const templateOnly = `
<template>
  <div>
    <h1>Hello World</h1>
    <p>This is a template-only component</p>
  </div>
</template>
      `.trim();
            const result = await (0, vue_1.default)('template-only.vue', templateOnly);
            expect(result.suggestions).toEqual([]);
            expect(result.artifacts).toEqual([]);
            expect(result.summary).toContain('No script content found');
        });
        it('should handle components with only imports', async () => {
            const importsOnly = `
<script>
import SomeComponent from './SomeComponent.vue'
import { someUtility } from './utils'
</script>
      `.trim();
            const result = await (0, vue_1.default)('imports-only.vue', importsOnly);
            expect(result.suggestions.length).toBeLessThanOrEqual(1);
        });
        it('should handle very large components', async () => {
            const largeComponent = `
<script>
export default {
  data() {
    return {
      ${Array.from({ length: 20 }, (_, i) => `prop${i}: 'value${i}'`).join(',\n      ')}
    }
  },
  computed: {
    ${Array.from({ length: 15 }, (_, i) => `computed${i}() { return this.prop${i % 20} + '${i}' }`).join(',\n    ')}
  },
  methods: {
    ${Array.from({ length: 25 }, (_, i) => `method${i}() { console.log('method${i}') }`).join(',\n    ')}
  }
}
</script>
      `.trim();
            const result = await (0, vue_1.default)('large-component.vue', largeComponent);
            const performanceSuggestion = result.suggestions.find((s) => s.type === 'performance');
            expect(performanceSuggestion).toBeDefined();
            const migrationSuggestion = result.suggestions.find((s) => s.type === 'api-migration');
            expect(migrationSuggestion).toBeDefined();
            const guide = result.artifacts.find((a) => a.type === 'documentation');
            expect(guide).toBeDefined();
        });
    });
});
//# sourceMappingURL=suggestors-vue.test.js.map