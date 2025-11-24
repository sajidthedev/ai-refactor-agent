import {
  analysisQueue,
  analysisWorker,
  addAnalysisJob,
  AnalysisJobData,
} from './queue';
import { QueueEvents } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../env';

// Queue events for monitoring
const queueEvents = new QueueEvents('analysis', {
  connection: new IORedis(config.REDIS_URL),
});

// Job manager class for easier queue operations
export class JobManager {
  static async getQueueStats() {
    try {
      const waiting = await analysisQueue.getWaiting();
      const active = await analysisQueue.getActive();
      const completed = await analysisQueue.getCompleted();
      const failed = await analysisQueue.getFailed();

      return {
        waiting: waiting.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length,
        total:
          waiting.length + active.length + completed.length + failed.length,
      };
    } catch (error) {
      console.error('Error getting queue stats:', error);
      throw error;
    }
  }

  static async getJob(jobId: string) {
    try {
      return await analysisQueue.getJob(jobId);
    } catch (error) {
      console.error(`Error getting job ${jobId}:`, error);
      throw error;
    }
  }

  static async getJobs(
    type: 'waiting' | 'active' | 'completed' | 'failed' = 'waiting',
    start = 0,
    end = 10
  ) {
    try {
      switch (type) {
        case 'waiting':
          return await analysisQueue.getWaiting(start, end);
        case 'active':
          return await analysisQueue.getActive(start, end);
        case 'completed':
          return await analysisQueue.getCompleted(start, end);
        case 'failed':
          return await analysisQueue.getFailed(start, end);
        default:
          throw new Error(`Invalid job type: ${type}`);
      }
    } catch (error) {
      console.error(`Error getting ${type} jobs:`, error);
      throw error;
    }
  }

  static async retryFailedJob(jobId: string) {
    try {
      const job = await analysisQueue.getJob(jobId);
      if (!job) {
        throw new Error(`Job ${jobId} not found`);
      }

      await job.retry();
      console.log(`🔄 Retrying job ${jobId}`);
      return job;
    } catch (error) {
      console.error(`Error retrying job ${jobId}:`, error);
      throw error;
    }
  }

  static async removeJob(jobId: string) {
    try {
      const job = await analysisQueue.getJob(jobId);
      if (!job) {
        throw new Error(`Job ${jobId} not found`);
      }

      await job.remove();
      console.log(`🗑️ Removed job ${jobId}`);
      return true;
    } catch (error) {
      console.error(`Error removing job ${jobId}:`, error);
      throw error;
    }
  }

  static async cleanQueue(grace = 5000) {
    try {
      // Clean completed jobs older than grace period
      const completedCount = await analysisQueue.clean(grace, 100, 'completed');
      const failedCount = await analysisQueue.clean(grace, 100, 'failed');

      console.log(
        `🧹 Cleaned ${completedCount} completed and ${failedCount} failed jobs`
      );
      return { completed: completedCount, failed: failedCount };
    } catch (error) {
      console.error('Error cleaning queue:', error);
      throw error;
    }
  }

  static async pauseQueue() {
    try {
      await analysisQueue.pause();
      console.log('⏸️ Queue paused');
    } catch (error) {
      console.error('Error pausing queue:', error);
      throw error;
    }
  }

  static async resumeQueue() {
    try {
      await analysisQueue.resume();
      console.log('▶️ Queue resumed');
    } catch (error) {
      console.error('Error resuming queue:', error);
      throw error;
    }
  }

  static async addAnalysis(
    data: AnalysisJobData,
    options?: { priority?: number; delay?: number }
  ) {
    return addAnalysisJob(data, options);
  }
}

// Queue event listeners for logging
queueEvents.on('waiting', ({ jobId }) => {
  console.log(`⏳ Job ${jobId} is waiting`);
});

queueEvents.on('active', ({ jobId }) => {
  console.log(`🏃 Job ${jobId} is active`);
});

queueEvents.on('completed', ({ jobId, returnvalue }) => {
  console.log(`✅ Job ${jobId} completed with result:`, returnvalue);
});

queueEvents.on('failed', ({ jobId, failedReason }) => {
  console.log(`❌ Job ${jobId} failed:`, failedReason);
});

queueEvents.on('progress', ({ jobId, data }) => {
  console.log(`📊 Job ${jobId} progress: ${data}%`);
});

// Export everything
export { analysisQueue, analysisWorker, addAnalysisJob, queueEvents };
export type { AnalysisJobData };
export default JobManager;
