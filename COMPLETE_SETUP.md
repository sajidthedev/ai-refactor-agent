# AI Refactor Agent - Complete Setup Guide

This monorepo contains a complete AI-powered code analysis and refactoring system with a Vue 3
dashboard.

## 🏗️ Architecture

```
ai-refactor-agent/
├── apps/
│   ├── server/          # Express.js API with worker queues
│   └── web/            # Vue 3 dashboard with Vite
├── packages/
│   └── shared/         # Shared types and utilities
├── dev.js             # Development environment script
└── package.json       # Monorepo configuration
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- npm or pnpm
- Redis server
- PostgreSQL database

### 1. Environment Setup

Create `.env` files in both applications:

**apps/server/.env:**

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/ai_refactor_agent"
REDIS_URL="redis://localhost:6379"

# AI APIs
OPENAI_API_KEY="your-openai-api-key"
GEMINI_API_KEY="your-gemini-api-key"
LLM_PROVIDER="openai"

# GitHub App
GITHUB_APP_ID="your-github-app-id"
GITHUB_PRIVATE_KEY="your-github-private-key"
GITHUB_WEBHOOK_SECRET="your-github-webhook-secret"

# GitLab
GITLAB_PERSONAL_TOKEN="your-gitlab-token"
GITLAB_WEBHOOK_TOKEN="your-gitlab-webhook-token"

# Security & Configuration
SIGNING_SECRET="your-32-character-or-longer-secret-key-here"
PUBLIC_DASHBOARD_ORIGIN="http://localhost:5173"
NODE_ENV="development"
PORT="3000"
```

**apps/web/.env.local:**

```bash
# Must match the server's SIGNING_SECRET
VITE_SIGNING_SECRET="your-32-character-or-longer-secret-key-here"
```

### 2. Installation

```bash
# Install all dependencies
npm install

# Install server dependencies
cd apps/server && npm install

# Install web dependencies
cd apps/web && npm install
```

### 3. Database Setup

```bash
cd apps/server

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev

# Seed database (optional)
npx prisma db seed
```

### 4. Start Development Environment

```bash
# From project root - starts both server and web app
npm run dev

# Or start individually:
npm run start:server  # Server on :3000
npm run start:web     # Web app on :5173
```

## 📱 Vue 3 Dashboard Features

### 🏠 Dashboard Page (`/`)

- **Repository Overview**: Connected repositories with quick stats
- **Analysis Summary**: Recent analyses with status indicators
- **Quick Actions**: One-click analysis creation and repository connection
- **Real-time Updates**: Live status updates for running analyses

### 🔗 Repository Connection (`/repos/connect`)

- **Multi-Provider Support**: GitHub and GitLab integration
- **Auto-Detection**: Automatic provider detection from URL
- **Validation**: Real-time URL and credential validation
- **Setup Guide**: Step-by-step connection instructions

### 📊 Analysis Management (`/analyses`)

- **Comprehensive Filtering**: Status, repository, and date filters
- **Progress Tracking**: Real-time progress for running analyses
- **Result Access**: Download suggestions and documentation
- **Bulk Operations**: Multiple analysis management
- **Detailed Views**: Analysis results with suggestions and artifacts

## 🛠️ Technical Stack

### Backend (Express.js)

- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Queue**: Redis with Bull for job processing
- **Authentication**: Bearer token with signing secret
- **AI Integration**: OpenAI GPT-4 and Google Gemini
- **Git Integration**: GitHub App and GitLab API

### Frontend (Vue 3)

- **Framework**: Vue 3 with Composition API
- **Build Tool**: Vite with TypeScript
- **Styling**: Tailwind CSS with custom components
- **State Management**: Pinia stores
- **Routing**: Vue Router with TypeScript
- **UI Components**: Headless UI and Heroicons
- **HTTP Client**: Axios with interceptors

## 🔐 Authentication

The system uses bearer token authentication:

1. **Server**: Validates `Authorization: Bearer <SIGNING_SECRET>` headers
2. **Dashboard**: Includes bearer token in all API requests
3. **Public Endpoints**: Health checks and webhooks bypass authentication
4. **Protected Routes**: All `/api/*` endpoints except health require authentication

## 🔄 API Integration

### Protected Endpoints

```typescript
// Repository management
GET    /api/repos              # List repositories
POST   /api/repos/connect      # Connect new repository
GET    /api/repos/:id          # Repository details

// Analysis operations
POST   /api/repos/:id/analyses # Create analysis
GET    /api/repos/:id/analyses # Repository analyses
GET    /api/analyses/:id       # Analysis details
```

### Public Endpoints

```typescript
GET    /api/health             # System health
POST   /webhooks/github        # GitHub webhooks
POST   /webhooks/gitlab        # GitLab webhooks
```

## 🎨 UI Components

### Button Components

```vue
<button class="btn btn-primary">Primary Action</button>
<button class="btn btn-secondary">Secondary</button>
<button class="btn btn-outline">Outlined</button>
```

### Card Layout

```vue
<div class="card">
  <h3>Card Title</h3>
  <p>Card content...</p>
</div>
```

### Form Elements

```vue
<label class="label">Input Label</label>
<input class="input" type="text" placeholder="Enter value" />
```

## 📊 State Management

### Repository Store

```typescript
const repositoryStore = useRepositoryStore();

// Actions
await repositoryStore.fetchRepositories();
await repositoryStore.connectRepository(url, provider);
await repositoryStore.fetchRepository(id);

// State
repositoryStore.repositories; // Repository list
repositoryStore.currentRepository; // Active repository
repositoryStore.loading; // Loading state
repositoryStore.error; // Error messages
```

### Analysis Store

```typescript
const analysisStore = useAnalysisStore()

// Actions
await analysisStore.fetchAnalyses(repositoryId?)
await analysisStore.createAnalysis(repositoryId, options)
await analysisStore.fetchAnalysis(id)

// State
analysisStore.analyses          // Analysis list
analysisStore.currentAnalysis   // Active analysis
analysisStore.completedAnalyses // Filtered completed
analysisStore.runningAnalyses   // Filtered running
```

## 🔧 Development

### Available Scripts

```bash
# Root project
npm run dev              # Start both server and web
npm run build           # Build all packages
npm run lint            # Lint all packages

# Server (apps/server)
npm run dev             # Start development server
npm run build           # Build for production
npm run test            # Run tests

# Web (apps/web)
npm run dev             # Start Vite dev server
npm run build           # Build for production
npm run preview         # Preview production build
npm run type-check      # TypeScript checking
```

### Hot Reload

- **Backend**: Nodemon restarts on file changes
- **Frontend**: Vite HMR for instant updates
- **Proxy**: Vite proxies `/api` requests to Express server

## 🚀 Production Deployment

### Server Deployment

```bash
cd apps/server
npm run build           # Build TypeScript
npm start              # Start production server
```

### Web Deployment

```bash
cd apps/web
npm run build          # Build for production
# Deploy dist/ folder to web server
```

### Environment Variables

- Set production values for all environment variables
- Use secure secrets (32+ characters for SIGNING_SECRET)
- Configure CORS and security headers
- Set up SSL/HTTPS for production

## 📝 API Usage Examples

### Connecting Repository

```bash
curl -X POST http://localhost:3000/api/repos/connect \
  -H "Authorization: Bearer your-signing-secret" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://github.com/user/repo","provider":"github"}'
```

### Creating Analysis

```bash
curl -X POST http://localhost:3000/api/repos/123/analyses \
  -H "Authorization: Bearer your-signing-secret" \
  -H "Content-Type: application/json" \
  -d '{"branch":"main"}'
```

### Health Check (Public)

```bash
curl http://localhost:3000/api/health
```

## 🐛 Troubleshooting

### Common Issues

**1. Authentication Errors**

- Verify `SIGNING_SECRET` matches between server and web
- Check Authorization header format: `Bearer <token>`
- Ensure token is 32+ characters

**2. Database Connection**

- Verify PostgreSQL is running
- Check `DATABASE_URL` format and credentials
- Run `npx prisma migrate dev` to update schema

**3. Redis Connection**

- Ensure Redis server is running
- Verify `REDIS_URL` connection string
- Check Redis logs for connection errors

**4. Build Errors**

- Clear node_modules and reinstall dependencies
- Check for TypeScript errors with `npm run type-check`
- Verify all environment variables are set

**5. API Proxy Issues**

- Ensure server is running on port 3000
- Check Vite proxy configuration in `vite.config.ts`
- Verify no CORS issues in browser console

## 📋 Feature Roadmap

- [ ] Real-time WebSocket updates for analysis progress
- [ ] Batch analysis operations
- [ ] Analysis result comparison
- [ ] Custom analysis templates
- [ ] Team collaboration features
- [ ] Advanced filtering and search
- [ ] Notification system
- [ ] Analysis history and versioning

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/new-feature`
3. Make changes and test thoroughly
4. Commit: `git commit -am 'Add new feature'`
5. Push: `git push origin feature/new-feature`
6. Submit pull request

## 📄 License

This project is part of the AI Refactor Agent monorepo. See LICENSE file for details.
