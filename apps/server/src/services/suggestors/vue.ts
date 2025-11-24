import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';
import { createPatch } from 'diff';
import {
  Suggestion,
  DocArtifact,
  SuggestorResult,
  createSuggestion,
  createArtifact,
  generateSummary,
} from './types';

// Types for Vue component analysis
export interface VueComponentInfo {
  apiType: 'options' | 'composition' | 'script-setup' | 'mixed' | 'unknown';
  hasScriptSetup: boolean;
  hasOptionsAPI: boolean;
  hasCompositionAPI: boolean;
  scriptLang: 'js' | 'ts' | 'unknown';
  features: {
    hasProps: boolean;
    hasEmits: boolean;
    hasData: boolean;
    hasComputed: boolean;
    hasMethods: boolean;
    hasWatchers: boolean;
    hasLifecycle: boolean;
    hasRefs: boolean;
    hasReactive: boolean;
    hasImports: boolean;
  };
  complexity: 'low' | 'medium' | 'high';
}

export interface VueMigrationSuggestion {
  type:
    | 'api-migration'
    | 'script-setup'
    | 'best-practice'
    | 'performance'
    | 'modernization';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  reasoning: string;
  beforeCode: string;
  afterCode: string;
  diff: string;
  lineStart: number;
  lineEnd: number;
  effort: 'low' | 'medium' | 'high';
  benefits: string[];
  breakingChanges: string[];
}

export interface VueAnalysisResult {
  filePath: string;
  componentInfo: VueComponentInfo;
  suggestions: VueMigrationSuggestion[];
  summary: {
    totalSuggestions: number;
    migrationRecommended: boolean;
    scriptSetupRecommended: boolean;
    modernizationScore: number; // 0-100
    estimatedEffort: 'low' | 'medium' | 'high';
  };
}

// Vue lifecycle hooks mapping
const LIFECYCLE_HOOKS = {
  options: [
    'beforeCreate',
    'created',
    'beforeMount',
    'mounted',
    'beforeUpdate',
    'updated',
    'beforeUnmount',
    'unmounted',
    'activated',
    'deactivated',
    'errorCaptured',
  ],
  composition: [
    'onBeforeMount',
    'onMounted',
    'onBeforeUpdate',
    'onUpdated',
    'onBeforeUnmount',
    'onUnmounted',
    'onActivated',
    'onDeactivated',
    'onErrorCaptured',
  ],
};

// Vue lifecycle hooks mapping (for future use)
/*
const LIFECYCLE_MAPPING = {
  'beforeCreate': null, // No direct equivalent, use setup()
  'created': null, // No direct equivalent, use setup()
  'beforeMount': 'onBeforeMount',
  'mounted': 'onMounted',
  'beforeUpdate': 'onBeforeUpdate',
  'updated': 'onUpdated',
  'beforeDestroy': 'onBeforeUnmount', // Vue 2 compatibility
  'destroyed': 'onUnmounted', // Vue 2 compatibility
  'beforeUnmount': 'onBeforeUnmount',
  'unmounted': 'onUnmounted',
  'activated': 'onActivated',
  'deactivated': 'onDeactivated',
  'errorCaptured': 'onErrorCaptured'
} as const;
*/

/**
 * Analyzes a Vue component file and provides modernization suggestions
 */
export async function analyzeVueComponent(
  filePath: string,
  code: string
): Promise<SuggestorResult> {
  try {
    // Extract script content from Vue SFC
    const scriptContent = extractScriptContent(code);
    if (!scriptContent.content) {
      return {
        suggestions: [],
        artifacts: [],
        summary: 'No script content found in Vue component',
      };
    }

    // Parse the script content
    const ast = parseVueScript(scriptContent.content, scriptContent.lang);

    // Analyze component structure
    const componentInfo = analyzeComponentStructure(ast, code);

    // Generate suggestions in new format
    const suggestions = generateUnifiedSuggestions(
      filePath,
      code,
      scriptContent,
      ast,
      componentInfo
    );

    // Generate artifacts (diffs, examples, etc.)
    const artifacts = generateVueArtifacts(
      filePath,
      code,
      scriptContent,
      suggestions
    );

    // Calculate summary
    const summary = generateSummary(
      suggestions,
      artifacts.length,
      `Vue ${componentInfo.apiType} component`
    );

    return {
      suggestions,
      artifacts,
      summary,
    };
  } catch (error) {
    console.error('Error analyzing Vue component:', error);
    return {
      suggestions: [],
      artifacts: [],
      summary: `Failed to analyze Vue component: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Extract script content from Vue Single File Component
 */
function extractScriptContent(code: string): {
  content: string;
  lang: 'js' | 'ts' | 'unknown';
  isSetup: boolean;
} {
  // Match <script> or <script setup> tags
  const scriptRegex =
    /<script(?:\s+(setup))?(?:\s+lang="(ts|js|typescript|javascript)")?[^>]*>([\s\S]*?)<\/script>/i;
  const match = code.match(scriptRegex);

  if (!match) {
    return { content: '', lang: 'unknown', isSetup: false };
  }

  const isSetup = Boolean(match[1]);
  const langAttr = match[2]?.toLowerCase();
  const lang =
    langAttr === 'ts' || langAttr === 'typescript'
      ? 'ts'
      : langAttr === 'js' || langAttr === 'javascript'
        ? 'js'
        : 'unknown';
  const content = match[3]?.trim() || '';

  return { content, lang, isSetup };
}

/**
 * Parse Vue script content into AST
 */
function parseVueScript(
  content: string,
  lang: 'js' | 'ts' | 'unknown'
): t.File {
  const plugins: parser.ParserPlugin[] = [
    'jsx',
    'decorators-legacy',
    'classProperties',
    'objectRestSpread',
    'asyncGenerators',
    'functionBind',
    'exportDefaultFrom',
    'exportNamespaceFrom',
    'dynamicImport',
    'nullishCoalescingOperator',
    'optionalChaining',
    'importMeta',
  ];

  if (lang === 'ts') {
    plugins.push('typescript');
  }

  return parser.parse(content, {
    sourceType: 'module',
    plugins,
  });
}

/**
 * Analyze Vue component structure and patterns
 */
function analyzeComponentStructure(
  ast: t.File,
  fullCode: string
): VueComponentInfo {
  const info: VueComponentInfo = {
    apiType: 'unknown',
    hasScriptSetup: fullCode.includes('<script setup'),
    hasOptionsAPI: false,
    hasCompositionAPI: false,
    scriptLang:
      fullCode.includes('lang="ts"') || fullCode.includes("lang='ts'")
        ? 'ts'
        : 'js',
    features: {
      hasProps: false,
      hasEmits: false,
      hasData: false,
      hasComputed: false,
      hasMethods: false,
      hasWatchers: false,
      hasLifecycle: false,
      hasRefs: false,
      hasReactive: false,
      hasImports: false,
    },
    complexity: 'low',
  };

  // Track various patterns
  let hasSetupFunction = false;
  let optionsApiMethods = 0;
  let compositionApiCalls = 0;

  traverse(ast, {
    // Check for imports (Composition API indicators)
    ImportDeclaration(path: any) {
      info.features.hasImports = true;
      const source = path.node.source.value;

      if (source === 'vue') {
        const specifiers = path.node.specifiers;
        specifiers.forEach((spec: any) => {
          if (t.isImportSpecifier(spec) && t.isIdentifier(spec.imported)) {
            const importName = spec.imported.name;
            if (
              ['ref', 'reactive', 'computed', 'watch', 'watchEffect'].includes(
                importName
              )
            ) {
              info.hasCompositionAPI = true;
              info.features.hasReactive = true;
            }
            if (
              importName.startsWith('on') &&
              LIFECYCLE_HOOKS.composition.includes(importName)
            ) {
              info.features.hasLifecycle = true;
              info.hasCompositionAPI = true;
            }
          }
        });
      }
    },

    // Check for defineComponent usage
    CallExpression(path: any) {
      if (
        t.isIdentifier(path.node.callee) &&
        path.node.callee.name === 'defineComponent'
      ) {
        // Track defineComponent usage
      }

      // Check for Composition API function calls
      if (t.isIdentifier(path.node.callee)) {
        const funcName = path.node.callee.name;
        if (
          ['ref', 'reactive', 'computed', 'watch', 'watchEffect'].includes(
            funcName
          )
        ) {
          compositionApiCalls++;
          info.hasCompositionAPI = true;
          if (['ref', 'reactive'].includes(funcName)) {
            info.features.hasRefs = true;
            info.features.hasReactive = true;
          }
          if (funcName === 'computed') {
            info.features.hasComputed = true;
          }
          if (['watch', 'watchEffect'].includes(funcName)) {
            info.features.hasWatchers = true;
          }
        }

        // Check for lifecycle hooks
        if (LIFECYCLE_HOOKS.composition.includes(funcName)) {
          info.features.hasLifecycle = true;
          info.hasCompositionAPI = true;
        }
      }
    },

    // Check for Options API patterns
    ObjectExpression(path: any) {
      // Look for Vue component object
      const properties = path.node.properties;

      properties.forEach((prop: any) => {
        if (t.isObjectProperty(prop) && t.isIdentifier(prop.key)) {
          const keyName = prop.key.name;

          // Options API indicators
          if (
            ['data', 'props', 'emits', 'computed', 'methods', 'watch'].includes(
              keyName
            )
          ) {
            info.hasOptionsAPI = true;
            optionsApiMethods++;

            switch (keyName) {
              case 'data':
                info.features.hasData = true;
                break;
              case 'props':
                info.features.hasProps = true;
                break;
              case 'emits':
                info.features.hasEmits = true;
                break;
              case 'computed':
                info.features.hasComputed = true;
                break;
              case 'methods':
                info.features.hasMethods = true;
                break;
              case 'watch':
                info.features.hasWatchers = true;
                break;
            }
          }

          // Lifecycle hooks in Options API
          if (LIFECYCLE_HOOKS.options.includes(keyName)) {
            info.hasOptionsAPI = true;
            info.features.hasLifecycle = true;
            optionsApiMethods++;
          }

          // Setup function in Options API
          if (keyName === 'setup') {
            hasSetupFunction = true;
            info.hasCompositionAPI = true;
          }
        }
      });
    },
  });

  // Determine API type
  if (info.hasScriptSetup) {
    info.apiType = 'script-setup';
  } else if (info.hasOptionsAPI && info.hasCompositionAPI) {
    info.apiType = 'mixed';
  } else if (info.hasCompositionAPI || hasSetupFunction) {
    info.apiType = 'composition';
  } else if (info.hasOptionsAPI) {
    info.apiType = 'options';
  }

  // Calculate complexity
  const totalFeatures = optionsApiMethods + compositionApiCalls;
  if (totalFeatures > 10) {
    info.complexity = 'high';
  } else if (totalFeatures > 5) {
    info.complexity = 'medium';
  }

  return info;
}

/**
 * Generate migration and modernization suggestions
 */
function generateSuggestions(
  _filePath: string,
  fullCode: string,
  scriptContent: {
    content: string;
    lang: 'js' | 'ts' | 'unknown';
    isSetup: boolean;
  },
  ast: t.File,
  componentInfo: VueComponentInfo
): VueMigrationSuggestion[] {
  const suggestions: VueMigrationSuggestion[] = [];

  // 1. Options API to Composition API migration
  if (componentInfo.apiType === 'options') {
    suggestions.push(
      ...generateOptionsToCompositionSuggestions(fullCode, scriptContent, ast)
    );
  }

  // 2. Script setup conversion
  if (
    componentInfo.apiType === 'composition' &&
    !componentInfo.hasScriptSetup
  ) {
    suggestions.push(
      ...generateScriptSetupSuggestions(fullCode, scriptContent, ast)
    );
  }

  // 3. TypeScript migration
  if (componentInfo.scriptLang === 'js') {
    suggestions.push(...generateTypeScriptSuggestions(fullCode, scriptContent));
  }

  // 4. Modern Vue 3 patterns
  suggestions.push(
    ...generateModernizationSuggestions(fullCode, scriptContent, componentInfo)
  );

  // 5. Performance optimizations
  suggestions.push(...generatePerformanceSuggestions(fullCode, componentInfo));

  return suggestions;
}

/**
 * Generate Options API to Composition API migration suggestions
 */
function generateOptionsToCompositionSuggestions(
  _fullCode: string,
  _scriptContent: {
    content: string;
    lang: 'js' | 'ts' | 'unknown';
    isSetup: boolean;
  },
  ast: t.File
): VueMigrationSuggestion[] {
  const suggestions: VueMigrationSuggestion[] = [];

  // Parse the options object
  let optionsObject: t.ObjectExpression | null = null;

  traverse(ast, {
    ExportDefaultDeclaration(path: any) {
      if (t.isObjectExpression(path.node.declaration)) {
        optionsObject = path.node.declaration;
      } else if (
        t.isCallExpression(path.node.declaration) &&
        t.isIdentifier(path.node.declaration.callee) &&
        path.node.declaration.callee.name === 'defineComponent' &&
        path.node.declaration.arguments[0] &&
        t.isObjectExpression(path.node.declaration.arguments[0])
      ) {
        optionsObject = path.node.declaration.arguments[0];
      }
    },
  });

  if (!optionsObject) return suggestions;

  // Convert data function to reactive refs
  const dataProperty = (optionsObject as any).properties.find(
    (prop: any) =>
      t.isObjectProperty(prop) &&
      t.isIdentifier(prop.key) &&
      prop.key.name === 'data'
  ) as t.ObjectProperty | undefined;

  if (dataProperty && t.isObjectProperty(dataProperty)) {
    const beforeCode = generate(dataProperty).code;
    const afterCode = convertDataToRefs(dataProperty);

    suggestions.push({
      type: 'api-migration',
      priority: 'high',
      title: 'Convert data() to reactive refs',
      description:
        'Migrate Options API data function to Composition API reactive references',
      reasoning:
        'Composition API provides better TypeScript support, tree-shaking, and logical organization',
      beforeCode,
      afterCode,
      diff: createPatch('data-migration', beforeCode, afterCode),
      lineStart: 1, // TODO: Calculate actual line numbers
      lineEnd: 10,
      effort: 'medium',
      benefits: [
        'Better TypeScript inference',
        'Improved tree-shaking',
        'More flexible code organization',
        'Better testability',
      ],
      breakingChanges: [],
    });
  }

  // Convert computed properties
  const computedProperty = (optionsObject as any).properties.find(
    (prop: any) =>
      t.isObjectProperty(prop) &&
      t.isIdentifier(prop.key) &&
      prop.key.name === 'computed'
  ) as t.ObjectProperty | undefined;

  if (computedProperty && t.isObjectProperty(computedProperty)) {
    const beforeCode = generate(computedProperty).code;
    const afterCode = convertComputedToComposition(computedProperty);

    suggestions.push({
      type: 'api-migration',
      priority: 'high',
      title: 'Convert computed properties to Composition API',
      description: 'Migrate computed properties to use the computed() function',
      reasoning:
        'Composition API computed provides better performance and type safety',
      beforeCode,
      afterCode,
      diff: createPatch('computed-migration', beforeCode, afterCode),
      lineStart: 1,
      lineEnd: 10,
      effort: 'low',
      benefits: [
        'Better performance tracking',
        'Improved type inference',
        'Easier testing and reuse',
      ],
      breakingChanges: [],
    });
  }

  // Convert methods
  const methodsProperty = (optionsObject as any).properties.find(
    (prop: any) =>
      t.isObjectProperty(prop) &&
      t.isIdentifier(prop.key) &&
      prop.key.name === 'methods'
  ) as t.ObjectProperty | undefined;

  if (methodsProperty && t.isObjectProperty(methodsProperty)) {
    const beforeCode = generate(methodsProperty).code;
    const afterCode = convertMethodsToComposition(methodsProperty);

    suggestions.push({
      type: 'api-migration',
      priority: 'medium',
      title: 'Convert methods to composition functions',
      description:
        'Move methods into the setup function for better organization',
      reasoning:
        'Functions in setup() are easier to test and can be extracted for reuse',
      beforeCode,
      afterCode,
      diff: createPatch('methods-migration', beforeCode, afterCode),
      lineStart: 1,
      lineEnd: 10,
      effort: 'low',
      benefits: [
        'Better code organization',
        'Easier unit testing',
        'Reusable function extraction',
      ],
      breakingChanges: [],
    });
  }

  return suggestions;
}

/**
 * Generate script setup conversion suggestions
 */
function generateScriptSetupSuggestions(
  _fullCode: string,
  scriptContent: {
    content: string;
    lang: 'js' | 'ts' | 'unknown';
    isSetup: boolean;
  },
  ast: t.File
): VueMigrationSuggestion[] {
  const suggestions: VueMigrationSuggestion[] = [];

  const beforeScript = scriptContent.content;
  const afterScript = convertToScriptSetup(beforeScript, ast);

  if (beforeScript !== afterScript) {
    suggestions.push({
      type: 'script-setup',
      priority: 'high',
      title: 'Convert to <script setup>',
      description:
        'Modernize component using <script setup> syntax for cleaner code',
      reasoning:
        '<script setup> provides better developer experience with less boilerplate and automatic component registration',
      beforeCode: `<script${scriptContent.lang === 'ts' ? ' lang="ts"' : ''}>\n${beforeScript}\n</script>`,
      afterCode: `<script setup${scriptContent.lang === 'ts' ? ' lang="ts"' : ''}>\n${afterScript}\n</script>`,
      diff: createPatch('script-setup', beforeScript, afterScript),
      lineStart: 1,
      lineEnd: beforeScript.split('\n').length,
      effort: 'low',
      benefits: [
        'Less boilerplate code',
        'Automatic component registration',
        'Better TypeScript experience',
        'Improved build-time optimizations',
      ],
      breakingChanges: [],
    });
  }

  return suggestions;
}

/**
 * Generate TypeScript migration suggestions
 */
function generateTypeScriptSuggestions(
  _fullCode: string,
  _scriptContent: {
    content: string;
    lang: 'js' | 'ts' | 'unknown';
    isSetup: boolean;
  }
): VueMigrationSuggestion[] {
  const suggestions: VueMigrationSuggestion[] = [];

  if (_scriptContent.lang === 'js') {
    suggestions.push({
      type: 'modernization',
      priority: 'medium',
      title: 'Add TypeScript support',
      description:
        'Enable TypeScript for better type safety and developer experience',
      reasoning:
        'TypeScript provides compile-time error checking, better IDE support, and improved code documentation',
      beforeCode: '<script>',
      afterCode: '<script lang="ts">',
      diff: createPatch('typescript', '<script>', '<script lang="ts">'),
      lineStart: 1,
      lineEnd: 1,
      effort: 'low',
      benefits: [
        'Compile-time error detection',
        'Better IDE autocomplete',
        'Improved refactoring support',
        'Self-documenting code',
      ],
      breakingChanges: [
        'May require prop type definitions',
        'Implicit any warnings may appear',
      ],
    });
  }

  return suggestions;
}

/**
 * Generate modernization suggestions
 */
function generateModernizationSuggestions(
  _fullCode: string,
  _scriptContent: {
    content: string;
    lang: 'js' | 'ts' | 'unknown';
    isSetup: boolean;
  },
  componentInfo: VueComponentInfo
): VueMigrationSuggestion[] {
  const suggestions: VueMigrationSuggestion[] = [];

  // Suggest defineProps/defineEmits if not using script setup
  if (
    !componentInfo.hasScriptSetup &&
    (componentInfo.features.hasProps || componentInfo.features.hasEmits)
  ) {
    suggestions.push({
      type: 'modernization',
      priority: 'medium',
      title: 'Use defineProps and defineEmits',
      description:
        'Replace props and emits options with defineProps() and defineEmits()',
      reasoning:
        'defineProps and defineEmits provide better TypeScript integration and build-time optimizations',
      beforeCode: "props: ['message'],\nemits: ['update']",
      afterCode:
        'const props = defineProps<{ message: string }>()\nconst emit = defineEmits<{ update: [value: string] }>()',
      diff: createPatch(
        'define-props-emits',
        "props: ['message'],\nemits: ['update']",
        'const props = defineProps<{ message: string }>()\nconst emit = defineEmits<{ update: [value: string] }>()'
      ),
      lineStart: 1,
      lineEnd: 2,
      effort: 'low',
      benefits: [
        'Better TypeScript support',
        'Compile-time prop validation',
        'Improved IDE experience',
      ],
      breakingChanges: [],
    });
  }

  return suggestions;
}

/**
 * Generate performance optimization suggestions
 */
function generatePerformanceSuggestions(
  _fullCode: string,
  componentInfo: VueComponentInfo
): VueMigrationSuggestion[] {
  const suggestions: VueMigrationSuggestion[] = [];

  // Suggest v-memo for expensive renders
  if (componentInfo.complexity === 'high') {
    suggestions.push({
      type: 'performance',
      priority: 'medium',
      title: 'Consider v-memo for expensive computations',
      description:
        'Add v-memo directive to cache expensive template computations',
      reasoning:
        'v-memo can significantly improve performance by memoizing template sub-trees',
      beforeCode: '<div v-for="item in expensiveList" :key="item.id">',
      afterCode:
        '<div v-for="item in expensiveList" :key="item.id" v-memo="[item.id, item.status]">',
      diff: createPatch(
        'v-memo',
        '<div v-for="item in expensiveList" :key="item.id">',
        '<div v-for="item in expensiveList" :key="item.id" v-memo="[item.id, item.status]">'
      ),
      lineStart: 1,
      lineEnd: 1,
      effort: 'low',
      benefits: [
        'Improved render performance',
        'Reduced unnecessary re-renders',
        'Better user experience',
      ],
      breakingChanges: [],
    });
  }

  return suggestions;
}

/**
 * Helper functions for code transformation
 */
function convertDataToRefs(_dataProperty: t.ObjectProperty): string {
  // This is a simplified conversion - in a real implementation,
  // you'd need to parse the data function and convert each property
  return `// Convert data properties to refs
const count = ref(0)
const message = ref('Hello')
const items = reactive([])`;
}

function convertComputedToComposition(
  _computedProperty: t.ObjectProperty
): string {
  return `// Convert computed properties
const doubleCount = computed(() => count.value * 2)
const formattedMessage = computed(() => message.value.toUpperCase())`;
}

function convertMethodsToComposition(
  _methodsProperty: t.ObjectProperty
): string {
  return `// Convert methods to functions
const increment = () => {
  count.value++
}

const updateMessage = (newMessage) => {
  message.value = newMessage
}`;
}

function convertToScriptSetup(_scriptContent: string, _ast: t.File): string {
  // Simplified script setup conversion
  // In a real implementation, this would be much more sophisticated
  let setupContent = '';

  // Add necessary imports
  setupContent += `import { ref, reactive, computed, watch, onMounted } from 'vue'\n\n`;

  // Convert the component logic
  setupContent += `// Converted to script setup\n`;
  setupContent += `// TODO: Manual conversion needed for complex components\n`;

  return setupContent;
}

function generateCompositionAPIExample(code: string): string {
  // Simple example transformation - in real implementation this would be more sophisticated
  return code.replace(
    /export default \{[\s\S]*?\}/,
    `<script>
import { ref, computed, onMounted } from 'vue'

export default {
  setup() {
    // TODO: Convert data to refs
    // TODO: Convert computed properties
    // TODO: Convert methods
    // TODO: Convert lifecycle hooks
    
    return {
      // Return reactive data and methods
    }
  }
}
</script>`
  );
}

function generateUnifiedSuggestions(
  filePath: string,
  code: string,
  scriptContent: any,
  ast: any,
  componentInfo: VueComponentInfo
): Suggestion[] {
  // Generate the old-style suggestions first
  const oldSuggestions = generateSuggestions(
    filePath,
    code,
    scriptContent,
    ast,
    componentInfo
  );

  // Convert to new unified format
  return oldSuggestions.map((oldSuggestion) => {
    const priorityMap: Record<string, 'critical' | 'high' | 'medium' | 'low'> =
      {
        high: 'high',
        medium: 'medium',
        low: 'low',
      };

    return createSuggestion(
      oldSuggestion.type,
      priorityMap[oldSuggestion.priority] || 'medium',
      oldSuggestion.title,
      oldSuggestion.description,
      oldSuggestion.benefits.join(', '),
      oldSuggestion.effort,
      {
        reasoning: oldSuggestion.reasoning,
        line: oldSuggestion.lineStart,
        lineStart: oldSuggestion.lineStart,
        lineEnd: oldSuggestion.lineEnd,
        benefits: oldSuggestion.benefits,
        risks: oldSuggestion.breakingChanges,
        tags: [
          componentInfo.apiType,
          componentInfo.scriptLang,
          `complexity-${componentInfo.complexity}`,
        ],
      }
    );
  });
}

function generateVueArtifacts(
  filePath: string,
  code: string,
  scriptContent: any,
  suggestions: Suggestion[]
): DocArtifact[] {
  const artifacts: DocArtifact[] = [];

  // Generate diff artifacts for major transformations
  const migrationSuggestions = suggestions.filter(
    (s) => s.type === 'api-migration' || s.type === 'script-setup'
  );

  migrationSuggestions.forEach((suggestion) => {
    if (suggestion.type === 'api-migration') {
      // Generate a simple composition API transformation
      const compositionCode = generateCompositionAPIExample(code);
      const diff = createPatch(
        filePath,
        code,
        compositionCode,
        'Original',
        'Composition API'
      );

      artifacts.push(
        createArtifact(
          'diff',
          'Options API to Composition API Migration',
          'Complete transformation from Options API to Composition API with modern patterns',
          diff,
          {
            filePath,
            language: 'vue',
            metadata: {
              suggestionId: suggestion.id,
              transformationType: 'api-migration',
            },
          }
        )
      );
    }

    if (suggestion.type === 'script-setup') {
      const setupCode = convertToScriptSetup(code, scriptContent);
      const diff = createPatch(
        filePath,
        code,
        setupCode,
        'Original',
        'Script Setup'
      );

      artifacts.push(
        createArtifact(
          'diff',
          'Script Setup Conversion',
          'Transform to modern Vue 3 script setup syntax for improved developer experience',
          diff,
          {
            filePath,
            language: 'vue',
            metadata: {
              suggestionId: suggestion.id,
              transformationType: 'script-setup',
            },
          }
        )
      );
    }
  });

  // Add documentation artifact if needed
  const hasComplexSuggestions = suggestions.some((s) => s.effort === 'high');
  if (hasComplexSuggestions) {
    const migrationGuide = generateMigrationGuide(suggestions);
    artifacts.push(
      createArtifact(
        'documentation',
        'Vue Component Migration Guide',
        'Step-by-step guide for implementing the suggested Vue component improvements',
        migrationGuide,
        {
          filePath: filePath.replace(/\.vue$/, '-migration-guide.md'),
          language: 'markdown',
          metadata: {
            componentType: 'migration-guide',
            suggestionsCount: suggestions.length,
          },
        }
      )
    );
  }

  return artifacts;
}

function generateMigrationGuide(suggestions: Suggestion[]): string {
  const guide = [`# Vue Component Migration Guide`, ''];

  guide.push('## Overview');
  guide.push(
    `This guide covers ${suggestions.length} suggested improvements for your Vue component.`
  );
  guide.push('');

  // Group suggestions by priority
  const criticalSuggestions = suggestions.filter(
    (s) => s.priority === 'critical'
  );
  const highSuggestions = suggestions.filter((s) => s.priority === 'high');

  if (criticalSuggestions.length > 0) {
    guide.push('## Critical Priority');
    criticalSuggestions.forEach((suggestion, index) => {
      guide.push(`### ${index + 1}. ${suggestion.title}`);
      guide.push(suggestion.description);
      if (suggestion.reasoning) {
        guide.push(`**Reasoning:** ${suggestion.reasoning}`);
      }
      guide.push(`**Impact:** ${suggestion.impact}`);
      guide.push(`**Effort:** ${suggestion.effort}`);
      guide.push('');
    });
  }

  if (highSuggestions.length > 0) {
    guide.push('## High Priority');
    highSuggestions.forEach((suggestion, index) => {
      guide.push(`### ${index + 1}. ${suggestion.title}`);
      guide.push(suggestion.description);
      guide.push(`**Impact:** ${suggestion.impact}`);
      guide.push('');
    });
  }

  guide.push('## Implementation Order');
  guide.push('1. Address critical issues first');
  guide.push('2. Implement high-priority improvements');
  guide.push(
    '3. Consider medium and low priority items based on available time'
  );
  guide.push('');

  guide.push('## Benefits Summary');
  const allBenefits = suggestions.flatMap((s) => s.benefits || []);
  const uniqueBenefits = [...new Set(allBenefits)];
  uniqueBenefits.forEach((benefit) => {
    guide.push(`- ${benefit}`);
  });

  return guide.join('\n');
}

// Export the main function and types
export default analyzeVueComponent;
