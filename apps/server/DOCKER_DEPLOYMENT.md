# Docker Deployment Guide for AI Refactor Agent Server

This guide covers Docker deployment options for the AI Refactor Agent server, from simple container
runs to full production orchestration.

## 🐳 **Quick Start**

### **Build and Run Server Only**

```bash
# Navigate to server directory
cd apps/server

# Build the Docker image
docker build -t ai-refactor-agent-server .

# Run with environment variables
docker run -d \
  --name ai-refactor-server \
  -p 8080:8080 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/db" \
  -e REDIS_URL="redis://host:6379" \
  ai-refactor-agent-server
```

### **Full Stack with Docker Compose**

```bash
# Start all services (server + database + redis)
docker-compose up -d

# View logs
docker-compose logs -f server

# Stop all services
docker-compose down
```

## 🏗️ **Docker Image Details**

### **Multi-Stage Build Process**

1. **Base Stage**: Node.js 20 Alpine with pnpm
2. **Dependencies Stage**: Install and cache dependencies
3. **Build Stage**: Generate Prisma client and build TypeScript
4. **Runtime Stage**: Minimal production image with built app

### **Image Specifications**

- **Base Image**: `node:20-alpine`
- **Package Manager**: pnpm (latest)
- **Runtime User**: non-root (nextjs:1001)
- **Working Directory**: `/app/apps/server`
- **Exposed Port**: `8080`
- **Health Check**: `/health` endpoint

### **Environment Variables**

#### **Required Variables**

```bash
# Database connection
DATABASE_URL=postgresql://user:password@host:5432/database

# Redis connection
REDIS_URL=redis://host:6379
```

#### **Optional Variables**

```bash
# Application settings
NODE_ENV=production
PORT=8080
LOG_LEVEL=info

# GitHub App configuration
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----..."
GITHUB_WEBHOOK_SECRET=webhook_secret

# LLM API keys
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=AI...
```

## 🚀 **Deployment Options**

### **Option 1: Standalone Container**

```bash
# Build image
docker build -t ai-refactor-agent:latest apps/server

# Run with external services
docker run -d \
  --name ai-refactor-server \
  --restart unless-stopped \
  -p 8080:8080 \
  -e DATABASE_URL="postgresql://user:pass@external-db:5432/ai_agent" \
  -e REDIS_URL="redis://external-redis:6379" \
  -e GITHUB_APP_ID="123456" \
  -e GITHUB_WEBHOOK_SECRET="secret" \
  --env-file .env \
  ai-refactor-agent:latest
```

### **Option 2: Docker Compose (Development)**

```bash
# Start development stack
docker-compose up -d

# Check service status
docker-compose ps

# View combined logs
docker-compose logs -f

# Scale server instances
docker-compose up -d --scale server=3
```

### **Option 3: Docker Compose (Production)**

```bash
# Production configuration with nginx proxy
docker-compose --profile proxy up -d

# Or with external database
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## ⚙️ **Configuration Files**

### **Environment File (`.env`)**

```bash
# Copy example and customize
cp .env.example .env

# Edit with your values
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA...
-----END RSA PRIVATE KEY-----"
GITHUB_WEBHOOK_SECRET=your_webhook_secret
OPENAI_API_KEY=sk-your_openai_key
GEMINI_API_KEY=your_gemini_key
LOG_LEVEL=info
```

### **Docker Compose Override**

Create `docker-compose.override.yml` for local customizations:

```yaml
version: '3.8'
services:
  server:
    ports:
      - '3000:8080' # Use different local port
    environment:
      LOG_LEVEL: debug
    volumes:
      - ./local-logs:/app/apps/server/logs
```

## 🔧 **Build Optimizations**

### **Multi-Architecture Build**

```bash
# Build for multiple platforms
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t ai-refactor-agent:multi-arch \
  --push \
  apps/server
```

### **Build Arguments**

```bash
# Custom build with arguments
docker build \
  --build-arg NODE_VERSION=20 \
  --build-arg PNPM_VERSION=8.15.0 \
  -t ai-refactor-agent:custom \
  apps/server
```

### **Layer Caching**

```bash
# Use BuildKit for better caching
DOCKER_BUILDKIT=1 docker build -t ai-refactor-agent apps/server

# Build with cache mount
docker build \
  --mount=type=cache,target=/root/.pnpm-store \
  -t ai-refactor-agent \
  apps/server
```

## 📊 **Monitoring & Logging**

### **Health Checks**

```bash
# Check container health
docker ps
# Look for "healthy" status

# Manual health check
curl http://localhost:8080/health
```

### **Log Management**

```bash
# View real-time logs
docker logs -f ai-refactor-server

# Export logs
docker logs ai-refactor-server > server.log 2>&1

# Log rotation (in docker-compose)
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

### **Resource Monitoring**

```bash
# Monitor resource usage
docker stats ai-refactor-server

# Set resource limits
docker run \
  --memory=512m \
  --cpus=1.0 \
  ai-refactor-agent
```

## 🔒 **Security Best Practices**

### **Container Security**

```dockerfile
# Use non-root user (already implemented)
USER nextjs

# Read-only filesystem where possible
docker run --read-only ai-refactor-agent

# Drop capabilities
docker run --cap-drop=ALL ai-refactor-agent
```

### **Secrets Management**

```bash
# Use Docker secrets
echo "sensitive_key" | docker secret create github_key -

# Mount in container
docker service create \
  --secret github_key \
  ai-refactor-agent
```

### **Network Security**

```bash
# Create isolated network
docker network create --driver bridge ai-refactor-net

# Run with custom network
docker run --network ai-refactor-net ai-refactor-agent
```

## 🚢 **Production Deployment**

### **Container Registry**

```bash
# Tag for registry
docker tag ai-refactor-agent:latest registry.company.com/ai-refactor-agent:v1.0.0

# Push to registry
docker push registry.company.com/ai-refactor-agent:v1.0.0

# Pull and run in production
docker pull registry.company.com/ai-refactor-agent:v1.0.0
docker run -d registry.company.com/ai-refactor-agent:v1.0.0
```

### **Kubernetes Deployment**

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ai-refactor-agent
spec:
  replicas: 3
  selector:
    matchLabels:
      app: ai-refactor-agent
  template:
    metadata:
      labels:
        app: ai-refactor-agent
    spec:
      containers:
        - name: server
          image: ai-refactor-agent:latest
          ports:
            - containerPort: 8080
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: db-secret
                  key: url
```

### **Docker Swarm**

```bash
# Initialize swarm
docker swarm init

# Deploy stack
docker stack deploy -c docker-compose.yml ai-refactor-stack

# Scale services
docker service scale ai-refactor-stack_server=3
```

## 🐛 **Troubleshooting**

### **Common Issues**

#### **Build Failures**

```bash
# Clear build cache
docker builder prune

# Build with verbose output
docker build --progress=plain -t ai-refactor-agent apps/server

# Check build context size
docker build --no-cache -t test . 2>&1 | grep "Sending build context"
```

#### **Runtime Issues**

```bash
# Check container logs
docker logs --details ai-refactor-server

# Inspect container
docker inspect ai-refactor-server

# Execute shell in container
docker exec -it ai-refactor-server sh
```

#### **Network Problems**

```bash
# Check network connectivity
docker exec ai-refactor-server ping postgres

# List networks
docker network ls

# Inspect network
docker network inspect ai-refactor-network
```

#### **Database Connection**

```bash
# Test database connection
docker exec ai-refactor-server node -e "
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.\$connect().then(() => console.log('DB OK')).catch(console.error);
"
```

### **Performance Issues**

```bash
# Check resource usage
docker stats --no-stream

# Analyze image layers
docker history ai-refactor-agent

# Profile container startup
time docker run --rm ai-refactor-agent node --version
```

## 📋 **Maintenance Commands**

### **Image Management**

```bash
# List images
docker images ai-refactor-agent

# Remove old images
docker image prune -f

# Clean up everything
docker system prune -a
```

### **Container Management**

```bash
# Restart container
docker restart ai-refactor-server

# Update container
docker pull ai-refactor-agent:latest
docker stop ai-refactor-server
docker rm ai-refactor-server
docker run -d --name ai-refactor-server ai-refactor-agent:latest
```

### **Backup & Restore**

```bash
# Backup database
docker exec postgres pg_dump -U ai_agent ai_refactor_agent > backup.sql

# Backup Redis
docker exec redis redis-cli BGSAVE

# Export container configuration
docker inspect ai-refactor-server > container-config.json
```

## ✅ **Deployment Checklist**

Before deploying to production:

- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] Redis connection tested
- [ ] Health checks responding
- [ ] Resource limits set
- [ ] Logging configured
- [ ] Monitoring enabled
- [ ] Backup strategy in place
- [ ] Security scan completed
- [ ] Load testing performed

---

**🐳 Your AI Refactor Agent is ready for containerized deployment!**

The Docker setup provides a production-ready, scalable foundation for deploying the AI Refactor
Agent across any Docker-compatible infrastructure.
