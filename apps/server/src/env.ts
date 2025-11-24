import { z } from 'zod';

// Define the environment schema
const envSchema = z.object({
  // Server configuration
  PORT: z
    .string()
    .transform(Number)
    .pipe(z.number().int().positive())
    .default('3000'),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  // Database
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),

  // Redis
  REDIS_URL: z.string().url('REDIS_URL must be a valid URL'),

  // AI APIs
  OPENAI_API_KEY: z.string().min(1, 'OPENAI_API_KEY is required'),
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
  LLM_PROVIDER: z.enum(['openai', 'gemini']).default('openai'),

  // GitHub App configuration
  GITHUB_APP_ID: z.string().transform(Number).pipe(z.number().int().positive()),
  GITHUB_PRIVATE_KEY: z.string().min(1, 'GITHUB_PRIVATE_KEY is required'),
  GITHUB_WEBHOOK_SECRET: z.string().min(1, 'GITHUB_WEBHOOK_SECRET is required'),

  // GitLab configuration
  GITLAB_PERSONAL_TOKEN: z.string().min(1, 'GITLAB_PERSONAL_TOKEN is required'),
  GITLAB_WEBHOOK_TOKEN: z.string().optional(), // Optional webhook token for GitLab webhooks

  // Dashboard configuration
  PUBLIC_DASHBOARD_ORIGIN: z
    .string()
    .url('PUBLIC_DASHBOARD_ORIGIN must be a valid URL'),

  // Security
  SIGNING_SECRET: z
    .string()
    .min(32, 'SIGNING_SECRET must be at least 32 characters long'),
});

// Validate environment variables
const parseEnv = () => {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Environment validation failed:');
      error.issues.forEach((issue: z.ZodIssue) => {
        console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
      });
      console.error('\nPlease check your environment variables and try again.');
      process.exit(1);
    }
    throw error;
  }
};

// Export the validated configuration
export const config = parseEnv();

// Export types for TypeScript consumers
export type Config = typeof config;

// Helper function to check if we're in development
export const isDevelopment = config.NODE_ENV === 'development';

// Helper function to check if we're in production
export const isProduction = config.NODE_ENV === 'production';

// Helper function to check if we're in test
export const isTest = config.NODE_ENV === 'test';

// Log configuration on startup (mask sensitive values)
if (isDevelopment) {
  console.log('🔧 Configuration loaded:');
  console.log(`  - PORT: ${config.PORT}`);
  console.log(`  - NODE_ENV: ${config.NODE_ENV}`);
  console.log(
    `  - DATABASE_URL: ${config.DATABASE_URL.replace(/\/\/.*@/, '//***:***@')}`
  );
  console.log(
    `  - REDIS_URL: ${config.REDIS_URL.replace(/\/\/.*@/, '//***:***@')}`
  );
  console.log(
    `  - OPENAI_API_KEY: ${config.OPENAI_API_KEY.substring(0, 8)}...`
  );
  console.log(
    `  - GEMINI_API_KEY: ${config.GEMINI_API_KEY.substring(0, 8)}...`
  );
  console.log(`  - GITHUB_APP_ID: ${config.GITHUB_APP_ID}`);
  console.log(
    `  - GITHUB_PRIVATE_KEY: ${config.GITHUB_PRIVATE_KEY.substring(0, 20)}...`
  );
  console.log(
    `  - GITHUB_WEBHOOK_SECRET: ${config.GITHUB_WEBHOOK_SECRET.substring(0, 8)}...`
  );
  console.log(
    `  - GITLAB_PERSONAL_TOKEN: ${config.GITLAB_PERSONAL_TOKEN.substring(0, 8)}...`
  );
  console.log(
    `  - GITLAB_WEBHOOK_TOKEN: ${config.GITLAB_WEBHOOK_TOKEN ? config.GITLAB_WEBHOOK_TOKEN.substring(0, 8) + '...' : 'not configured'}`
  );
  console.log(`  - PUBLIC_DASHBOARD_ORIGIN: ${config.PUBLIC_DASHBOARD_ORIGIN}`);
  console.log(
    `  - SIGNING_SECRET: ${config.SIGNING_SECRET.substring(0, 8)}...`
  );
}
