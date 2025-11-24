<template>
  <div
    class="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
    :class="priorityBorderClass"
  >
    <!-- Header -->
    <div class="flex items-start justify-between mb-4">
      <div class="flex items-start space-x-3">
        <!-- Priority Icon -->
        <div
          class="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
          :class="priorityIconClass"
        >
          <svg
            v-if="suggestion.priority === 'critical'"
            class="w-4 h-4"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fill-rule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clip-rule="evenodd"
            />
          </svg>
          <svg
            v-else-if="suggestion.priority === 'high'"
            class="w-4 h-4"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fill-rule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clip-rule="evenodd"
            />
          </svg>
          <svg
            v-else-if="suggestion.priority === 'medium'"
            class="w-4 h-4"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fill-rule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
              clip-rule="evenodd"
            />
          </svg>
          <svg v-else class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path
              fill-rule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clip-rule="evenodd"
            />
          </svg>
        </div>

        <!-- Title and Type -->
        <div class="flex-1 min-w-0">
          <div class="flex items-center space-x-2 mb-1">
            <h3 class="text-lg font-semibold text-gray-900 truncate">
              {{ suggestion.title }}
            </h3>
            <span
              class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
              :class="typeClass"
            >
              {{ suggestion.type }}
            </span>
          </div>
          <div class="flex items-center space-x-3 text-sm text-gray-500">
            <span class="flex items-center">
              <svg
                class="w-4 h-4 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              {{ suggestion.filePath }}
            </span>
            <span v-if="suggestion.lineNumber" class="flex items-center">
              <svg
                class="w-4 h-4 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14"
                />
              </svg>
              Line {{ suggestion.lineNumber }}
            </span>
          </div>
        </div>
      </div>

      <!-- Priority Badge -->
      <span
        class="px-2 py-1 text-xs font-medium rounded-full"
        :class="priorityBadgeClass"
      >
        {{ suggestion.priority.toUpperCase() }}
      </span>
    </div>

    <!-- Description -->
    <div class="mb-4">
      <p class="text-gray-700 leading-relaxed">{{ suggestion.description }}</p>
    </div>

    <!-- Code Diff (if available) -->
    <div
      v-if="suggestion.originalCode || suggestion.suggestedCode"
      class="mb-4"
    >
      <CodeDiff
        :original="suggestion.originalCode || ''"
        :suggested="suggestion.suggestedCode || ''"
        :filePath="suggestion.filePath"
        :language="getLanguageFromPath(suggestion.filePath)"
      />
    </div>

    <!-- Reasoning -->
    <div class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
      <h4 class="text-sm font-medium text-blue-900 mb-2 flex items-center">
        <svg class="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
          <path
            fill-rule="evenodd"
            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
            clip-rule="evenodd"
          />
        </svg>
        Reasoning
      </h4>
      <p class="text-sm text-blue-800">{{ suggestion.reasoning }}</p>
    </div>

    <!-- Tags and Confidence -->
    <div class="flex items-center justify-between">
      <div class="flex items-center space-x-2">
        <span v-if="suggestion.tags?.length" class="text-sm text-gray-500">
          Tags:
        </span>
        <div v-if="suggestion.tags?.length" class="flex flex-wrap gap-1">
          <span
            v-for="tag in suggestion.tags"
            :key="tag"
            class="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-md"
          >
            {{ tag }}
          </span>
        </div>
      </div>

      <div class="flex items-center space-x-4">
        <!-- Confidence Score -->
        <div class="flex items-center space-x-2">
          <span class="text-sm text-gray-500">Confidence:</span>
          <div class="flex items-center space-x-1">
            <div class="w-16 bg-gray-200 rounded-full h-2">
              <div
                class="h-2 rounded-full transition-all duration-300"
                :class="confidenceClass"
                :style="{ width: `${suggestion.confidence}%` }"
              ></div>
            </div>
            <span class="text-sm text-gray-600">
              {{ Math.round(suggestion.confidence) }}%
            </span>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex items-center space-x-2">
          <button
            v-if="suggestion.originalCode || suggestion.suggestedCode"
            @click="copyDiff"
            class="btn btn-outline btn-sm"
            :class="{ 'btn-success': copySuccess }"
          >
            <svg
              v-if="copySuccess"
              class="w-4 h-4 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M5 13l4 4L19 7"
              />
            </svg>
            <svg
              v-else
              class="w-4 h-4 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            {{ copySuccess ? "Copied!" : "Copy Diff" }}
          </button>
          <button
            @click="$emit('apply', suggestion)"
            class="btn btn-primary btn-sm"
            :disabled="!suggestion.suggestedCode"
          >
            <svg
              class="w-4 h-4 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M5 13l4 4L19 7"
              />
            </svg>
            Apply
          </button>
          <button
            @click="$emit('dismiss', suggestion)"
            class="btn btn-outline btn-sm"
          >
            <svg
              class="w-4 h-4 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { Suggestion } from "@/types";
import CodeDiff from "./CodeDiff.vue";

// Props
interface Props {
  suggestion: Suggestion;
}

const props = defineProps<Props>();

// Emits
defineEmits<{
  apply: [suggestion: Suggestion];
  dismiss: [suggestion: Suggestion];
}>();

// Reactive state
const copySuccess = ref(false);

// Computed properties
const priorityBorderClass = computed(() => {
  const classes = {
    critical: "border-l-4 border-l-red-500",
    high: "border-l-4 border-l-orange-500",
    medium: "border-l-4 border-l-yellow-500",
    low: "border-l-4 border-l-green-500",
  };
  return (
    classes[props.suggestion.priority as keyof typeof classes] || classes.low
  );
});

const priorityIconClass = computed(() => {
  const classes = {
    critical: "bg-red-100 text-red-600",
    high: "bg-orange-100 text-orange-600",
    medium: "bg-yellow-100 text-yellow-600",
    low: "bg-green-100 text-green-600",
  };
  return (
    classes[props.suggestion.priority as keyof typeof classes] || classes.low
  );
});

const priorityBadgeClass = computed(() => {
  const classes = {
    critical: "bg-red-100 text-red-800",
    high: "bg-orange-100 text-orange-800",
    medium: "bg-yellow-100 text-yellow-800",
    low: "bg-green-100 text-green-800",
  };
  return (
    classes[props.suggestion.priority as keyof typeof classes] || classes.low
  );
});

const typeClass = computed(() => {
  const classes = {
    refactor: "bg-blue-100 text-blue-800",
    documentation: "bg-green-100 text-green-800",
    performance: "bg-purple-100 text-purple-800",
    security: "bg-red-100 text-red-800",
  };
  return (
    classes[props.suggestion.type as keyof typeof classes] || classes.refactor
  );
});

const confidenceClass = computed(() => {
  const confidence = props.suggestion.confidence;
  if (confidence >= 80) return "bg-green-500";
  if (confidence >= 60) return "bg-yellow-500";
  if (confidence >= 40) return "bg-orange-500";
  return "bg-red-500";
});

// Methods
function getLanguageFromPath(filePath: string): string {
  const extension = filePath.split(".").pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    js: "javascript",
    ts: "typescript",
    jsx: "javascript",
    tsx: "typescript",
    vue: "vue",
    py: "python",
    java: "java",
    cpp: "cpp",
    c: "c",
    cs: "csharp",
    php: "php",
    rb: "ruby",
    go: "go",
    rs: "rust",
    swift: "swift",
    kt: "kotlin",
    scala: "scala",
    html: "html",
    css: "css",
    scss: "scss",
    less: "less",
    json: "json",
    xml: "xml",
    yaml: "yaml",
    yml: "yaml",
    md: "markdown",
    sh: "bash",
    ps1: "powershell",
    sql: "sql",
  };
  return languageMap[extension || ""] || "text";
}

async function copyDiff() {
  try {
    const diffContent = createDiffContent();
    await navigator.clipboard.writeText(diffContent);
    copySuccess.value = true;
    setTimeout(() => {
      copySuccess.value = false;
    }, 2000);
  } catch (error) {
    console.error("Failed to copy diff:", error);
    // Fallback for older browsers
    const textArea = document.createElement("textarea");
    textArea.value = createDiffContent();
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand("copy");
      copySuccess.value = true;
      setTimeout(() => {
        copySuccess.value = false;
      }, 2000);
    } catch (fallbackError) {
      console.error("Fallback copy failed:", fallbackError);
    }
    document.body.removeChild(textArea);
  }
}

function createDiffContent(): string {
  const { suggestion } = props;
  let diffContent = `# ${suggestion.title}\n`;
  diffContent += `**File:** ${suggestion.filePath}\n`;
  if (suggestion.lineNumber) {
    diffContent += `**Line:** ${suggestion.lineNumber}\n`;
  }
  diffContent += `**Type:** ${suggestion.type}\n`;
  diffContent += `**Priority:** ${suggestion.priority}\n\n`;
  diffContent += `## Description\n${suggestion.description}\n\n`;
  diffContent += `## Reasoning\n${suggestion.reasoning}\n\n`;

  if (suggestion.originalCode && suggestion.suggestedCode) {
    diffContent += `## Code Changes\n\n`;
    diffContent += `### Before\n\`\`\`${getLanguageFromPath(suggestion.filePath)}\n${suggestion.originalCode}\n\`\`\`\n\n`;
    diffContent += `### After\n\`\`\`${getLanguageFromPath(suggestion.filePath)}\n${suggestion.suggestedCode}\n\`\`\`\n`;
  } else if (suggestion.suggestedCode) {
    diffContent += `## Suggested Code\n\`\`\`${getLanguageFromPath(suggestion.filePath)}\n${suggestion.suggestedCode}\n\`\`\`\n`;
  }

  return diffContent;
}
</script>

<style scoped>
.btn-success {
  background-color: #dcfce7;
  color: #166534;
  border-color: #bbf7d0;
}

.btn-success:hover {
  background-color: #bbf7d0;
  border-color: #86efac;
}
</style>
