<template>
  <div class="border border-gray-200 rounded-lg overflow-hidden">
    <!-- Header -->
    <div class="bg-gray-50 px-4 py-2 border-b border-gray-200">
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-2">
          <svg
            class="w-4 h-4 text-gray-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
            />
          </svg>
          <span class="text-sm font-medium text-gray-700">{{ filePath }}</span>
          <span class="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded">
            {{ language }}
          </span>
        </div>
        <div class="flex items-center space-x-2">
          <button
            @click="viewMode = 'side-by-side'"
            :class="
              viewMode === 'side-by-side'
                ? 'bg-white shadow-sm'
                : 'bg-transparent'
            "
            class="px-2 py-1 text-xs border border-gray-300 rounded-l hover:bg-gray-50"
          >
            Side by Side
          </button>
          <button
            @click="viewMode = 'unified'"
            :class="
              viewMode === 'unified' ? 'bg-white shadow-sm' : 'bg-transparent'
            "
            class="px-2 py-1 text-xs border border-gray-300 rounded-r hover:bg-gray-50"
          >
            Unified
          </button>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="relative">
      <!-- Diff2HTML Unified View -->
      <div
        v-if="viewMode === 'unified'"
        ref="unifiedDiffContainer"
        class="diff2html-container"
        v-html="unifiedDiffHtml"
      ></div>

      <!-- Side by Side View -->
      <div v-else class="grid grid-cols-2">
        <!-- Original Code -->
        <div class="border-r border-gray-200">
          <div class="bg-red-50 px-4 py-2 border-b border-gray-200">
            <span class="text-sm font-medium text-red-800 flex items-center">
              <svg class="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fill-rule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clip-rule="evenodd"
                />
              </svg>
              Original
            </span>
          </div>
          <div class="bg-white">
            <pre
              class="text-sm p-4 overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed"
            ><code v-html="highlightedOriginal"></code></pre>
          </div>
        </div>

        <!-- Suggested Code -->
        <div>
          <div class="bg-green-50 px-4 py-2 border-b border-gray-200">
            <span class="text-sm font-medium text-green-800 flex items-center">
              <svg class="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fill-rule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clip-rule="evenodd"
                />
              </svg>
              Suggested
            </span>
          </div>
          <div class="bg-white">
            <pre
              class="text-sm p-4 overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed"
            ><code v-html="highlightedSuggested"></code></pre>
          </div>
        </div>
      </div>

      <!-- No Changes Message -->
      <div v-if="!original && !suggested" class="p-8 text-center text-gray-500">
        <svg
          class="w-12 h-12 mx-auto mb-4 text-gray-400"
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
        <p>No code changes available</p>
      </div>
    </div>

    <!-- Statistics -->
    <div v-if="diffStats" class="bg-gray-50 px-4 py-2 border-t border-gray-200">
      <div class="flex items-center justify-between text-xs text-gray-600">
        <div class="flex items-center space-x-4">
          <span class="flex items-center">
            <span class="w-3 h-3 bg-green-500 rounded-full mr-1"></span>
            +{{ diffStats.added }} lines
          </span>
          <span class="flex items-center">
            <span class="w-3 h-3 bg-red-500 rounded-full mr-1"></span>
            -{{ diffStats.removed }} lines
          </span>
        </div>
        <span>{{ diffStats.changed }} changes</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import * as Diff2Html from "diff2html";
import Prism from "prismjs";

// Import Prism language components - use the proper import syntax
import "prismjs/components/prism-javascript.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-python.js";
import "prismjs/components/prism-java.js";
import "prismjs/components/prism-css.js";
import "prismjs/components/prism-markup.js"; // For HTML
import "prismjs/components/prism-json.js";
import "prismjs/components/prism-yaml.js";
import "prismjs/components/prism-sql.js";
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-powershell.js";

// Import diff2html CSS
import "diff2html/bundles/css/diff2html.min.css";

// Props
interface Props {
  original: string;
  suggested: string;
  filePath: string;
  language?: string;
}

const props = withDefaults(defineProps<Props>(), {
  language: "text",
});

// State
const viewMode = ref<"side-by-side" | "unified">("side-by-side");
const unifiedDiffContainer = ref<HTMLElement>();

// Computed properties
const unifiedDiffHtml = computed(() => {
  if (!props.original && !props.suggested) return "";

  // Create a unified diff string
  const diffString = createUnifiedDiffString();

  // Generate HTML using diff2html
  return Diff2Html.html(diffString, {
    drawFileList: false,
    matching: "lines" as const,
    outputFormat: "line-by-line" as const,
    renderNothingWhenEmpty: false,
  });
});

const highlightedOriginal = computed(() => {
  return highlightCode(props.original, props.language);
});

const highlightedSuggested = computed(() => {
  return highlightCode(props.suggested, props.language);
});

const diffStats = computed(() => {
  if (!props.original && !props.suggested) return null;

  const originalLines = props.original.split("\n").length;
  const suggestedLines = props.suggested.split("\n").length;

  const added = Math.max(0, suggestedLines - originalLines);
  const removed = Math.max(0, originalLines - suggestedLines);
  const changed = added + removed;

  return { added, removed, changed };
});

// Methods
function createUnifiedDiffString(): string {
  const originalLines = props.original.split("\n");
  const suggestedLines = props.suggested.split("\n");

  let diffString = `--- a/${props.filePath}\n`;
  diffString += `+++ b/${props.filePath}\n`;
  diffString += `@@ -1,${originalLines.length} +1,${suggestedLines.length} @@\n`;

  // Simple diff algorithm (can be enhanced)
  const maxLines = Math.max(originalLines.length, suggestedLines.length);

  for (let i = 0; i < maxLines; i++) {
    const oldLine = originalLines[i];
    const newLine = suggestedLines[i];

    if (oldLine === newLine) {
      if (oldLine !== undefined) {
        diffString += ` ${oldLine}\n`;
      }
    } else {
      if (oldLine !== undefined) {
        diffString += `-${oldLine}\n`;
      }
      if (newLine !== undefined) {
        diffString += `+${newLine}\n`;
      }
    }
  }

  return diffString;
}

function highlightCode(code: string, language: string): string {
  if (!code) return "";

  try {
    // Map common language aliases to Prism language identifiers
    const languageMap: Record<string, string> = {
      js: "javascript",
      ts: "typescript",
      jsx: "javascript",
      tsx: "typescript",
      py: "python",
      sh: "bash",
      ps1: "powershell",
      yml: "yaml",
      html: "markup",
    };

    const prismLanguage = languageMap[language] || language;

    // Check if the language is supported by Prism
    if (Prism.languages[prismLanguage]) {
      return Prism.highlight(
        code,
        Prism.languages[prismLanguage],
        prismLanguage
      );
    } else {
      // Fallback to basic HTML escaping if language is not supported
      return code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
  } catch (error) {
    console.warn("Error highlighting code:", error);
    // Fallback to HTML escaping
    return code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
}

// Watch for view mode changes to update diff display
watch(viewMode, () => {
  if (viewMode.value === "unified") {
    // Force re-render of unified diff
    // This ensures diff2html styling is properly applied
  }
});

onMounted(() => {
  // Apply custom styling to diff2html output
  if (unifiedDiffContainer.value) {
    // Override some diff2html styles to match our design
    const style = document.createElement("style");
    style.textContent = `
      .d2h-wrapper {
        font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', Consolas, 'Courier New', monospace;
        font-size: 0.875rem;
      }
      .d2h-file-header {
        display: none;
      }
      .d2h-diff-table {
        border: none;
      }
      .d2h-code-line {
        padding: 0.25rem 0.5rem;
      }
      .d2h-ins {
        background-color: #dcfce7;
        border-left: 4px solid #22c55e;
      }
      .d2h-del {
        background-color: #fef2f2;
        border-left: 4px solid #ef4444;
      }
      .d2h-cntx {
        background-color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }
});
</script>

<style scoped>
/* Prism.js syntax highlighting styles */
:deep(.token.comment),
:deep(.token.prolog),
:deep(.token.doctype),
:deep(.token.cdata) {
  color: #708090;
  font-style: italic;
}

:deep(.token.punctuation) {
  color: #999;
}

:deep(.token.property),
:deep(.token.tag),
:deep(.token.constant),
:deep(.token.symbol),
:deep(.token.deleted) {
  color: #f92672;
}

:deep(.token.boolean),
:deep(.token.number) {
  color: #ae81ff;
}

:deep(.token.selector),
:deep(.token.attr-name),
:deep(.token.string),
:deep(.token.char),
:deep(.token.builtin),
:deep(.token.inserted) {
  color: #a6e22e;
}

:deep(.token.operator),
:deep(.token.entity),
:deep(.token.url),
:deep(.language-css .token.string),
:deep(.style .token.string),
:deep(.token.variable) {
  color: #f8f8f2;
}

:deep(.token.atrule),
:deep(.token.attr-value),
:deep(.token.function),
:deep(.token.class-name) {
  color: #e6db74;
}

:deep(.token.keyword) {
  color: #66d9ef;
}

:deep(.token.regex),
:deep(.token.important) {
  color: #fd971f;
}

:deep(.token.important),
:deep(.token.bold) {
  font-weight: bold;
}

:deep(.token.italic) {
  font-style: italic;
}

/* Diff2HTML custom styling */
:deep(.diff2html-container) {
  font-family:
    "SF Mono", Monaco, "Cascadia Code", "Roboto Mono", Consolas, "Courier New",
    monospace;
  font-size: 0.875rem;
  border-radius: 0;
}

:deep(.d2h-wrapper) {
  border: none;
}

:deep(.d2h-file-header) {
  display: none;
}

:deep(.d2h-diff-table) {
  border: none;
  margin: 0;
}

:deep(.d2h-code-line) {
  padding: 0.25rem 0.75rem;
  line-height: 1.5;
}

:deep(.d2h-code-side-line) {
  padding: 0.25rem 0.75rem;
  line-height: 1.5;
}

:deep(.d2h-ins) {
  background-color: #dcfce7 !important;
  border-left: 4px solid #22c55e !important;
}

:deep(.d2h-del) {
  background-color: #fef2f2 !important;
  border-left: 4px solid #ef4444 !important;
}

:deep(.d2h-cntx) {
  background-color: #ffffff !important;
}

:deep(.d2h-code-line-prefix) {
  padding: 0 0.5rem;
  background-color: #f8fafc;
  border-right: 1px solid #e5e7eb;
  color: #6b7280;
  font-size: 0.75rem;
  text-align: right;
  user-select: none;
  width: 3rem;
}

:deep(.d2h-code-line-ctn) {
  padding-left: 0.75rem;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
