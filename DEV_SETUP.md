# Local Development Setup Guide

This guide covers setting up the complete AI Refactor Agent development environment with all
services running locally, including webhook testing with ngrok tunnels.

## 🚀 **Quick Start**

### **Start All Services**

```bash
# Start Redis, Server, and Web frontend
npm run dev:local

# Start with ngrok tunnel for webhook testing
npm run dev:tunnel
```

### **Alternative: Individual Services**

```bash
# Using concurrently (simpler output)
npm run dev:services

# Manual startup
redis-server --port 6379
cd apps/server && npm run dev
cd apps/web && npm run dev
```

## 📋 **Prerequisites**

### **Required Software**

- **Node.js 18+** and **pnpm 8+**
- **Redis** server (local installation)
- **PostgreSQL** (optional, for database features)

### **Optional Tools**

- **ngrok** (for webhook testing)
- **Docker** (alternative to local Redis)

### **Installation Commands**

#### **Redis Installation**

```bash
# Windows (Chocolatey)
choco install redis-64

# macOS (Homebrew)
brew install redis

# Linux (Ubuntu/Debian)
sudo apt-get install redis-server

# Docker alternative
docker run -d --name redis -p 6379:6379 redis:7-alpine
```

#### **ngrok Installation**

```bash
# Download from https://ngrok.com/download
# Or use package managers:

# Windows (Chocolatey)
choco install ngrok

# macOS (Homebrew)
brew install ngrok

# Linux (Snap)
sudo snap install ngrok
```

## ⚙️ **Environment Configuration**

### **Automatic Setup**

The development script automatically creates example `.env` files if they don't exist:

```bash
npm run dev:local  # Creates .env files with defaults
```

### **Manual Configuration**

#### **Root `.env`**

```bash
# Root Environment Variables
NODE_ENV=development
PNPM_WORKSPACE=true
```

#### **Server `.env` (`apps/server/.env`)**

```bash
# Server Environment Variables
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:password@localhost:5432/ai_refactor_agent_dev
REDIS_URL=redis://localhost:6379

# GitHub App Configuration (for webhook testing)
GITHUB_APP_ID=your_app_id
GITHUB_PRIVATE_KEY_PATH=./github-app-key.pem
GITHUB_WEBHOOK_SECRET=your_webhook_secret

# LLM API Keys
OPENAI_API_KEY=your_openai_api_key
GEMINI_API_KEY=your_gemini_api_key

# Development Settings
LOG_LEVEL=debug
ENABLE_CORS=true
```

#### **Web `.env` (`apps/web/.env`)**

```bash
# Web Environment Variables
VITE_API_URL=http://localhost:3000
VITE_APP_NAME=AI Refactor Agent
VITE_NODE_ENV=development
```

## 🌐 **Webhook Testing with ngrok**

### **Setup ngrok Account (Recommended)**

1. Sign up at [ngrok.com](https://ngrok.com)
2. Get your auth token from the dashboard
3. Configure ngrok:
   ```bash
   ngrok config add-authtoken YOUR_AUTH_TOKEN
   ```

### **Start with Tunnel**

```bash
# Start all services with ngrok tunnel
npm run dev:tunnel

# Output will show:
# 🌍 Public Tunnel: https://abc123.ngrok-free.app
# 📡 Webhook URL: https://abc123.ngrok-free.app/webhooks/github
```

### **Custom Subdomain (ngrok Pro)**

```bash
# Set custom subdomain in environment
export NGROK_SUBDOMAIN=my-ai-agent
npm run dev:tunnel

# Results in: https://my-ai-agent.ngrok-free.app
```

### **Manual ngrok Setup**

```bash
# In separate terminal
ngrok http 3000

# Copy the HTTPS URL and update GitHub App webhook
```

## 🔧 **Development Workflow**

### **Complete Development Session**

```bash
# 1. Start all services with tunnel
npm run dev:tunnel

# 2. Update GitHub App webhook URL (copy from output)
# 3. Make code changes (auto-reload enabled)
# 4. Test webhooks by creating PRs
# 5. View logs in real-time
```

### **Service URLs**

- **🚀 API Server**: http://localhost:3000
- **🌐 Web Frontend**: http://localhost:5173
- **🔴 Redis**: redis://localhost:6379
- **🌍 Public Tunnel**: https://[random].ngrok-free.app (when using ngrok)

### **Useful Endpoints**

```bash
# Health check
curl http://localhost:3000/health

# API documentation (if available)
http://localhost:3000/docs

# Webhook endpoint (for testing)
curl -X POST http://localhost:3000/webhooks/github \
  -H "Content-Type: application/json" \
  -d '{"test": "webhook"}'
```

## 📊 **Monitoring & Debugging**

### **View Logs**

```bash
# Server logs (if file logging enabled)
tail -f apps/server/logs/app.log

# Redis logs
redis-cli monitor

# All services (when using dev:local)
# Logs are automatically displayed with color coding
```

### **Debug Service Status**

```bash
# Check if Redis is running
redis-cli ping
# Expected: PONG

# Check server health
curl http://localhost:3000/health
# Expected: {"status": "ok"}

# Check web frontend
curl http://localhost:5173
# Expected: HTML response
```

### **Process Management**

```bash
# Kill all services
# Ctrl+C in terminal running dev:local

# Find and kill individual services
lsof -ti:3000 | xargs kill  # Kill server
lsof -ti:5173 | xargs kill  # Kill web
lsof -ti:6379 | xargs kill  # Kill Redis
```

## 🔄 **GitHub App Webhook Integration**

### **Setup Process**

1. **Start development environment with tunnel**:

   ```bash
   npm run dev:tunnel
   ```

2. **Copy the webhook URL** from console output:

   ```
   📡 Webhook URL: https://abc123.ngrok-free.app/webhooks/github
   ```

3. **Update GitHub App settings**:
   - Go to GitHub App settings
   - Update "Webhook URL" field
   - Save changes

4. **Test webhook delivery**:
   - Create a PR in connected repository
   - Check console logs for incoming webhook events

### **Webhook Testing**

```bash
# Test webhook endpoint manually
curl -X POST https://your-tunnel.ngrok-free.app/webhooks/github \
  -H "Content-Type: application/json" \
  -H "X-GitHub-Event: pull_request" \
  -d '{
    "action": "opened",
    "pull_request": {
      "id": 1,
      "title": "Test PR"
    }
  }'
```

## 🐛 **Troubleshooting**

### **Common Issues**

#### **Redis Connection Failed**

```bash
# Check if Redis is running
redis-cli ping

# Start Redis manually
redis-server --port 6379

# Check port conflicts
lsof -i :6379
```

#### **Port Already in Use**

```bash
# Find process using port
lsof -i :3000  # or :5173

# Kill process
kill -9 PID

# Use different ports
PORT=3001 npm run dev:local
```

#### **ngrok Issues**

```bash
# Check ngrok status
ngrok version

# Reset ngrok connection
ngrok kill
npm run dev:tunnel

# Use ngrok web interface
http://localhost:4040  # ngrok dashboard
```

#### **Environment Variables Not Loading**

```bash
# Check if .env files exist
ls -la apps/server/.env
ls -la apps/web/.env

# Manually load environment
source .env
npm run dev:local
```

### **Service Restart**

```bash
# Restart individual services
cd apps/server && npm run dev  # Restart server only
cd apps/web && npm run dev     # Restart web only

# Full restart
npm run dev:local
```

## 📚 **Development Scripts Reference**

| Script                 | Description                         | Services                     |
| ---------------------- | ----------------------------------- | ---------------------------- |
| `npm run dev:local`    | Start all services locally          | Redis + Server + Web         |
| `npm run dev:tunnel`   | Start with ngrok tunnel             | Redis + Server + Web + ngrok |
| `npm run dev:services` | Concurrently without smart features | Redis + Server + Web         |
| `npm run dev:parallel` | Start workspace services            | Server + Web only            |

## 🔐 **Security Notes**

### **ngrok Security**

- **Free tier**: URLs are public and temporary
- **Production**: Never use ngrok tunnels for production
- **Secrets**: Don't commit webhook secrets to version control

### **Local Development**

- **CORS**: Enabled for local development
- **Debug Mode**: Verbose logging enabled
- **Test Data**: Use separate database for development

## ✅ **Verification Checklist**

Before starting development:

- [ ] Redis installed and accessible
- [ ] Node.js 18+ and pnpm installed
- [ ] Environment variables configured
- [ ] Ports 3000, 5173, 6379 available
- [ ] ngrok installed (for webhook testing)
- [ ] GitHub App configured (optional)

## 🚀 **Next Steps**

1. **Start development environment**: `npm run dev:local`
2. **Open frontend**: http://localhost:5173
3. **Test API**: http://localhost:3000/health
4. **Configure webhooks**: `npm run dev:tunnel` + update GitHub App
5. **Start coding**: Auto-reload enabled for all services

---

**Happy coding! 🎉**

Your complete AI Refactor Agent development environment is ready to go!
