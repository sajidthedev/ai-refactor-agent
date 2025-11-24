// Test script for repository checkout functionality
const { analyzeRepository } = require('./dist/jobs/workers/analyze.js');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testRepositoryCheckout() {
  console.log('🧪 Testing Repository Checkout Functionality...\n');

  try {
    // Create a test repository record
    console.log('📝 Creating test repository...');
    const testRepo = await prisma.repository.create({
      data: {
        provider: 'github',
        externalId: 'test-123',
        name: 'octocat/Hello-World', // Example GitHub repo
        defaultBranch: 'master',
        accessToken: process.env.GITHUB_ACCESS_TOKEN || 'dummy-token',
      },
    });

    console.log(`✅ Created test repository: ${testRepo.name}`);

    // Create a mock job object
    const mockJob = {
      data: {
        repositoryId: testRepo.id,
        commitSha: 'HEAD',
        branch: 'master',
        analysisType: 'full',
        triggeredBy: 'test',
      },
      updateProgress: async (progress) => {
        console.log(`📊 Progress: ${progress}%`);
      },
    };

    console.log('\n🚀 Starting analysis with repository checkout...');

    // Run the analysis (this will test the checkout functionality)
    const result = await analyzeRepository(mockJob);

    console.log('\n✅ Analysis Result:');
    console.log(`   Analysis ID: ${result.analysisId}`);
    console.log(`   Status: ${result.status}`);
    console.log(`   Processing Time: ${result.processingTimeMs}ms`);

    if (result.error) {
      console.log(`   Error: ${result.error}`);
    } else {
      console.log(`   Suggestions: ${result.suggestionsCount}`);
      console.log(`   Documentation: ${result.docsGeneratedCount}`);
    }

    // Clean up test data
    console.log('\n🧹 Cleaning up test data...');
    await prisma.analysis.deleteMany({
      where: { repositoryId: testRepo.id },
    });
    await prisma.repository.delete({
      where: { id: testRepo.id },
    });

    console.log('✅ Test completed successfully!');
  } catch (error) {
    console.error('❌ Test failed:', error.message);

    // Try to clean up any remaining test data
    try {
      await prisma.repository.deleteMany({
        where: {
          provider: 'github',
          externalId: 'test-123',
        },
      });
    } catch (cleanupError) {
      console.error('Failed to cleanup test data:', cleanupError.message);
    }
  } finally {
    await prisma.$disconnect();
  }
}

// Check if GITHUB_ACCESS_TOKEN is set
if (!process.env.GITHUB_ACCESS_TOKEN) {
  console.log(
    '⚠️  Warning: GITHUB_ACCESS_TOKEN not set. Repository cloning will fail.'
  );
  console.log(
    '   Set GITHUB_ACCESS_TOKEN environment variable to test actual repository cloning.'
  );
  console.log(
    '   For now, the test will run but fail at the git clone step.\n'
  );
}

testRepositoryCheckout().catch(console.error);
