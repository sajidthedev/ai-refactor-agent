// Jest setup file for server tests
import { config } from 'dotenv';

// Load environment variables for testing
config({ path: '.env.test' });

// Mock console methods to avoid noisy test output
const mockFn = () => {};
global.console = {
  ...console,
  log: mockFn,
  debug: mockFn,
  info: mockFn,
  warn: mockFn,
  error: mockFn,
};

// Set test environment variables
process.env['NODE_ENV'] = 'test';
process.env['DATABASE_URL'] =
  process.env['DATABASE_URL'] ||
  'postgresql://test:test@localhost:5432/test_db';
process.env['REDIS_URL'] = process.env['REDIS_URL'] || 'redis://localhost:6379';
