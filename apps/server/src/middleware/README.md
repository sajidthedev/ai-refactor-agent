# Authentication Middleware

This module provides bearer token authentication for the AI Refactor Agent API.

## Overview

The authentication system protects all `/api` routes except for:

- `/api/health` - Health check endpoint (public)
- `/webhooks/*` - Webhook endpoints (use their own authentication)

## Environment Setup

Make sure you have the `SIGNING_SECRET` environment variable set in your `.env` file:

```bash
SIGNING_SECRET=your-32-character-or-longer-secret-key-here
```

The secret must be at least 32 characters long for security.

## Usage

### Making Authenticated Requests

Include the bearer token in the Authorization header:

```bash
# Example API calls
curl -H "Authorization: Bearer YOUR_SIGNING_SECRET" http://localhost:3000/api/repos

curl -H "Authorization: Bearer YOUR_SIGNING_SECRET" \
     -H "Content-Type: application/json" \
     -d '{"url":"https://github.com/user/repo","provider":"github"}' \
     http://localhost:3000/api/repos/connect
```

### Protected Endpoints

The following endpoints require authentication:

- `GET /api` - API overview
- `POST /api/repos/connect` - Connect a repository
- `GET /api/repos` - List repositories
- `GET /api/repos/:id` - Get repository details
- `POST /api/repos/:id/analyses` - Create analysis
- `GET /api/repos/:id/analyses` - List repository analyses
- `GET /api/analyses/:id` - Get analysis details

### Public Endpoints

These endpoints do NOT require authentication:

- `GET /api/health` - Health check
- `POST /webhooks/github` - GitHub webhooks
- `POST /webhooks/gitlab` - GitLab webhooks
- `GET /webhooks/*/health` - Webhook health checks

## Middleware Functions

### `bearerTokenAuth`

Strict authentication middleware that rejects requests without valid tokens.

### `optionalAuth`

Flexible middleware that sets `req.isAuthenticated` but doesn't reject requests.

### `requireAuth`

Helper middleware to check authentication status (use after `optionalAuth`).

## Error Responses

Invalid authentication returns HTTP 401 with JSON:

```json
{
  "error": "Unauthorized",
  "message": "Specific error message",
  "timestamp": "2024-10-15T10:30:00.000Z"
}
```

## Security Notes

- The SIGNING_SECRET is compared directly with the bearer token
- Tokens are case-sensitive
- Use HTTPS in production to protect tokens in transit
- Rotate the SIGNING_SECRET regularly
- Store the secret securely (environment variables, secret management)
