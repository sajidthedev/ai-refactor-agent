# 🤖 AI Refactor Agent

> **Intelligent code analysis and refactoring suggestions powered by AI**

An automated system that analyzes your code repositories, detects improvement opportunities, and
provides intelligent refactoring suggestions through GitHub/GitLab integrations.

## ✨ **Features**

- 🔍 **Intelligent Code Analysis** - AI-powered detection of code quality issues and improvement
  opportunities
- 🚀 **Automated Refactoring Suggestions** - Context-aware recommendations for better code structure
- 🔗 **GitHub/GitLab Integration** - Seamless webhook-based automation for pull requests and pushes
- 📊 **Interactive Dashboard** - Vue 3 web interface to view analysis results and manage suggestions
- 🛡️ **Enterprise Security** - Comprehensive security with Helmet, rate limiting, input validation,
  and webhook verification
- 🎯 **Multi-Language Support** - Support for JavaScript, TypeScript, Vue.js, Python, and more
- ⚡ **Real-time Processing** - Redis-backed job queue for efficient background analysis

## 🚀 **Quick Start**

### **Prerequisites**

- Node.js 18+ and pnpm 8+
- PostgreSQL database
- Redis server
- OpenAI API key or Google Gemini API key

### **1. Environment Setup**

Clone the repository and install dependencies:

```bash
git clone https://github.com/your-org/ai-refactor-agent.git
cd ai-refactor-agent
pnpm install
```

Create environment file from template:

```bash
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env
```

Configure your environment variables:

```bash
# apps/server/.env
PORT=3000
NODE_ENV=development

# Database
DATABASE_URL=postgresql://username:password@localhost:5432/ai_refactor_agent

# Redis
REDIS_URL=redis://localhost:6379

# AI Provider (choose one)
OPENAI_API_KEY=sk-your-openai-api-key
# GEMINI_API_KEY=your-gemini-api-key
LLM_PROVIDER=openai

# GitHub App (see step 4 below)
GITHUB_APP_ID=your-app-id
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nYour private key content\n-----END RSA PRIVATE KEY-----"
GITHUB_WEBHOOK_SECRET=your-webhook-secret

# GitLab (optional)
GITLAB_PERSONAL_TOKEN=your-gitlab-token
GITLAB_WEBHOOK_TOKEN=your-gitlab-webhook-token

# Dashboard
PUBLIC_DASHBOARD_ORIGIN=http://localhost:5173

# Security
SIGNING_SECRET=your-32-character-minimum-signing-secret
```

```bash
# apps/web/.env
VITE_API_BASE_URL=http://localhost:3000
```

### **2. Database Setup**

Run Prisma migrations to set up your database:

```bash
# Generate Prisma client
pnpm db:generate

# Run database migrations
pnpm db:migrate

# Optional: Seed with demo data
cd apps/server && pnpm db:seed
```

### **3. Start Development Servers**

Start all services in development mode:

```bash
# Start Redis, server, and web dashboard
pnpm dev:services

# Or start individually:
# pnpm start:server  # Server on http://localhost:3000
# pnpm start:web     # Dashboard on http://localhost:5173
```

### **4. Create GitHub App**

Set up GitHub integration for automated analysis:

1. **Create GitHub App:**
   - Go to [GitHub Developer Settings](https://github.com/settings/developers)
   - Click "New GitHub App"
   - Fill in basic information:
     - **Name:** `AI Refactor Agent`
     - **Webhook URL:** `https://your-domain.com/webhooks/github`
     - **Webhook Secret:** Generate a secure secret

2. **Configure Permissions:**
   - **Repository permissions:**
     - Contents: Read
     - Pull requests: Read and Write
     - Metadata: Read
   - **Subscribe to events:**
     - Pull request
     - Push

3. **Generate Private Key:**
   - Download the private key file
   - Add to your `.env` file as `GITHUB_PRIVATE_KEY`

4. **Install the App:**
   - Install on your repositories
   - Note the App ID for your `.env` file

📖 **Detailed setup guide:** [GitHub App Setup Guide](scripts/docs/GITHUB_APP_SETUP.md)

### **5. Configure Webhooks**

For local development, use a tunnel service like ngrok:

```bash
# Install ngrok
npm install -g ngrok

# Expose local server
ngrok http 3000

# Use the ngrok URL in your GitHub App webhook settings
# e.g., https://abc123.ngrok.io/webhooks/github
```

For production, ensure your webhook URL is:

- Publicly accessible via HTTPS
- Points to your server endpoint `/webhooks/github`

### **6. Run Analysis**

Trigger analysis by:

1. **Creating a Pull Request:**
   - Open a PR in a repository with the GitHub App installed
   - The agent will automatically analyze the changes

2. **Manual Analysis (API):**

   ```bash
   curl -X POST http://localhost:3000/api/repos \
     -H "Content-Type: application/json" \
     -d '{
       "provider": "github",
       "repoUrl": "https://github.com/owner/repo",
       "accessToken": "your-token"
     }'
   ```

3. **Pushing Code:**
   - Push commits to monitored repositories
   - Analysis will trigger automatically

### **7. View Dashboard**

Open the web dashboard to view results:

```bash
# Dashboard will be available at:
open http://localhost:5173
```

**Dashboard Features:**

- 📊 Repository analysis overview
- 🔍 Detailed suggestion breakdowns
- 📈 Code quality metrics
- 🎯 Prioritized improvement recommendations
- 📝 Diff previews and implementation guides

## 🏗️ **Architecture**

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   GitHub/GitLab │───▶│   Server API    │───▶│   AI Provider   │
│    Webhooks     │    │  (Express.js)   │    │ (OpenAI/Gemini) │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                       ┌─────────────────┐
                       │  Job Queue      │
                       │  (Redis/BullMQ) │
                       └─────────────────┘
                                │
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  Web Dashboard  │───▶│   Database      │◀───│  Analysis       │
│   (Vue 3)       │    │ (PostgreSQL)    │    │  Workers        │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🧪 **Testing**

Run the comprehensive test suite:

```bash
# Run all tests
pnpm test

# Run with coverage
pnpm test:coverage

# Run security tests
pnpm test security

# Run integration tests
pnpm test:integration
```

## 📦 **Building for Production**

Build and prepare for deployment:

```bash
# Build all packages
pnpm build

# Start production server
cd apps/server
NODE_ENV=production pnpm start

# Build and preview web dashboard
cd apps/web
pnpm build
pnpm preview
```

## 🐳 **Docker Deployment**

Deploy using Docker Compose:

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Scale workers
docker-compose up -d --scale worker=3
```

## 🛡️ **Security Features**

- **Helmet Security Headers** - CSP, HSTS, XSS protection
- **Request Size Limits** - 1MB for APIs, 5MB for webhooks
- **Input Validation** - Comprehensive Zod schemas for all routes
- **Webhook Verification** - Constant-time signature comparison
- **Rate Limiting** - Per-IP request throttling
- **CORS Protection** - Origin-based access control
- **IP Allowlisting** - Webhook endpoint protection

## 🔧 **Configuration**

### **Environment Variables**

| Variable                  | Description            | Required                  |
| ------------------------- | ---------------------- | ------------------------- |
| `PORT`                    | Server port            | No (default: 3000)        |
| `NODE_ENV`                | Environment            | No (default: development) |
| `DATABASE_URL`            | PostgreSQL connection  | Yes                       |
| `REDIS_URL`               | Redis connection       | Yes                       |
| `OPENAI_API_KEY`          | OpenAI API key         | Yes\*                     |
| `GEMINI_API_KEY`          | Google Gemini API key  | Yes\*                     |
| `LLM_PROVIDER`            | AI provider choice     | No (default: openai)      |
| `GITHUB_APP_ID`           | GitHub App ID          | Yes                       |
| `GITHUB_PRIVATE_KEY`      | GitHub App private key | Yes                       |
| `GITHUB_WEBHOOK_SECRET`   | GitHub webhook secret  | Yes                       |
| `GITLAB_PERSONAL_TOKEN`   | GitLab access token    | No                        |
| `PUBLIC_DASHBOARD_ORIGIN` | Dashboard URL          | Yes                       |
| `SIGNING_SECRET`          | JWT signing secret     | Yes                       |

\*Either OpenAI or Gemini API key is required

### **Supported Languages**

- **JavaScript/TypeScript** - Functions, classes, modules
- **Vue.js** - Components, Options API, Composition API
- **Python** - Functions, classes, async/await
- **More languages coming soon**

## 📚 **API Documentation**

### **Repository Management**

```bash
# Connect repository
POST /api/repos
{
  "provider": "github",
  "repoUrl": "https://github.com/owner/repo",
  "accessToken": "token"
}

# List repositories
GET /api/repos

# Get repository details
GET /api/repos/:id
```

### **Analysis Management**

```bash
# Create analysis
POST /api/analyses
{
  "repositoryId": "uuid",
  "commitSha": "abc123",
  "branch": "main"
}

# List analyses
GET /api/analyses?page=1&limit=20

# Get analysis results
GET /api/analyses/:id
```

### **Health Check**

```bash
# Server health
GET /health
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00Z",
  "services": {
    "database": "connected",
    "redis": "connected",
    "ai_provider": "available"
  }
}
```

## 🤝 **Contributing**

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and add tests
4. Run the test suite: `pnpm test`
5. Commit your changes: `git commit -m 'Add amazing feature'`
6. Push to the branch: `git push origin feature/amazing-feature`
7. Open a Pull Request

## 📄 **License**

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 **Support**

- 📖 **Documentation:** [Full Documentation](docs/)
- 🐛 **Issues:** [GitHub Issues](https://github.com/your-org/ai-refactor-agent/issues)
- 💬 **Discussions:**
  [GitHub Discussions](https://github.com/your-org/ai-refactor-agent/discussions)
- 📧 **Email:** support@your-domain.com

## 🏁 **What's Next?**

After completing the quickstart:

1. **Explore the Dashboard** - View analysis results and suggestions
2. **Configure Advanced Features** - Set up custom analysis rules
3. **Scale Your Setup** - Deploy workers and load balancing
4. **Integrate CI/CD** - Automate analysis in your development workflow
5. **Customize Suggestions** - Tune AI prompts for your coding standards

---

**🚀 Happy coding with AI-powered refactoring suggestions!**
