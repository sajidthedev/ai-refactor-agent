# Database Setup

This project uses Prisma ORM with SQLite by default (easily switchable to PostgreSQL).

## Models

### Repository

Tracks Git repositories from GitHub or GitLab:

- `provider`: "github" | "gitlab"
- `externalId`: External repository ID from the provider
- `name`: Repository name (e.g., "owner/repo")
- `defaultBranch`: Main branch name
- `installationId`: GitHub App installation ID (optional)
- `accessToken`: Access token for API calls (optional)

### Analysis

Tracks analysis runs on specific commits:

- `repositoryId`: Foreign key to Repository
- `commitSha`: Git commit SHA being analyzed
- `status`: "queued" | "running" | "completed" | "failed"
- `summary`: Optional summary of the analysis results

### Suggestion

Refactoring and documentation suggestions:

- `analysisId`: Foreign key to Analysis
- `filePath`: Path to the file within the repository
- `startLine`/`endLine`: Line range for the suggestion
- `kind`: "refactor" | "docs"
- `title`: Brief title of the suggestion
- `description`: Detailed description
- `diff`: Git diff or suggested changes
- `severity`: "info" | "warn" | "error"

### DocArtifact

Generated documentation artifacts:

- `analysisId`: Foreign key to Analysis
- `filePath`: Path to the file the documentation is for
- `format`: "jsdoc" | "docstring" | "markdown"
- `content`: Generated documentation content

## Database Commands

```bash
# Generate Prisma client
pnpm db:generate

# Push schema to database (for development)
pnpm db:push

# Create and run migrations (for production)
pnpm db:migrate

# Open Prisma Studio (database GUI)
pnpm db:studio

# Run database seed
pnpm db:seed
```

## Environment Setup

### SQLite (Default)

```env
DATABASE_URL="file:./dev.db"
```

### PostgreSQL (Production)

```env
DATABASE_URL="postgresql://username:password@localhost:5432/ai_refactor_agent"
```

To switch to PostgreSQL:

1. Update `DATABASE_URL` in your `.env` file
2. Change `provider` in `prisma/schema.prisma` from `"sqlite"` to `"postgresql"`
3. Run `pnpm db:generate` and `pnpm db:push`

## Indexes

The schema includes optimized indexes for:

- Repository lookups: `(provider, externalId)`
- Analysis queries: `(repositoryId, commitSha)`
- Suggestion filtering: `(analysisId)`, `(filePath)`
- DocArtifact filtering: `(analysisId)`, `(filePath)`
