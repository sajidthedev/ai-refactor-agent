# CodeDiff Component

An enhanced Vue 3 component for rendering unified diffs with professional syntax highlighting using
diff2html and PrismJS.

## Features

- ✅ **Professional Diff Rendering**: Uses diff2html for accurate, GitHub-style diff display
- ✅ **Syntax Highlighting**: Powered by PrismJS with support for 12+ programming languages
- ✅ **Dual View Modes**: Side-by-side and unified diff views
- ✅ **Language Detection**: Automatic language detection from file extensions
- ✅ **Professional Styling**: Clean, modern design that matches the application theme
- ✅ **Statistics Display**: Shows added/removed lines and change counts
- ✅ **Responsive Design**: Works seamlessly across desktop and mobile devices

## Supported Languages

- JavaScript/TypeScript (.js, .ts, .jsx, .tsx)
- Python (.py)
- Java (.java)
- CSS (.css)
- HTML (.html, .htm)
- JSON (.json)
- YAML (.yaml, .yml)
- SQL (.sql)
- Bash (.sh)
- PowerShell (.ps1)
- And more via PrismJS

## Usage

```vue
<template>
  <CodeDiff
    :original="originalCode"
    :suggested="suggestedCode"
    :filePath="filePath"
    :language="language"
  />
</template>

<script setup lang="ts">
import CodeDiff from '@/components/CodeDiff.vue';

const originalCode = `function calculate(a, b) {
  return a + b;
}`;

const suggestedCode = `function calculate(a: number, b: number): number {
  return a + b;
}`;

const filePath = 'src/utils/math.ts';
const language = 'typescript';
</script>
```

## Props

| Prop        | Type     | Required | Default  | Description                                      |
| ----------- | -------- | -------- | -------- | ------------------------------------------------ |
| `original`  | `string` | Yes      | -        | The original code before changes                 |
| `suggested` | `string` | Yes      | -        | The suggested code after changes                 |
| `filePath`  | `string` | Yes      | -        | The file path for context and language detection |
| `language`  | `string` | No       | `"text"` | Programming language for syntax highlighting     |

## View Modes

### Side-by-Side View

- Shows original and suggested code in parallel columns
- Clear visual separation with red (removed) and green (added) headers
- Individual syntax highlighting for each side

### Unified Diff View

- Traditional unified diff format powered by diff2html
- Inline view with +/- line indicators
- Professional GitHub-style rendering
- Line numbers and change indicators

## Language Auto-Detection

The component automatically detects programming languages from file extensions:

```typescript
const languageMap = {
  js: 'javascript',
  ts: 'typescript',
  jsx: 'javascript',
  tsx: 'typescript',
  py: 'python',
  sh: 'bash',
  ps1: 'powershell',
  yml: 'yaml',
  html: 'markup',
};
```

## Technical Implementation

### Dependencies

- **diff2html**: Professional diff rendering library
- **PrismJS**: Comprehensive syntax highlighting library
- **Vue 3**: Composition API with TypeScript support

### Key Features

- **Diff Algorithm**: Creates unified diff strings for accurate change tracking
- **Syntax Highlighting**: PrismJS integration with fallback for unsupported languages
- **Error Handling**: Graceful fallback to basic HTML escaping if highlighting fails
- **Performance**: Computed properties for efficient re-rendering
- **Accessibility**: Proper ARIA labels and keyboard navigation support

### Styling

- **Custom CSS**: Deep styling for diff2html components
- **Prism Theme**: Custom syntax highlighting theme matching application design
- **Responsive**: Mobile-friendly layout with horizontal scrolling
- **Consistent**: Matches application's design system and color scheme

## Example Output

The component renders professional diffs like:

```diff
--- a/src/utils/math.ts
+++ b/src/utils/math.ts
@@ -1,3 +1,3 @@
-function calculate(a, b) {
+function calculate(a: number, b: number): number {
   return a + b;
 }
```

With full syntax highlighting and professional styling.

## Browser Support

- Modern browsers supporting ES2020+
- Works with Vite/Webpack bundlers
- CSS Grid and Flexbox support required
- JavaScript enabled environment

## Performance Considerations

- Lazy-loaded language components (PrismJS)
- Computed properties for efficient diff calculation
- Minimal DOM updates with Vue 3 reactivity
- CSS-in-JS for dynamic styling only when needed
