import { PrismaClient } from '@prisma/client';
import { config, isDevelopment } from './env';

// Create Prisma client instance
const prisma = new PrismaClient({
  log: isDevelopment ? ['query', 'info', 'warn', 'error'] : ['warn', 'error'],
  datasources: {
    db: {
      url: config.DATABASE_URL,
    },
  },
});

// Handle graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

export { prisma };
export default prisma;

// Export types for TypeScript
export type {
  Repository,
  Analysis,
  Suggestion,
  DocArtifact,
  Prisma,
} from '@prisma/client';
