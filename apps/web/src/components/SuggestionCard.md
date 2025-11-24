# SuggestionCard Component

A comprehensive Vue component for displaying code refactoring suggestions with all necessary details
and actions.

## Features

- ✅ **Title**: Clear suggestion title
- ✅ **Kind/Type**: Visual type indicators (refactor, documentation, performance, security)
- ✅ **Severity/Priority**: Color-coded priority levels (critical, high, medium, low)
- ✅ **File Path**: File location with line number (if available)
- ✅ **Description**: Detailed explanation of the suggestion
- ✅ **Copy Diff Button**: One-click copy of the diff content in markdown format
- ✅ **Code Diff**: Visual before/after code comparison
- ✅ **Reasoning**: Explanation of why the suggestion was made
- ✅ **Confidence Score**: Visual progress bar showing AI confidence
- ✅ **Tags**: Categorization tags
- ✅ **Actions**: Apply and dismiss buttons

## Usage

```vue
<template>
  <SuggestionCard :suggestion="suggestion" @apply="handleApply" @dismiss="handleDismiss" />
</template>

<script setup lang="ts">
import SuggestionCard from '@/components/SuggestionCard.vue';
import type { Suggestion } from '@/types';

const suggestion: Suggestion = {
  id: '1',
  analysisId: 'analysis-1',
  type: 'refactor',
  priority: 'high',
  title: 'Extract reusable utility function',
  description:
    'This code pattern is repeated multiple times and should be extracted into a utility function.',
  filePath: 'src/utils/helpers.ts',
  lineNumber: 42,
  originalCode: 'const result = data.map(item => item.value).filter(v => v > 0)',
  suggestedCode: 'const result = filterPositiveValues(data)',
  reasoning: 'Extracting this pattern improves code reusability and maintainability.',
  tags: ['refactoring', 'DRY', 'utilities'],
  confidence: 85,
  createdAt: '2025-10-15T10:30:00Z',
};

function handleApply(suggestion: Suggestion) {
  console.log('Applying suggestion:', suggestion.id);
}

function handleDismiss(suggestion: Suggestion) {
  console.log('Dismissing suggestion:', suggestion.id);
}
</script>
```

## Props

| Prop         | Type         | Required | Description                                  |
| ------------ | ------------ | -------- | -------------------------------------------- |
| `suggestion` | `Suggestion` | Yes      | The suggestion object containing all details |

## Events

| Event     | Payload      | Description                             |
| --------- | ------------ | --------------------------------------- |
| `apply`   | `Suggestion` | Emitted when user clicks Apply button   |
| `dismiss` | `Suggestion` | Emitted when user clicks Dismiss button |

## Copy Diff Feature

The "Copy Diff" button creates a markdown-formatted diff that includes:

- Suggestion title and metadata
- File path and line number
- Type and priority information
- Description and reasoning
- Before/after code blocks with syntax highlighting

Example output:

````markdown
# Extract reusable utility function

**File:** src/utils/helpers.ts **Line:** 42 **Type:** refactor **Priority:** high

## Description

This code pattern is repeated multiple times and should be extracted into a utility function.

## Reasoning

Extracting this pattern improves code reusability and maintainability.

## Code Changes

### Before

```typescript
const result = data.map((item) => item.value).filter((v) => v > 0);
```
````

### After

```typescript
const result = filterPositiveValues(data);
```

```

## Styling

The component uses Tailwind CSS classes and includes:
- Priority-based border colors
- Type-specific badges
- Confidence progress bars
- Hover effects
- Responsive design
- Success state for copy button
```
