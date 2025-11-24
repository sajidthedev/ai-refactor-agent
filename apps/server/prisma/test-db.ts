import { prisma } from '../src/database';

async function testDatabase() {
  console.log('🔍 Testing database connection...');

  try {
    // Test connection
    await prisma.$connect();
    console.log('✅ Database connected successfully');

    // Count records in each table
    const repositoryCount = await prisma.repository.count();
    const analysisCount = await prisma.analysis.count();
    const suggestionCount = await prisma.suggestion.count();
    const docArtifactCount = await prisma.docArtifact.count();

    console.log('📊 Database statistics:');
    console.log(`  - Repositories: ${repositoryCount}`);
    console.log(`  - Analyses: ${analysisCount}`);
    console.log(`  - Suggestions: ${suggestionCount}`);
    console.log(`  - Doc Artifacts: ${docArtifactCount}`);

    // Test a complex query with relations
    const repositoriesWithAnalyses = await prisma.repository.findMany({
      include: {
        analyses: {
          include: {
            suggestions: true,
            docArtifacts: true,
          },
        },
      },
    });

    console.log('🔗 Repositories with relations:');
    repositoriesWithAnalyses.forEach((repo) => {
      console.log(`  - ${repo.name} (${repo.provider})`);
      repo.analyses.forEach((analysis) => {
        console.log(
          `    └── Analysis ${analysis.commitSha}: ${analysis.status}`
        );
        console.log(
          `        └── ${analysis.suggestions.length} suggestions, ${analysis.docArtifacts.length} doc artifacts`
        );
      });
    });

    console.log('🎉 Database test completed successfully!');
  } catch (error) {
    console.error('❌ Database test failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
