# Analysis Worker

The analysis worker (`src/jobs/workers/analyze.ts`) orchestrates the complete code analysis pipeline
for repositories.

## Architecture

```
Job Queue → Analysis Worker → Pipeline Steps → Database
```

### Pipeline Steps

1. **Initialize Analysis** - Create analysis record in database
2. **Fetch Repository** - Load repository metadata
3. **Checkout Code** - Clone/download repository files
4. **Static Scan** - Perform code quality analysis
5. **LLM Suggestions** - Generate AI-powered refactoring suggestions
6. **Generate Docs** - Create documentation artifacts
7. **Persist Results** - Save to database
8. **Cleanup** - Remove temporary files

## Job Payload

```typescript
interface AnalyzeJobPayload {
  repositoryId: string; // Database ID of repository
  commitSha: string; // Git commit to analyze
  branch?: string; // Git branch (default: 'main')
  analysisType?: 'full' | 'incremental';
  triggeredBy?: string; // Who/what triggered analysis
}
```

## Analysis Result

```typescript
interface AnalysisResult {
  analysisId: string; // Database ID of analysis
  status: 'completed' | 'failed';
  suggestionsCount: number; // Number of suggestions generated
  docsGeneratedCount: number; // Number of doc artifacts
  processingTimeMs: number; // Total processing time
  error?: string; // Error message if failed
}
```

## Implementation Status

### ✅ Implemented

- Database integration with Prisma
- Error handling and cleanup
- Progress tracking
- Result persistence
- Job lifecycle management

### 🚧 TODO: Replace Stubs

The following functions are currently **stub implementations**:

#### `checkoutRepository()`

**Current**: Simulated checkout **Needs**:

- GitHub API integration using `@octokit/rest`
- GitLab API integration using `@gitbeaker/node`
- Git commands for repository cloning
- File system management

#### `performStaticScan()`

**Current**: Mock analysis results **Needs**:

- ESLint integration for JavaScript/TypeScript
- SonarQube or similar quality tools
- Custom complexity analysis
- Security scanning tools
- Test coverage analysis

#### `generateLLMSuggestions()`

**Current**: Mock suggestions **Needs**:

- OpenAI GPT integration
- Google Gemini integration
- Context-aware prompting
- Code pattern recognition
- Diff generation

#### `generateDocumentation()`

**Current**: Mock documentation **Needs**:

- Function/class documentation generation
- API documentation creation
- README improvements
- Code comment suggestions

## Usage

### Adding Analysis Jobs

```typescript
import { addAnalysisJob } from './jobs';

// Add a full analysis job
const job = await addAnalysisJob({
  repositoryId: 'repo-123',
  commitSha: 'abc123def456',
  analysisType: 'full',
});

// Add incremental analysis for specific files
const incrementalJob = await addAnalysisJob({
  repositoryId: 'repo-123',
  commitSha: 'def456ghi789',
  analysisType: 'incremental',
  files: ['src/changed-file.ts'],
});
```

### Monitoring Progress

The worker reports progress at key stages:

- 5% - Analysis initialized
- 10% - Repository data fetched
- 20% - Code checked out
- 40% - Static scan completed
- 60% - LLM suggestions generated
- 80% - Documentation generated
- 95% - Results persisted
- 100% - Analysis completed

## Database Integration

### Analysis Record

```sql
analyses {
  id: string (primary key)
  repositoryId: string (foreign key)
  commitSha: string
  status: 'queued' | 'running' | 'completed' | 'failed'
  summary: string
  createdAt: datetime
  updatedAt: datetime
}
```

### Generated Artifacts

- **Suggestions**: Stored in `suggestions` table
- **Documentation**: Stored in `doc_artifacts` table
- **Relationships**: Proper foreign key constraints

## Error Handling

### Failure Scenarios

- Repository not found
- Network failures during checkout
- Static analysis tool failures
- LLM API failures
- Database connection issues

### Recovery

- Automatic retries (3 attempts with exponential backoff)
- Graceful degradation
- Partial result saving
- Workspace cleanup on failure

## Testing

```bash
# Test the complete worker pipeline
pnpm test:worker

# Test queue functionality
pnpm test:queue
```

## Performance Considerations

### Concurrency

- 4 concurrent workers by default
- Configurable via `workerOptions.concurrency`

### Resource Management

- Temporary workspace cleanup
- Memory-efficient file processing
- Database connection pooling

### Scaling

- Horizontal scaling via additional worker instances
- Redis-based job distribution
- Stateless worker design

## Next Steps

1. **Implement Provider Integration**
   - GitHub API for repository access
   - GitLab API for repository access
   - Authentication handling

2. **Add Static Analysis Tools**
   - ESLint for code quality
   - Custom complexity analysis
   - Security scanners

3. **Integrate AI Services**
   - OpenAI API for suggestions
   - Google Gemini for alternative analysis
   - Custom prompting strategies

4. **Enhance Documentation Generation**
   - Function documentation
   - API documentation
   - README improvements

5. **Add Metrics and Monitoring**
   - Performance metrics
   - Success/failure rates
   - Processing time analytics
