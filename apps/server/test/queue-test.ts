import { JobManager, addAnalysisJob, AnalysisJobData } from '../src/jobs';

async function testQueue() {
  console.log('🧪 Testing BullMQ Analysis Queue...');

  try {
    // Check initial queue stats
    console.log('\n📊 Initial queue stats:');
    const initialStats = await JobManager.getQueueStats();
    console.log(initialStats);

    // Add a test analysis job
    console.log('\n📝 Adding test analysis job...');
    const testJobData: AnalysisJobData = {
      repositoryId: 'test-repo-123',
      commitSha: 'abc123def456',
      branch: 'main',
      triggeredBy: 'test-script',
      analysisType: 'full',
    };

    const job = await addAnalysisJob(testJobData, {
      priority: 1,
      delay: 0,
    });

    console.log(`✅ Added job with ID: ${job.id}`);

    // Wait a bit for the job to be processed
    console.log('\n⏳ Waiting for job to be processed...');
    await new Promise((resolve) => setTimeout(resolve, 6000));

    // Check final queue stats
    console.log('\n📊 Final queue stats:');
    const finalStats = await JobManager.getQueueStats();
    console.log(finalStats);

    // Get recent completed jobs
    console.log('\n✅ Recent completed jobs:');
    const completedJobs = await JobManager.getJobs('completed', 0, 5);
    completedJobs.forEach((job) => {
      console.log(`  - Job ${job.id}: ${job.returnvalue?.status || 'unknown'}`);
    });

    console.log('\n🎉 Queue test completed successfully!');
  } catch (error) {
    console.error('❌ Queue test failed:', error);
  } finally {
    // Don't exit immediately to allow cleanup
    setTimeout(() => {
      console.log('🔚 Exiting test...');
      process.exit(0);
    }, 2000);
  }
}

// Handle cleanup on exit
process.on('SIGINT', () => {
  console.log('\n🛑 Test interrupted');
  process.exit(0);
});

testQueue();
