import { Queue, Worker, Job, QueueOptions, WorkerOptions } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../env';
import {
  analyzeRepository,
  AnalyzeJobPayload,
  AnalysisResult,
} from './workers/analyze';

// Redis connection configuration
const redisConnection = new IORedis(config.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: false,
  lazyConnect: true,
});

// Queue options with retry and backoff configuration
const queueOptions: QueueOptions = {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: 50, // Keep last 50 completed jobs
    removeOnFail: 100, // Keep last 100 failed jobs
    attempts: 3, // Retry failed jobs up to 3 times
    backoff: {
      type: 'exponential',
      delay: 2000, // Start with 2 second delay
    },
  },
};

// Worker options with concurrency
const workerOptions: WorkerOptions = {
  connection: redisConnection,
  concurrency: 4, // Process up to 4 jobs concurrently
};

// Analysis queue for code analysis jobs
export const analysisQueue = new Queue('analysis', queueOptions);

// Job data types for type safety (re-export from worker)
export type {
  AnalyzeJobPayload as AnalysisJobData,
  AnalysisResult,
} from './workers/analyze';

// Analysis worker using the orchestrated analyze function
export const analysisWorker = new Worker<AnalyzeJobPayload, AnalysisResult>(
  'analysis',
  analyzeRepository,
  workerOptions
);

// Event handlers for monitoring
analysisWorker.on('completed', (job: Job, result: any) => {
  console.log(`🎉 Job ${job.id} completed successfully:`, result);
});

analysisWorker.on('failed', (job: Job | undefined, error: Error) => {
  console.error(`💥 Job ${job?.id} failed:`, error.message);
});

analysisWorker.on('progress', (job: Job, progress: number | object) => {
  const progressValue = typeof progress === 'number' ? progress : 0;
  console.log(`📈 Job ${job.id} progress: ${progressValue}%`);
});

analysisWorker.on('error', (error: Error) => {
  console.error('🚨 Worker error:', error);
});

// Queue event handlers
analysisQueue.on('error', (error: Error) => {
  console.error('🚨 Queue error:', error);
});

// Graceful shutdown handlers
const gracefulShutdown = async () => {
  console.log('🛑 Shutting down analysis queue and worker...');

  try {
    await analysisWorker.close();
    await analysisQueue.close();
    await redisConnection.quit();
    console.log('✅ Queue system shut down gracefully');
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
  }
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Helper functions for adding jobs
export const addAnalysisJob = async (
  data: AnalyzeJobPayload,
  options?: any
) => {
  const job = await analysisQueue.add('analyze-repository', data, {
    priority: options?.priority || 0,
    delay: options?.delay || 0,
    ...options,
  });

  console.log(
    `📝 Added analysis job ${job.id} for repository ${data.repositoryId}`
  );
  return job;
};

// Export types and utilities
export type { Job };
export { QueueEvents } from 'bullmq';

// Default export for convenience
export default {
  queue: analysisQueue,
  worker: analysisWorker,
  addJob: addAnalysisJob,
};
