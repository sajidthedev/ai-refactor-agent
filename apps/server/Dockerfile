# Multi-stage Dockerfile for AI Refactor Agent Server
# Optimized for production deployment with minimal image size

# =============================================================================
# Stage 1: Base Node.js with pnpm
# =============================================================================
FROM node:20-alpine AS base

# Install pnpm globally
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Install necessary system dependencies
RUN apk add --no-cache \
    dumb-init \
    python3 \
    make \
    g++ \
    && rm -rf /var/cache/apk/*

# =============================================================================
# Stage 2: Dependencies Installation
# =============================================================================
FROM base AS deps

# Copy workspace configuration
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy server package.json for dependency resolution
COPY apps/server/package.json ./apps/server/

# Copy shared packages if they exist
COPY packages/shared/package.json ./packages/shared/ 2>/dev/null || true

# Fetch dependencies (this step is cached when lock file doesn't change)
RUN pnpm fetch --ignore-scripts

# Install dependencies for production
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

# Install dev dependencies needed for build
RUN pnpm install --frozen-lockfile --ignore-scripts

# =============================================================================
# Stage 3: Build Stage
# =============================================================================
FROM deps AS build

# Copy source code
COPY apps/server ./apps/server
COPY packages/ ./packages/ 2>/dev/null || true

# Set working directory to server
WORKDIR /app/apps/server

# Generate Prisma client
RUN pnpm run db:generate

# Build the application
RUN pnpm run build

# =============================================================================
# Stage 4: Production Runtime
# =============================================================================
FROM node:20-alpine AS runtime

# Install production dependencies only
RUN apk add --no-cache \
    dumb-init \
    && rm -rf /var/cache/apk/*

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Set working directory
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy package files for production install
COPY --from=deps /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=deps /app/apps/server/package.json ./apps/server/

# Install only production dependencies
RUN pnpm fetch --prod --ignore-scripts && \
    pnpm install --frozen-lockfile --prod --ignore-scripts && \
    pnpm store prune

# Copy built application
COPY --from=build --chown=nextjs:nodejs /app/apps/server/dist ./apps/server/dist
COPY --from=build --chown=nextjs:nodejs /app/apps/server/prisma ./apps/server/prisma

# Copy any necessary runtime files
COPY --from=build --chown=nextjs:nodejs /app/apps/server/package.json ./apps/server/

# Set up environment
ENV NODE_ENV=production
ENV PORT=8080

# Expose the application port
EXPOSE 8080

# Switch to non-root user
USER nextjs

# Set working directory to server
WORKDIR /app/apps/server

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "http.get('http://localhost:8080/health', (res) => process.exit(res.statusCode === 200 ? 0 : 1))" || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the application
CMD ["node", "dist/index.js"]
