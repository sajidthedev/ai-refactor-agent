#!/usr/bin/env node

/**
 * Development script to run both backend and frontend
 * Run with: node dev.js
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(color, prefix, message) {
  console.log(`${color}[${prefix}]${colors.reset} ${message}`);
}

function runProcess(name, command, args, cwd, color) {
  const process = spawn(command, args, {
    cwd,
    stdio: 'pipe',
    shell: true,
  });

  process.stdout.on('data', (data) => {
    const lines = data
      .toString()
      .split('\n')
      .filter((line) => line.trim());
    lines.forEach((line) => log(color, name, line));
  });

  process.stderr.on('data', (data) => {
    const lines = data
      .toString()
      .split('\n')
      .filter((line) => line.trim());
    lines.forEach((line) => log(colors.red, name, line));
  });

  process.on('close', (code) => {
    log(colors.red, name, `Process exited with code ${code}`);
  });

  return process;
}

console.log(
  `${colors.cyan}🚀 Starting AI Refactor Agent Development Environment${colors.reset}\n`
);

// Start backend server
const backendProcess = runProcess(
  'SERVER',
  'npm',
  ['run', 'dev'],
  join(__dirname, 'apps', 'server'),
  colors.green
);

// Start frontend dev server
const frontendProcess = runProcess(
  'WEB',
  'npm',
  ['run', 'dev'],
  join(__dirname, 'apps', 'web'),
  colors.blue
);

// Handle process termination
process.on('SIGINT', () => {
  console.log(
    `\n${colors.yellow}Shutting down development servers...${colors.reset}`
  );
  backendProcess.kill('SIGINT');
  frontendProcess.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log(
    `\n${colors.yellow}Shutting down development servers...${colors.reset}`
  );
  backendProcess.kill('SIGTERM');
  frontendProcess.kill('SIGTERM');
  process.exit(0);
});
