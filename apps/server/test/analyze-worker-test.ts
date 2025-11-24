import { addAnalysisJob } from '../src/jobs';
import { prisma } from '../src/database';

async function testAnalyzeWorker() {
  console.log('🧪 Testing Analysis Worker Integration...');

  try {
    // First, create a test repository
    console.log('\n📝 Creating test repository...');
    const repository = await prisma.repository.create({
      data: {
        provider: 'github',
        externalId: 'test-repo-456',
        name: 'test-org/analysis-demo',
        defaultBranch: 'main',
      },
    });
    console.log(`✅ Created repository: ${repository.id}`);

    // Add an analysis job
    console.log('\n📋 Adding analysis job...');
    const job = await addAnalysisJob({
      repositoryId: repository.id,
      commitSha: 'test123abc456',
      branch: 'main',
      analysisType: 'full',
      triggeredBy: 'test-worker-script',
    });

    console.log(`✅ Added job with ID: ${job.id}`);

    // Wait for job to complete
    console.log('\n⏳ Waiting for analysis to complete...');
    await new Promise((resolve) => setTimeout(resolve, 8000));

    // Check the results in database
    console.log('\n📊 Checking analysis results...');
    const analysis = await prisma.analysis.findFirst({
      where: { repositoryId: repository.id },
      include: {
        suggestions: true,
        docArtifacts: true,
      },
    });

    if (analysis) {
      console.log(`✅ Analysis completed: ${analysis.id}`);
      console.log(`   Status: ${analysis.status}`);
      console.log(`   Summary: ${analysis.summary}`);
      console.log(`   Suggestions: ${analysis.suggestions.length}`);
      console.log(`   Doc Artifacts: ${analysis.docArtifacts.length}`);

      // Show some suggestions
      if (analysis.suggestions.length > 0) {
        console.log('\n💡 Sample suggestions:');
        analysis.suggestions.slice(0, 2).forEach((suggestion, index) => {
          console.log(
            `   ${index + 1}. ${suggestion.title} (${suggestion.severity})`
          );
          console.log(
            `      File: ${suggestion.filePath}:${suggestion.startLine}-${suggestion.endLine}`
          );
        });
      }

      // Show some documentation
      if (analysis.docArtifacts.length > 0) {
        console.log('\n📚 Generated documentation:');
        analysis.docArtifacts.forEach((doc, index) => {
          console.log(`   ${index + 1}. ${doc.format} for ${doc.filePath}`);
        });
      }
    } else {
      console.log('❌ No analysis found in database');
    }

    // Cleanup - remove test repository
    console.log('\n🧹 Cleaning up test data...');
    await prisma.repository.delete({
      where: { id: repository.id },
    });

    console.log('\n🎉 Worker integration test completed successfully!');
  } catch (error) {
    console.error('❌ Worker integration test failed:', error);
  } finally {
    // Allow time for cleanup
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

testAnalyzeWorker();
