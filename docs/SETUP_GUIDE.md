# Setup Guide

Complete step-by-step guide to set up the DevOps Automation MCP Server.

## Step 1: Install Prerequisites

### Required Tools

Based on what you plan to use:

```bash
# Kubernetes (if managing K8s resources)
brew install kubectl  # macOS
# or: apt-get install kubectl  # Linux

# Terraform (if managing infrastructure)
brew install terraform
# or: apt-get install terraform

# AWS CLI (if using AWS)
brew install awscli
# or: pip install awscli

# Google Cloud CLI (if using GCP)
brew install google-cloud-sdk

# Azure CLI (if using Azure)
brew install azure-cli
```

### Node.js

Ensure you have Node.js 18+ installed:

```bash
node --version  # Should be v18 or higher
npm --version
```

## Step 2: Clone and Build

```bash
# Clone the repository
git clone https://github.com/your-org/ai-devops-automation-agent.git
cd ai-devops-automation-agent

# Install dependencies
npm install

# Build the TypeScript code
npm run build

# Verify build succeeded
ls build/index.js  # Should exist
```

## Step 3: Configure Credentials

### Create .env File

```bash
cp .env.example .env
```

### Add Your Credentials

Edit `.env` and add your actual credentials:

```bash
# Kubernetes - use your existing kubeconfig
KUBECONFIG=/Users/yourname/.kube/config

# AWS - create IAM user with appropriate permissions
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1

# Prometheus - your Prometheus server URL
PROMETHEUS_URL=http://prometheus.yourcompany.com:9090

# Datadog - get from Datadog UI > Integrations > APIs
DATADOG_API_KEY=...
DATADOG_APP_KEY=...

# GitHub - create token at github.com/settings/tokens
GITHUB_TOKEN=ghp_...

# Enable features
ENABLE_INFRASTRUCTURE=true
ENABLE_MONITORING=true
ENABLE_INCIDENT_RESPONSE=true
ENABLE_LOG_ANALYSIS=true
ENABLE_CICD=true
ENABLE_DANGEROUS_OPS=false  # Start with false for safety
```

## Step 4: Test the Server

Test that the server starts correctly:

```bash
# Run the server
node build/index.js

# You should see:
# "DevOps Automation MCP Server running on stdio"

# Press Ctrl+C to stop
```

## Step 5: Configure Claude Desktop

### Find Config File

- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **Linux**: `~/.config/Claude/claude_desktop_config.json`

### Add MCP Server

```json
{
  "mcpServers": {
    "devops-automation": {
      "command": "node",
      "args": ["/absolute/path/to/ai-devops-automation-agent/build/index.js"]
    }
  }
}
```

**Important**: Use the absolute path, not relative path!

### Restart Claude Desktop

1. Quit Claude Desktop completely
2. Reopen Claude Desktop
3. Look for the MCP server icon in the bottom right

## Step 6: Test with Claude

Try these prompts:

### Test 1: List Tools

```
What tools do you have available from the devops-automation MCP server?
```

Claude should list all 40+ tools.

### Test 2: Simple Query (Read-Only)

```
List all Kubernetes namespaces
```

Claude should use the `list_k8s_resources` tool.

### Test 3: Monitoring

```
Check if there are any critical alerts firing
```

Claude should use `check_critical_alerts`.

## Step 7: VS Code Setup (Optional)

If using VS Code with Cline or similar MCP-compatible extension:

1. Install the extension
2. Add MCP server to settings:

```json
{
  "mcp.servers": {
    "devops-automation": {
      "command": "node",
      "args": ["/absolute/path/to/build/index.js"]
    }
  }
}
```

## Step 8: Configure for Your Environment

### For Staging Environment

Create `.env.staging`:

```bash
KUBECONFIG=/path/to/staging-kubeconfig
PROMETHEUS_URL=http://prometheus.staging.company.com
ENABLE_DANGEROUS_OPS=false  # Keep false in staging
```

### For Production Environment

Create `.env.production`:

```bash
KUBECONFIG=/path/to/production-kubeconfig
PROMETHEUS_URL=http://prometheus.prod.company.com
ENABLE_DANGEROUS_OPS=true  # Only if needed and approved
```

Run with specific env file:

```bash
# Load production config
cp .env.production .env
node build/index.js
```

## Troubleshooting

### Issue: "kubectl not found"

**Solution**: Install kubectl or add to PATH

```bash
which kubectl  # Should show path
export PATH=$PATH:/usr/local/bin  # Add to PATH if needed
```

### Issue: "Terraform is not installed"

**Solution**: Install Terraform or disable infrastructure features

```bash
# Option 1: Install Terraform
brew install terraform

# Option 2: Disable in .env
ENABLE_INFRASTRUCTURE=false
```

### Issue: "AWS credentials not configured"

**Solution**: Set up AWS credentials

```bash
# Configure AWS CLI
aws configure

# Or add to .env
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

### Issue: "Prometheus query failed"

**Solution**: Check Prometheus URL is accessible

```bash
# Test connectivity
curl http://your-prometheus-url:9090/api/v1/status/config

# Update .env with correct URL
PROMETHEUS_URL=http://correct-url:9090
```

### Issue: "Permission denied" errors

**Solution**: Check Kubernetes permissions

```bash
# Test kubectl access
kubectl auth can-i get pods --all-namespaces

# Create ClusterRole if needed (ask cluster admin)
```

## Security Checklist

Before using in production:

- [ ] Credentials stored in `.env` (not committed to git)
- [ ] `.env` added to `.gitignore`
- [ ] Using least-privilege IAM roles
- [ ] `ENABLE_DANGEROUS_OPS` is false unless required
- [ ] Audit logging enabled
- [ ] Network policies configured (if using K8s)
- [ ] MCP server runs in secure environment
- [ ] Regular credential rotation scheduled

## Next Steps

1. Read `TOOL_REFERENCE.md` for detailed tool documentation
2. Check `EXAMPLES.md` for real-world usage examples
3. Review `SECURITY.md` for security best practices
4. Start with read-only operations before enabling dangerous ops

## Getting Help

- Check the main `README.md` for architecture overview
- Review logs in Claude Desktop developer console
- Test tools individually before using in automation
- Start with staging environment before production

## Production Deployment

For production deployment:

1. Run as systemd service (Linux) or launchd (macOS)
2. Use secrets manager for credentials (not .env file)
3. Enable comprehensive audit logging
4. Set up monitoring for the MCP server itself
5. Implement rate limiting for tool calls
6. Regular security reviews

Example systemd service:

```ini
[Unit]
Description=DevOps Automation MCP Server
After=network.target

[Service]
Type=simple
User=mcp-server
WorkingDirectory=/opt/devops-mcp
EnvironmentFile=/etc/devops-mcp/.env
ExecStart=/usr/bin/node /opt/devops-mcp/build/index.js
Restart=always

[Install]
WantedBy=multi-user.target
```
