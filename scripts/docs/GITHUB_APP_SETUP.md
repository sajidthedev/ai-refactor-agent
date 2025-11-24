# GitHub App Setup Guide

This guide walks you through creating and configuring a GitHub App for the AI Refactor Agent to
enable automated code analysis and pull request interactions.

## 📋 **Prerequisites**

- GitHub account with admin access to your organization/repositories
- AI Refactor Agent server deployed and accessible via HTTPS
- Basic understanding of GitHub Apps and webhooks

## 🚀 **Step 1: Create a New GitHub App**

### **1.1 Navigate to GitHub App Creation**

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click **"GitHub Apps"** in the left sidebar
3. Click **"New GitHub App"**

### **1.2 Basic App Information**

Fill in the following required fields:

| Field                               | Value                                                 | Description                                   |
| ----------------------------------- | ----------------------------------------------------- | --------------------------------------------- |
| **GitHub App name**                 | `AI Refactor Agent`                                   | Unique name for your app                      |
| **Description**                     | `Automated code analysis and refactoring suggestions` | Brief description                             |
| **Homepage URL**                    | `https://your-domain.com`                             | Your application's homepage                   |
| **User authorization callback URL** | `https://your-domain.com/auth/callback`               | OAuth callback (optional)                     |
| **Setup URL**                       | _Leave empty_                                         | Not required for this integration             |
| **Webhook URL**                     | `https://your-domain.com/webhooks/github`             | **Critical: Must match your server endpoint** |
| **Webhook secret**                  | `your-secure-webhook-secret`                          | **Save this for .env configuration**          |

### **1.3 Repository Permissions**

Configure the following permissions for your GitHub App:

#### **Repository Permissions**

| Permission        | Access Level       | Purpose                                          |
| ----------------- | ------------------ | ------------------------------------------------ |
| **Contents**      | **Read**           | Read repository files and structure              |
| **Pull requests** | **Read and Write** | Read PR details, create comments, update status  |
| **Metadata**      | **Read**           | Access basic repository information              |
| **Issues**        | **Read**           | Read issue details (optional)                    |
| **Checks**        | **Write**          | Create check runs for analysis status (optional) |

#### **Organization Permissions** (if applicable)

| Permission  | Access Level | Purpose                                         |
| ----------- | ------------ | ----------------------------------------------- |
| **Members** | **Read**     | Read organization member information (optional) |

### **1.4 Subscribe to Events**

Enable the following webhook events:

#### **Required Events**

- ✅ **Pull request** - Trigger analysis on PR creation/updates
- ✅ **Push** - Trigger analysis on code pushes
- ✅ **Repository** - Handle repository changes

#### **Optional Events**

- ☑️ **Issues** - Handle issue-related events
- ☑️ **Issue comment** - Respond to issue comments
- ☑️ **Pull request review** - Handle PR review events
- ☑️ **Pull request review comment** - Handle PR review comments

### **1.5 App Visibility**

- **Where can this GitHub App be installed?**
  - Choose **"Only on this account"** for personal use
  - Choose **"Any account"** if you plan to distribute the app

## 🔑 **Step 2: Configure App Credentials**

### **2.1 Generate Private Key**

1. After creating the app, scroll down to **"Private keys"** section
2. Click **"Generate a private key"**
3. Download the `.pem` file (e.g., `your-app-name.2023-10-15.private-key.pem`)
4. **Keep this file secure** - it's needed for authentication

### **2.2 Copy App ID**

1. At the top of your GitHub App settings page, note the **App ID**
2. This will be a numeric value (e.g., `123456`)

### **2.3 Copy Webhook Secret**

1. Use the webhook secret you set during app creation
2. If you didn't set one, you can update it in the app settings

## ⚙️ **Step 3: Environment Configuration**

### **3.1 Update .env File**

Add the following variables to your `.env` file:

```bash
# GitHub App Configuration
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA...
[Your complete private key content]
...
-----END RSA PRIVATE KEY-----"
GITHUB_WEBHOOK_SECRET=your-secure-webhook-secret

# Server Configuration
PORT=3000
NODE_ENV=production

# Database (if using)
DATABASE_URL=postgresql://user:password@localhost:5432/ai_refactor_agent

# Redis (if using)
REDIS_URL=redis://localhost:6379

# LLM Configuration
OPENAI_API_KEY=your-openai-api-key
GEMINI_API_KEY=your-gemini-api-key
```

### **3.2 Private Key Format Options**

#### **Option A: Inline Private Key (Recommended for Production)**

```bash
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA...
[Complete key content with actual line breaks]
...
-----END RSA PRIVATE KEY-----"
```

#### **Option B: File Path (Recommended for Development)**

```bash
GITHUB_PRIVATE_KEY_PATH=./path/to/your-app-name.private-key.pem
```

## 🔧 **Step 4: Install the GitHub App**

### **4.1 Install to Your Account/Organization**

1. Go to your GitHub App settings page
2. Click **"Install App"** in the left sidebar
3. Choose the account/organization where you want to install
4. Select repositories:
   - **All repositories** (for organization-wide access)
   - **Only select repositories** (for specific repos)

### **4.2 Verify Installation**

1. Go to your repository settings
2. Navigate to **"Integrations & services"** → **"GitHub Apps"**
3. Confirm your app is listed and has appropriate permissions

## 🧪 **Step 5: Test the Integration**

### **5.1 Test Webhook Delivery**

1. Go to your GitHub App settings
2. Click **"Advanced"** in the left sidebar
3. Look for recent webhook deliveries
4. Create a test event (e.g., open a PR) and verify the webhook is received

### **5.2 Test Server Response**

Monitor your server logs for incoming webhook events:

```bash
# Check server logs
npm run start:dev

# Look for webhook events
tail -f logs/app.log | grep webhook
```

### **5.3 Verify API Access**

Test that your app can access the GitHub API:

```javascript
// Example API test
const { App } = require('@octokit/app');

const app = new App({
  appId: process.env.GITHUB_APP_ID,
  privateKey: process.env.GITHUB_PRIVATE_KEY,
});

// Test installation access
const installation = await app.getInstallationOctokit(installationId);
const { data: repos } = await installation.rest.apps.listReposAccessibleToInstallation();
console.log('Accessible repositories:', repos.repositories.length);
```

## 🔒 **Security Best Practices**

### **Private Key Security**

- ✅ Never commit private keys to version control
- ✅ Use environment variables or secure key management
- ✅ Rotate keys periodically
- ✅ Restrict file permissions on key files (`chmod 600`)

### **Webhook Security**

- ✅ Always verify webhook signatures
- ✅ Use HTTPS for webhook URLs
- ✅ Use strong, unique webhook secrets
- ✅ Implement request validation

### **Rate Limiting**

- ✅ Implement proper rate limiting for API calls
- ✅ Handle GitHub API rate limit responses gracefully
- ✅ Use conditional requests when possible

## 📚 **Configuration Examples**

### **Development Environment**

```bash
# .env.development
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY_PATH=./github-app-key.pem
GITHUB_WEBHOOK_SECRET=dev-webhook-secret
PORT=3000
NODE_ENV=development
```

### **Production Environment**

```bash
# .env.production
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----..."
GITHUB_WEBHOOK_SECRET=production-webhook-secret-very-secure
PORT=443
NODE_ENV=production
```

### **Docker Environment**

```dockerfile
# Dockerfile
ENV GITHUB_APP_ID=123456
ENV GITHUB_WEBHOOK_SECRET=container-webhook-secret

# Mount private key as secret
COPY --from=secrets github-app-key.pem /app/secrets/
ENV GITHUB_PRIVATE_KEY_PATH=/app/secrets/github-app-key.pem
```

## 🐛 **Troubleshooting**

### **Common Issues**

#### **Webhook Not Received**

- ✅ Check webhook URL is accessible publicly
- ✅ Verify SSL certificate is valid
- ✅ Check firewall and routing rules
- ✅ Review webhook delivery attempts in GitHub App settings

#### **Authentication Failures**

- ✅ Verify App ID is correct
- ✅ Check private key format and content
- ✅ Ensure private key matches the App ID
- ✅ Verify installation permissions

#### **Permission Errors**

- ✅ Check repository permissions in app settings
- ✅ Verify app is installed on the correct repositories
- ✅ Review organization/user permissions

### **Debug Commands**

```bash
# Test webhook endpoint
curl -X POST https://your-domain.com/webhooks/github \
  -H "Content-Type: application/json" \
  -d '{"test": "webhook"}'

# Verify environment variables
node -e "console.log('App ID:', process.env.GITHUB_APP_ID)"

# Test private key loading
node -e "console.log('Key loaded:', !!process.env.GITHUB_PRIVATE_KEY)"
```

## 📖 **Additional Resources**

- [GitHub Apps Documentation](https://docs.github.com/en/developers/apps/getting-started-with-apps)
- [Octokit.js Documentation](https://octokit.github.io/rest.js/)
- [Webhook Events Documentation](https://docs.github.com/en/developers/webhooks-and-events/webhooks/webhook-events-and-payloads)
- [GitHub API Rate Limiting](https://docs.github.com/en/rest/overview/resources-in-the-rest-api#rate-limiting)

## ✅ **Verification Checklist**

Before going live, ensure:

- [ ] GitHub App created with correct permissions
- [ ] Webhook URL configured and accessible
- [ ] Private key securely stored and accessible
- [ ] App ID and webhook secret in environment variables
- [ ] App installed on target repositories
- [ ] Webhook events properly subscribed
- [ ] Server responds to webhook test events
- [ ] API authentication working correctly
- [ ] Security measures implemented
- [ ] Error handling and logging configured

---

**🚀 Your GitHub App is now ready to power the AI Refactor Agent!**

The app will automatically receive webhook events for pull requests and pushes, enabling real-time
code analysis and intelligent refactoring suggestions.
