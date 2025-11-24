# RepoConnect.vue Features

## Overview

The RepoConnect page allows users to connect GitHub and GitLab repositories to the AI refactor agent
system.

## Key Features

### 1. Provider Selection

- **Visual Provider Buttons**: Large, interactive buttons for GitHub and GitLab selection
- **Visual Feedback**: Selected provider is highlighted with primary colors and checkmark
- **Provider Icons**: Official GitHub and GitLab SVG icons

### 2. Smart URL Input

- **Auto-Detection**: Automatically detects provider based on URL (github.com vs gitlab.com)
- **Dynamic Placeholder**: Changes placeholder text based on selected provider
- **Real-time Validation**: Shows repository info preview when valid URL is entered
- **Error Display**: Shows validation errors for invalid URL formats

### 3. Repository Preview

- **Live Parsing**: Extracts owner/repository name from URL in real-time
- **Visual Confirmation**: Shows parsed repository info before submission
- **Format Validation**: Validates URL format against provider requirements

### 4. Form Handling

- **POST Request**: Sends `{ repoUrl, provider }` to `/api/repos/connect`
- **Error Handling**: Displays backend error messages with clear formatting
- **Success Feedback**: Shows success message with repository name
- **Auto-redirect**: Automatically redirects to dashboard after successful connection

### 5. Loading States

- **Button States**: Submit button shows loading spinner and disabled state
- **Form Disable**: All form elements disabled during submission
- **Progress Indication**: Clear loading text and visual indicators

### 6. User Experience

- **Responsive Design**: Optimized for different screen sizes
- **Accessibility**: Proper labels, ARIA attributes, and keyboard navigation
- **Clear Instructions**: Helpful text and requirements section
- **Professional UI**: Consistent with design system using Tailwind CSS

## API Integration

### Request Format

```javascript
POST /api/repos/connect
{
  "repoUrl": "https://github.com/owner/repository",
  "provider": "github" | "gitlab"
}
```

### Response Format

```javascript
{
  "success": true,
  "repository": {
    "id": "uuid",
    "name": "owner/repository",
    "provider": "github",
    "externalId": "123456"
  }
}
```

### Error Handling

- Network errors are caught and displayed
- Backend validation errors are shown to user
- Invalid URL formats are caught client-side
- Clear error messages guide user to fix issues

## Usage Flow

1. User selects GitHub or GitLab provider
2. User enters repository URL
3. System auto-detects provider and validates URL
4. System shows repository preview
5. User clicks "Connect Repository"
6. System validates access and saves repository
7. User receives success confirmation
8. System redirects to dashboard

## Technical Implementation

- **Vue 3 Composition API**: Modern reactive patterns
- **TypeScript**: Full type safety
- **Pinia Store Integration**: Centralized repository state management
- **Vue Router**: Navigation and redirects
- **Axios HTTP Client**: API communication with error handling
- **Tailwind CSS**: Utility-first styling approach
