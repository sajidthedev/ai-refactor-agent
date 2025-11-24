# Multi-stage Dockerfile for AI Refactor Agent Web Frontend
# Builds Vite application and serves with Node.js

# =============================================================================
# Stage 1: Base Node.js with pnpm
# =============================================================================
FROM node:20-alpine AS base

# Install pnpm globally
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apk add --no-cache dumb-init

# =============================================================================
# Stage 2: Dependencies Installation
# =============================================================================
FROM base AS deps

# Copy workspace configuration
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy web package.json for dependency resolution
COPY apps/web/package.json ./apps/web/

# Copy shared packages if they exist
COPY packages ./packages

# Fetch dependencies
RUN pnpm fetch --ignore-scripts

# Install dependencies
RUN pnpm install --frozen-lockfile --ignore-scripts

# =============================================================================
# Stage 3: Build Stage
# =============================================================================
FROM deps AS build

# Copy source code
COPY apps/web ./apps/web
COPY packages ./packages

# Set working directory to web
WORKDIR /app/apps/web

# Build the application for preview
RUN pnpm run build

# =============================================================================
# Stage 4: Production Runtime
# =============================================================================
FROM node:20-alpine AS runtime

# Install production dependencies
RUN apk add --no-cache dumb-init

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Set working directory
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy package files
COPY --from=deps /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=deps /app/apps/web/package.json ./apps/web/

# Install only production dependencies
RUN pnpm fetch --prod --ignore-scripts && \
    pnpm install --frozen-lockfile --prod --ignore-scripts && \
    pnpm store prune

# Copy built application
COPY --from=build --chown=nextjs:nodejs /app/apps/web/dist ./apps/web/dist

# Set up environment
ENV NODE_ENV=production
ENV PORT=4173

# Expose the application port
EXPOSE 4173

# Switch to non-root user
USER nextjs

# Set working directory to web
WORKDIR /app/apps/web

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
    CMD node -e "http.get('http://localhost:4173', (res) => process.exit(res.statusCode === 200 ? 0 : 1))" || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the Vite preview server
CMD ["pnpm", "run", "preview", "--host", "0.0.0.0", "--port", "4173"]
