# Seed Demo Data

This document explains how to populate your AI Refactor Agent database with realistic demo data for
testing and UI demonstration purposes.

## Overview

The seed script creates a comprehensive set of sample data including:

- **3 Repositories** - Mix of GitHub and GitLab sources
- **4 Analyses** - Different statuses (completed, running, failed)
- **7 Suggestions** - Various refactoring types and severities
- **4 Documentation Artifacts** - JSDoc and Markdown examples

## Quick Start

### Using pnpm (Recommended)

```bash
# From workspace root
cd apps/server
pnpm db:seed
```

### Using npm

```bash
# From workspace root
cd apps/server
npm run db:seed
```

### Using Docker

```bash
# If using Docker compose
docker-compose exec server pnpm db:seed
```

## Sample Data Details

### Repositories

1. **demo-org/react-dashboard** (GitHub)
   - Complete analysis with multiple suggestions
   - Shows typical React component refactoring scenarios

2. **demo-team/api-service** (GitLab)
   - Running analysis (demonstrates in-progress state)
   - Backend service with API utilities

3. **opensource/vue-components** (GitHub)
   - Failed analysis (demonstrates error handling)
   - Vue.js component library example

### Analysis States

- **Completed**: 2 analyses with full suggestions and documentation
- **Running**: 1 analysis showing active processing state
- **Failed**: 1 analysis demonstrating error scenarios

### Suggestion Types

| Type       | Count | Description                  |
| ---------- | ----- | ---------------------------- |
| `refactor` | 6     | Code improvement suggestions |
| `docs`     | 1     | Documentation enhancement    |

### Severity Levels

- **Info**: 5 suggestions (general improvements)
- **Warn**: 2 suggestions (notable issues)

## Sample Suggestions Include

### React Best Practices

- Extract custom hooks for data fetching
- Optimize rendering with React.memo
- Add loading states for better UX
- Implement debouncing for search inputs

### Code Quality

- Error handling and retry logic
- Type safety improvements with Zod
- Performance optimizations

### Documentation

- Comprehensive JSDoc comments
- API documentation with examples
- Component usage examples

## Development Workflow

### Reset and Reseed

```bash
# Clear existing data and add fresh demo data
cd apps/server
pnpm db:seed
```

**Note**: The seed script automatically clears existing data before inserting new records.

### Verify Seeded Data

```bash
# Open Prisma Studio to view data
pnpm db:studio
```

Or check via API endpoints:

```bash
# List repositories
curl http://localhost:8080/api/repos

# Get analyses for a repository
curl http://localhost:8080/api/repos/{repoId}/analyses
```

## Customization

### Modifying Sample Data

Edit `apps/server/prisma/seed.ts` to:

- Add more repositories
- Create different analysis scenarios
- Include additional suggestion types
- Customize file paths and content

### Adding Your Own Data

```typescript
// Add to the repositories array in seed.ts
const customRepo = await prisma.repository.create({
  data: {
    provider: 'github',
    externalId: 'your-repo-id',
    name: 'your-org/your-repo',
    defaultBranch: 'main',
    installationId: 'your-installation-id',
  },
});
```

## Production Considerations

### Safety Features

- The seed script clears data before inserting (development only)
- Comment out the `deleteMany()` calls for production use
- Use environment variables to control seeding behavior

### Database Backup

Before seeding in any environment:

```bash
# SQLite backup
cp apps/server/prisma/dev.db apps/server/prisma/backup.db

# PostgreSQL backup
pg_dump your_database > backup.sql
```

## Integration with Development

### Auto-seed on Startup

Add to your development workflow:

```bash
# In dev-local.js or similar
pnpm db:push && pnpm db:seed && pnpm dev
```

### Docker Development

The Docker setup can automatically seed on container startup:

```dockerfile
# Add to Dockerfile
RUN pnpm db:seed
```

Or in docker-compose.yml:

```yaml
services:
  server:
    # ... other config
    command: sh -c "pnpm db:push && pnpm db:seed && pnpm start"
```

## Troubleshooting

### Common Issues

**Database locked error**:

```bash
# Stop any running processes first
pkill -f "tsx src/index.ts"
pnpm db:seed
```

**Schema mismatch**:

```bash
# Reset and regenerate
pnpm db:push
pnpm db:generate
pnpm db:seed
```

**Permission errors**:

```bash
# Check file permissions
ls -la prisma/
chmod +x prisma/seed.ts
```

### Verification Steps

1. Check record counts:

```sql
SELECT
  (SELECT COUNT(*) FROM Repository) as repositories,
  (SELECT COUNT(*) FROM Analysis) as analyses,
  (SELECT COUNT(*) FROM Suggestion) as suggestions,
  (SELECT COUNT(*) FROM DocArtifact) as doc_artifacts;
```

2. Verify relationships:

```sql
SELECT r.name, COUNT(a.id) as analysis_count
FROM Repository r
LEFT JOIN Analysis a ON r.id = a.repositoryId
GROUP BY r.id, r.name;
```

## Next Steps

After seeding data:

1. **Start the web interface** to view the demo data
2. **Test API endpoints** with the seeded repositories
3. **Run the analysis worker** to process the "running" analysis
4. **Explore the UI** with realistic data scenarios

The seeded data provides a comprehensive foundation for testing all aspects of the AI Refactor Agent
system!
