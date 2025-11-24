#!/usr/bin/env node

/**
 * AI Refactor Agent - Local Development Server
 *
 * This script starts all services needed for local development:
 * - Redis server (assumes local installation)
 * - Server API (Express + TypeScript)
 * - Web frontend (Vite + Vue.js)
 * - Optional: ngrok tunnel for webhook testing
 *
 * Usage:
 *   npm run dev:local           # Start all services
 *   npm run dev:local --tunnel  # Start with ngrok tunnel
 *   npm run dev:tunnel          # Start with tunnel (alias)
 *
 * Prerequisites:
 *   - Redis installed locally (brew install redis / choco install redis)
 *   - Node.js 18+ and pnpm
 *   - ngrok installed for webhook testing (optional)
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Configuration
const CONFIG = {
  redis: {
    command: os.platform() === 'win32' ? 'redis-server.exe' : 'redis-server',
    port: 6379,
    args: ['--port', '6379', '--bind', '127.0.0.1'],
  },
  server: {
    cwd: './apps/server',
    port: 3000,
    env: { PORT: '3000', NODE_ENV: 'development' },
  },
  web: {
    cwd: './apps/web',
    port: 5173,
    env: { PORT: '5173' },
  },
  ngrok: {
    port: 3000,
    subdomain: process.env.NGROK_SUBDOMAIN || undefined,
  },
};

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(service, message, color = colors.reset) {
  const timestamp = new Date().toLocaleTimeString();
  console.log(
    `${color}[${timestamp}] [${service.toUpperCase()}]${colors.reset} ${message}`
  );
}

function checkPrerequisites() {
  log('setup', 'Checking prerequisites...', colors.cyan);

  // Check if Redis is available
  try {
    const redis = spawn(CONFIG.redis.command, ['--version'], { stdio: 'pipe' });
    redis.on('error', () => {
      log('error', 'Redis not found. Please install Redis:', colors.red);
      log('error', '  Windows: choco install redis-64', colors.red);
      log('error', '  macOS: brew install redis', colors.red);
      log('error', '  Linux: sudo apt-get install redis-server', colors.red);
      process.exit(1);
    });
  } catch (error) {
    log('error', 'Redis check failed', colors.red);
  }

  // Check for .env files
  const envFiles = ['.env', 'apps/server/.env', 'apps/web/.env'];
  envFiles.forEach((envFile) => {
    if (!fs.existsSync(envFile)) {
      log('warning', `${envFile} not found - creating example`, colors.yellow);
      createExampleEnv(envFile);
    }
  });

  log('setup', 'Prerequisites check complete ✓', colors.green);
}

function createExampleEnv(envPath) {
  const dir = path.dirname(envPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let envContent = '';

  if (envPath.includes('server')) {
    envContent = `# Server Environment Variables
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/ai_refactor_agent_dev
REDIS_URL=redis://localhost:6379

# GitHub App Configuration
GITHUB_APP_ID=your_app_id
GITHUB_PRIVATE_KEY_PATH=./github-app-key.pem
GITHUB_WEBHOOK_SECRET=your_webhook_secret

# LLM API Keys
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key

# Development Settings
LOG_LEVEL=debug
ENABLE_CORS=true
`;
  } else if (envPath.includes('web')) {
    envContent = `# Web Environment Variables
VITE_API_URL=http://localhost:3000
VITE_APP_NAME=AI Refactor Agent
VITE_NODE_ENV=development
`;
  } else {
    envContent = `# Root Environment Variables
NODE_ENV=development
PNPM_WORKSPACE=true
`;
  }

  fs.writeFileSync(envPath, envContent);
}

function startRedis() {
  return new Promise((resolve, reject) => {
    log(
      'redis',
      `Starting Redis server on port ${CONFIG.redis.port}...`,
      colors.magenta
    );

    const redis = spawn(CONFIG.redis.command, CONFIG.redis.args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    redis.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Ready to accept connections')) {
        log('redis', 'Redis server started successfully ✓', colors.green);
        resolve(redis);
      }
    });

    redis.stderr.on('data', (data) => {
      log('redis', data.toString().trim(), colors.red);
    });

    redis.on('error', (error) => {
      log('redis', `Failed to start: ${error.message}`, colors.red);
      reject(error);
    });

    // Timeout after 10 seconds
    setTimeout(() => {
      log('redis', 'Server started (assuming success)', colors.green);
      resolve(redis);
    }, 3000);
  });
}

function startServer() {
  return new Promise((resolve) => {
    log('server', 'Starting Express server with TypeScript...', colors.blue);

    const server = spawn('pnpm', ['run', 'dev'], {
      cwd: CONFIG.server.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...CONFIG.server.env },
      shell: true,
    });

    server.stdout.on('data', (data) => {
      const output = data.toString();
      log('server', output.trim(), colors.blue);

      if (
        output.includes('Server running') ||
        output.includes('localhost:3000')
      ) {
        resolve(server);
      }
    });

    server.stderr.on('data', (data) => {
      log('server', data.toString().trim(), colors.red);
    });

    server.on('error', (error) => {
      log('server', `Error: ${error.message}`, colors.red);
    });

    // Resolve after timeout if no explicit success message
    setTimeout(() => resolve(server), 5000);
  });
}

function startWeb() {
  return new Promise((resolve) => {
    log('web', 'Starting Vite development server...', colors.cyan);

    const web = spawn('pnpm', ['run', 'dev'], {
      cwd: CONFIG.web.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...CONFIG.web.env },
      shell: true,
    });

    web.stdout.on('data', (data) => {
      const output = data.toString();
      log('web', output.trim(), colors.cyan);

      if (output.includes('Local:') || output.includes('localhost:5173')) {
        resolve(web);
      }
    });

    web.stderr.on('data', (data) => {
      log('web', data.toString().trim(), colors.red);
    });

    web.on('error', (error) => {
      log('web', `Error: ${error.message}`, colors.red);
    });

    // Resolve after timeout if no explicit success message
    setTimeout(() => resolve(web), 5000);
  });
}

function startNgrok() {
  return new Promise((resolve, reject) => {
    log('ngrok', 'Starting ngrok tunnel...', colors.yellow);

    const ngrokArgs = ['http', CONFIG.ngrok.port.toString()];
    if (CONFIG.ngrok.subdomain) {
      ngrokArgs.push('--subdomain', CONFIG.ngrok.subdomain);
    }

    const ngrok = spawn('ngrok', ngrokArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let tunnelUrl = '';

    ngrok.stdout.on('data', (data) => {
      const output = data.toString();

      // Extract tunnel URL from ngrok output
      const urlMatch = output.match(/https:\/\/[a-z0-9-]+\.ngrok(-free)?\.app/);
      if (urlMatch) {
        tunnelUrl = urlMatch[0];
        log('ngrok', `Tunnel available at: ${tunnelUrl}`, colors.green);
        log('ngrok', `Webhook URL: ${tunnelUrl}/webhooks/github`, colors.green);
        resolve({ process: ngrok, url: tunnelUrl });
      }
    });

    ngrok.stderr.on('data', (data) => {
      const error = data.toString();
      if (
        error.includes('command not found') ||
        error.includes('not recognized')
      ) {
        log(
          'ngrok',
          'ngrok not installed. Install from: https://ngrok.com/download',
          colors.red
        );
        reject(new Error('ngrok not found'));
      } else {
        log('ngrok', error.trim(), colors.yellow);
      }
    });

    ngrok.on('error', (error) => {
      log('ngrok', `Failed to start: ${error.message}`, colors.red);
      reject(error);
    });

    // Timeout after 15 seconds
    setTimeout(() => {
      if (!tunnelUrl) {
        log(
          'ngrok',
          'Tunnel startup timeout - check ngrok status manually',
          colors.yellow
        );
        resolve({ process: ngrok, url: 'unknown' });
      }
    }, 15000);
  });
}

function displayStartupInfo(ngrokInfo = null) {
  console.log(`\n${'='.repeat(60)}`);
  log('info', 'AI Refactor Agent - Development Environment', colors.bright);
  console.log('='.repeat(60));

  log(
    'info',
    `🔴 Redis Server: redis://localhost:${CONFIG.redis.port}`,
    colors.green
  );
  log(
    'info',
    `🚀 API Server: http://localhost:${CONFIG.server.port}`,
    colors.blue
  );
  log(
    'info',
    `🌐 Web Frontend: http://localhost:${CONFIG.web.port}`,
    colors.cyan
  );

  if (ngrokInfo) {
    log('info', `🌍 Public Tunnel: ${ngrokInfo.url}`, colors.yellow);
    log(
      'info',
      `📡 Webhook URL: ${ngrokInfo.url}/webhooks/github`,
      colors.yellow
    );
  }

  console.log(`\n${colors.bright}Quick Commands:${colors.reset}`);
  console.log('  View logs: tail -f apps/server/logs/app.log');
  console.log('  Test API: curl http://localhost:3000/health');
  console.log('  Stop all: Ctrl+C');

  if (ngrokInfo) {
    console.log(`\n${colors.bright}GitHub App Setup:${colors.reset}`);
    console.log(`  1. Update webhook URL: ${ngrokInfo.url}/webhooks/github`);
    console.log('  2. Test webhook: Create a PR in connected repo');
    console.log('  3. View webhook events: Check server logs');
  }

  console.log(`\n${'='.repeat(60)}\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const enableTunnel = args.includes('--tunnel') || args.includes('-t');

  console.log(
    `${colors.bright}🚀 Starting AI Refactor Agent Development Environment...\n${colors.reset}`
  );

  try {
    // Check prerequisites
    checkPrerequisites();

    // Start services
    const redis = await startRedis();
    const server = await startServer();
    const web = await startWeb();

    let ngrokInfo = null;
    if (enableTunnel) {
      try {
        ngrokInfo = await startNgrok();
      } catch (error) {
        log('warning', 'Continuing without ngrok tunnel', colors.yellow);
      }
    }

    // Display startup information
    displayStartupInfo(ngrokInfo);

    // Handle shutdown
    const processes = [redis, server, web];
    if (ngrokInfo) processes.push(ngrokInfo.process);

    process.on('SIGINT', () => {
      log('shutdown', 'Shutting down all services...', colors.yellow);
      processes.forEach((proc) => {
        if (proc && proc.kill) {
          proc.kill('SIGTERM');
        }
      });
      setTimeout(() => process.exit(0), 2000);
    });

    // Keep process alive
    process.stdin.resume();
  } catch (error) {
    log('error', `Startup failed: ${error.message}`, colors.red);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { main, CONFIG };
