# Repository Checkout Implementation

This document describes the implementation of repository checkout functionality in the analyze
worker.

## Overview

The `checkoutRepository()` function in `src/jobs/workers/analyze.ts` implements shallow cloning of
Git repositories to a temporary workspace for analysis.

## Features

✅ **Shallow Clone**: Uses `git clone --depth=1` for fast checkout ✅ **Multi-Provider Support**:
GitHub, GitLab, and Bitbucket ✅ **Authentication**: Supports personal access tokens for private
repos ✅ **Specific Commits**: Can checkout specific commit SHAs ✅ **Automatic Cleanup**: Removes
temporary directories after analysis ✅ **Error Handling**: Robust error handling with cleanup on
failure

## Implementation Details

### 1. Temporary Directory Creation

```typescript
const tempDir = path.join(
  os.tmpdir(),
  `analysis-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
);
```

Creates unique temporary directories in the system temp folder to avoid conflicts.

### 2. Authenticated Clone URLs

The system builds authenticated clone URLs based on the repository provider:

- **GitHub**: `https://token@github.com/owner/repo.git`
- **GitLab**: `https://oauth2:token@gitlab.com/owner/repo.git`
- **Bitbucket**: `https://x-token-auth:token@bitbucket.org/owner/repo.git`

### 3. Shallow Clone Strategy

```bash
# For latest commit on branch
git clone --depth=1 --branch=main [URL] [DIR]

# For specific commit (requires deeper history)
git clone --depth=50 --branch=main [URL] [DIR]
git checkout [COMMIT_SHA]
```

### 4. File Discovery

The implementation scans the cloned repository and returns a list of all files, excluding:

- `.git` directories
- `node_modules` directories
- Other hidden files/directories

## Environment Variables Required

```bash
# GitHub
GITHUB_ACCESS_TOKEN=your_github_token_here

# GitLab
GITLAB_ACCESS_TOKEN=your_gitlab_token_here

# Bitbucket
BITBUCKET_ACCESS_TOKEN=your_bitbucket_app_password_here
```

## Error Handling

The implementation includes comprehensive error handling:

1. **Clone Failures**: Network issues, authentication failures, repository not found
2. **Commit Checkout Failures**: Invalid commit SHAs, insufficient history in shallow clone
3. **File System Errors**: Permissions, disk space, temporary directory issues
4. **Cleanup Failures**: Non-blocking cleanup errors that don't fail the analysis

## Testing

Run the test script to verify the implementation:

```bash
# Set environment variable (optional for testing)
export GITHUB_ACCESS_TOKEN=your_token_here

# Run the test
node test-analyze-checkout.js
```

The test will:

1. Create a test repository record in the database
2. Attempt to clone a public GitHub repository (octocat/Hello-World)
3. Run through the full analysis pipeline
4. Clean up test data

## Performance Considerations

- **Shallow Clone**: Significantly faster than full clone for large repositories
- **Commit-Specific Cloning**: May require additional fetch operations for deep history
- **Temporary Storage**: Uses system temp directory with automatic cleanup
- **Parallel Isolation**: Each analysis gets its own unique workspace

## Security Considerations

- **Token Security**: Access tokens are loaded from environment variables only
- **URL Sanitization**: Clone URLs are constructed programmatically to prevent injection
- **Temporary Files**: All temporary files are cleaned up after analysis
- **No Token Logging**: Authentication tokens are never logged or exposed

## Future Enhancements

- [ ] Support for SSH key authentication
- [ ] Caching of frequently analyzed repositories
- [ ] Incremental clone for repeated analysis of same repository
- [ ] Support for additional Git providers (Azure DevOps, etc.)
- [ ] Configurable clone depth based on repository size
