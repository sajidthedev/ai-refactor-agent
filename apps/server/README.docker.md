# Docker Quick Reference - AI Refactor Agent Server

## 🚀 **Quick Commands**

### **Build & Run**

```bash
# Build image
docker build -t ai-refactor-agent .

# Run with external database
docker run -d \
  --name ai-refactor-server \
  -p 8080:8080 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/db" \
  -e REDIS_URL="redis://host:6379" \
  ai-refactor-agent

# Run full stack
docker-compose up -d
```

### **Environment Setup**

```bash
# Copy environment template
cp .env.example .env

# Edit with your values
nano .env

# Required variables:
# - DATABASE_URL
# - REDIS_URL
# - GITHUB_APP_ID (optional)
# - OPENAI_API_KEY (optional)
```

### **Health Check**

```bash
# Check if server is running
curl http://localhost:8080/health

# View logs
docker logs -f ai-refactor-server
```

## 📋 **Services**

| Service    | Port   | Purpose                  |
| ---------- | ------ | ------------------------ |
| Server     | 8080   | AI Refactor Agent API    |
| PostgreSQL | 5432   | Database                 |
| Redis      | 6379   | Cache & queues           |
| nginx      | 80/443 | Reverse proxy (optional) |

## 🔧 **Configuration**

### **Required Environment Variables**

- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string

### **Optional Environment Variables**

- `GITHUB_APP_ID`: GitHub App integration
- `GITHUB_PRIVATE_KEY`: GitHub App private key
- `OPENAI_API_KEY`: OpenAI API access
- `GEMINI_API_KEY`: Google Gemini access

## 🐛 **Troubleshooting**

### **Common Issues**

- **Port conflicts**: Change host port mapping
- **DB connection**: Check DATABASE_URL format
- **Build failures**: Clear Docker cache with `docker system prune`

### **Debug Commands**

```bash
# Container shell access
docker exec -it ai-refactor-server sh

# Check environment variables
docker exec ai-refactor-server env

# View detailed logs
docker logs --details ai-refactor-server
```

---

For complete documentation, see [DOCKER_DEPLOYMENT.md](./DOCKER_DEPLOYMENT.md)
