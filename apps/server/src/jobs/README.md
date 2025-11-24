# BullMQ Queue System

This directory contains the BullMQ-based job queue system for handling analysis tasks.

## Files

- `queue.ts` - Main queue and worker configuration
- `manager.ts` - Job management utilities and monitoring
- `index.ts` - Module exports
- `../test/queue-test.ts` - Queue testing script

## Queue Configuration

### Analysis Queue

- **Name**: `"analysis"`
- **Concurrency**: 4 workers
- **Redis Connection**: Uses `REDIS_URL` from environment
- **Retry Policy**: 3 attempts with exponential backoff (2s base delay)
- **Job Retention**: 50 completed, 100 failed jobs

### Job Data Structure

```typescript
interface AnalysisJobData {
  repositoryId: string;
  commitSha: string;
  branch?: string;
  triggeredBy?: string;
  analysisType?: 'full' | 'incremental';
  files?: string[];
}
```

## Usage

### Adding Jobs

```typescript
import { addAnalysisJob } from './jobs';

const job = await addAnalysisJob(
  {
    repositoryId: 'repo-123',
    commitSha: 'abc123',
    branch: 'main',
    analysisType: 'full',
  },
  {
    priority: 1,
    delay: 0,
  }
);
```

### Job Management

```typescript
import { JobManager } from './jobs';

// Get queue statistics
const stats = await JobManager.getQueueStats();

// Get jobs by type
const activeJobs = await JobManager.getJobs('active');

// Retry a failed job
await JobManager.retryFailedJob(jobId);

// Clean old jobs
await JobManager.cleanQueue();
```

## Available Scripts

```bash
# Test the queue system
pnpm test:queue
```

## Worker Implementation

The current worker is a **stub implementation** that simulates analysis steps:

1. **Repository Fetching** (20% progress)
2. **Code Analysis** (50% progress)
3. **AI Processing** (80% progress)
4. **Save Results** (100% progress)

### TODO: Replace with Real Implementation

The worker needs to be updated to:

- Fetch repository data from GitHub/GitLab APIs
- Perform actual code analysis
- Generate refactoring suggestions
- Create documentation artifacts
- Save results to database

## Monitoring

The system includes comprehensive event logging:

- Job lifecycle events (waiting, active, completed, failed)
- Progress updates
- Error handling
- Queue statistics

## Redis Requirements

Ensure Redis is running and accessible via the `REDIS_URL` environment variable:

```env
REDIS_URL=redis://localhost:6379
```

For production, consider Redis clustering or managed Redis services for high availability.
