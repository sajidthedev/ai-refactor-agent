# Docker Compose - Complete AI Refactor Agent Stack

This Docker Compose setup provides a complete development and production environment for the AI
Refactor Agent with all services.

## 🚀 **Services Overview**

| Service    | Container          | Port | Description                    |
| ---------- | ------------------ | ---- | ------------------------------ |
| **server** | ai-refactor-server | 8080 | Express API server             |
| **worker** | ai-refactor-worker | -    | Background job worker          |
| **redis**  | ai-refactor-redis  | 6379 | Cache & job queue              |
| **web**    | ai-refactor-web    | 4173 | Vue.js frontend (Vite preview) |

## 🛠️ **Quick Start**

### **1. Environment Setup**

```bash
# Copy environment template
cp .env.example .env

# Edit with your configuration
nano .env
```

### **2. Start All Services**

```bash
# Start complete stack
docker-compose up -d

# View logs
docker-compose logs -f

# Check status
docker-compose ps
```

### **3. Access Applications**

- **Web Frontend**: http://localhost:4173
- **API Server**: http://localhost:8080
- **API Health**: http://localhost:8080/health
- **Redis**: localhost:6379

## ⚙️ **Service Details**

### **Server Service**

- **Image**: Built from `apps/server/Dockerfile`
- **Purpose**: REST API, webhook endpoints, job scheduling
- **Database**: SQLite (file-based, shared with worker)
- **Health Check**: `/health` endpoint

### **Worker Service**

- **Image**: Same as server (`apps/server/Dockerfile`)
- **Purpose**: Background job processing (analysis, LLM requests)
- **Environment**: `WORKER=1` (enables worker mode)
- **Database**: Shared SQLite with server via volume

### **Redis Service**

- **Image**: `redis:7-alpine`
- **Purpose**: Job queue (BullMQ), caching, session storage
- **Persistence**: Append-only file (AOF)
- **Memory**: Limited to 512MB with LRU eviction

### **Web Service**

- **Image**: Built from `apps/web/Dockerfile`
- **Purpose**: Vue.js dashboard served with Vite preview
- **Build**: Production build with TypeScript compilation
- **API Connection**: Internal network to server container

## 🔧 **Configuration**

### **Environment Variables**

```bash
# GitHub App (for webhook integration)
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----..."
GITHUB_WEBHOOK_SECRET=your_webhook_secret

# LLM APIs
OPENAI_API_KEY=sk-your_openai_key
GEMINI_API_KEY=your_gemini_key

# Logging
LOG_LEVEL=info
```

### **Database Configuration**

- **Default**: SQLite file database (shared volume)
- **Location**: `/app/data/app.db` (inside containers)
- **Persistence**: `server_data` Docker volume

### **Networking**

- **Network**: `ai-refactor-network` (172.20.0.0/16)
- **Internal Communication**: Service names as hostnames
- **External Access**: Only specified ports exposed

## 📊 **Development Workflow**

### **Local Development**

```bash
# Start services for development
docker-compose up -d

# View real-time logs
docker-compose logs -f server worker

# Restart specific service
docker-compose restart server

# Scale worker instances
docker-compose up -d --scale worker=3
```

### **Code Changes**

```bash
# Rebuild after code changes
docker-compose build server worker web

# Rebuild specific service
docker-compose build server

# Restart with new image
docker-compose up -d --force-recreate server
```

### **Database Management**

```bash
# Access server container
docker exec -it ai-refactor-server sh

# Run Prisma commands
docker exec ai-refactor-server npx prisma migrate dev
docker exec ai-refactor-server npx prisma db push
```

## 🔍 **Monitoring & Debugging**

### **Health Checks**

```bash
# Check service health
docker-compose ps

# Manual health checks
curl http://localhost:8080/health  # Server
curl http://localhost:4173         # Web
redis-cli -h localhost ping        # Redis
```

### **Logs & Debugging**

```bash
# View all logs
docker-compose logs

# Follow specific service logs
docker-compose logs -f server
docker-compose logs -f worker

# Export logs
docker-compose logs > docker-logs.txt
```

### **Resource Monitoring**

```bash
# Monitor resource usage
docker stats

# View container details
docker inspect ai-refactor-server
```

## 🔄 **Job Processing**

### **Worker Architecture**

- **Server**: Receives webhooks, schedules jobs in Redis queue
- **Worker**: Processes jobs from Redis queue in background
- **Redis**: Acts as job queue with BullMQ

### **Job Flow**

1. GitHub webhook → Server
2. Server validates and queues job → Redis
3. Worker picks up job → Processes analysis
4. Results stored → Database
5. Webhook response → GitHub

### **Scaling Workers**

```bash
# Run multiple worker instances
docker-compose up -d --scale worker=5

# Check worker status
docker-compose ps worker
```

## 🐛 **Troubleshooting**

### **Common Issues**

#### **Service Won't Start**

```bash
# Check logs for errors
docker-compose logs service_name

# Rebuild image
docker-compose build service_name

# Remove and recreate
docker-compose down
docker-compose up -d
```

#### **Database Connection Issues**

```bash
# Check SQLite file permissions
docker exec ai-refactor-server ls -la /app/data/

# Verify volume mount
docker volume inspect ai-refactor-agent_server_data
```

#### **Worker Not Processing Jobs**

```bash
# Check worker logs
docker-compose logs -f worker

# Verify Redis connection
docker exec ai-refactor-worker redis-cli -h redis ping

# Check job queue status
docker exec ai-refactor-redis redis-cli LLEN bull:default:waiting
```

#### **Web Frontend Issues**

```bash
# Check if API is accessible from web container
docker exec ai-refactor-web wget -O- http://server:8080/health

# Verify build artifacts
docker exec ai-refactor-web ls -la /app/apps/web/dist/
```

### **Network Debugging**

```bash
# Test internal connectivity
docker exec ai-refactor-web ping server
docker exec ai-refactor-server ping redis

# Check network configuration
docker network inspect ai-refactor-agent_ai-refactor-network
```

## 🚀 **Production Deployment**

### **Environment Preparation**

```bash
# Set production environment
NODE_ENV=production

# Use stronger secrets
GITHUB_WEBHOOK_SECRET=very-secure-production-secret

# Configure proper logging
LOG_LEVEL=warn
```

### **Resource Limits**

```yaml
# Add to docker-compose.yml services
deploy:
  resources:
    limits:
      memory: 512M
      cpus: '0.5'
    reservations:
      memory: 256M
      cpus: '0.25'
```

### **Security Considerations**

- Use Docker secrets for sensitive data
- Run containers as non-root users (already configured)
- Implement proper firewall rules
- Use HTTPS in production (add reverse proxy)

## 📋 **Maintenance Commands**

### **Backup & Restore**

```bash
# Backup SQLite database
docker cp ai-refactor-server:/app/data/app.db ./backup-$(date +%Y%m%d).db

# Backup Redis data
docker exec ai-refactor-redis redis-cli BGSAVE
docker cp ai-refactor-redis:/data/dump.rdb ./redis-backup-$(date +%Y%m%d).rdb
```

### **Updates & Cleanup**

```bash
# Update images
docker-compose pull

# Clean up unused resources
docker system prune -f

# Remove volumes (careful!)
docker-compose down -v
```

## ✅ **Service Health Checklist**

- [ ] All services show "healthy" status: `docker-compose ps`
- [ ] Web frontend accessible: http://localhost:4173
- [ ] API server responding: http://localhost:8080/health
- [ ] Redis accepting connections: `redis-cli ping`
- [ ] Worker processing jobs: Check logs for job processing
- [ ] Database accessible: SQLite file exists and readable
- [ ] Internal networking: Services can communicate
- [ ] External access: Ports properly exposed

---

**🐳 Your complete AI Refactor Agent stack is ready!**

This Docker Compose setup provides a production-ready, scalable environment for the complete AI
Refactor Agent application.
