# DevOps Automation MCP Server

A comprehensive **Model Context Protocol (MCP)** server designed for DevOps and SRE automation. This server enables AI assistants like Claude to manage infrastructure, monitor systems, respond to incidents, analyze logs, and handle CI/CD operations.

## What is This?

This is a **production-ready MCP server** that gives AI assistants the ability to act as a junior DevOps/SRE engineer. It can:

- **Provision and manage infrastructure** (Terraform, Kubernetes, AWS, GCP, Azure)
- **Monitor services and check alerts** (Prometheus, Datadog, Grafana)
- **Respond to incidents automatically** (scale pods, restart services, rollback deployments)
- **Analyze logs and find errors** (Elasticsearch, Loki, Kubernetes logs)
- **Manage CI/CD pipelines** (GitHub Actions, GitLab CI, Jenkins)

## Why Use This?

Based on real-world trials where MCP servers demonstrated capability equivalent to junior DevOps engineers, this server provides:

1. **24/7 Automated Operations**: AI can monitor and respond to incidents automatically
2. **Faster Incident Response**: Immediate analysis and remediation of common issues
3. **Reduced Toil**: Automate repetitive operational tasks
4. **Knowledge Retention**: Consistent playbook execution without human error
5. **Cost Efficiency**: Reduce the need for large on-call teams

## Features

### 🏗️ Infrastructure Management
- Execute Terraform commands (init, plan, apply, destroy)
- Manage Kubernetes resources (deployments, pods, services)
- Control AWS, GCP, and Azure resources via CLI
- Query infrastructure health status

### 📊 Monitoring & Alerting
- Query Prometheus metrics with PromQL
- Fetch Datadog metrics and monitors
- Check service health (uptime, error rate, latency, request count)
- Identify critical alerts across monitoring systems

### 🚨 Incident Response
- Auto-scale Kubernetes deployments
- Restart failing pods/deployments
- Rollback deployments to previous versions
- Create incidents in PagerDuty and Opsgenie
- Execute automated remediation playbooks
- Get incident response recommendations

### 📝 Log Analysis
- Query Elasticsearch and Loki logs
- Fetch Kubernetes pod logs
- Analyze logs for error patterns and anomalies
- Generate log statistics and aggregations
- Search for specific error signatures

### 🚀 CI/CD Management
- Trigger GitHub Actions, GitLab CI, and Jenkins pipelines
- Check build/deployment status
- Deploy applications to Kubernetes
- Monitor rollout progress
- Rollback failed deployments

## Installation

### Prerequisites

Install the required CLI tools based on what you need:

```bash
# Kubernetes
kubectl

# Cloud providers
aws        # AWS CLI
gcloud     # Google Cloud CLI
az         # Azure CLI

# Infrastructure as Code
terraform

# (Optional) Monitoring/logging CLIs for local testing
```

### Install the MCP Server

```bash
# Clone the repository
git clone <repository-url>
cd ai-devops-automation-agent

# Install dependencies
npm install

# Build the server
npm run build

# Create .env file with your credentials
cp .env.example .env
# Edit .env with your actual credentials
```

## Configuration

### Environment Variables

Create a `.env` file with your credentials:

```bash
# Cloud Provider Credentials
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
AWS_REGION=us-east-1

GCP_PROJECT_ID=your_project
GCP_CREDENTIALS_PATH=/path/to/credentials.json

AZURE_SUBSCRIPTION_ID=your_subscription
AZURE_TENANT_ID=your_tenant
AZURE_CLIENT_ID=your_client
AZURE_CLIENT_SECRET=your_secret

# Kubernetes
KUBECONFIG=/path/to/kubeconfig

# Monitoring Services
PROMETHEUS_URL=http://localhost:9090
DATADOG_API_KEY=your_datadog_key
DATADOG_APP_KEY=your_datadog_app_key

# Logging Services
ELASTICSEARCH_URL=http://localhost:9200
ELASTICSEARCH_USERNAME=elastic
ELASTICSEARCH_PASSWORD=your_password

# CI/CD
GITHUB_TOKEN=your_github_token
GITLAB_TOKEN=your_gitlab_token
JENKINS_URL=http://localhost:8080
JENKINS_USER=admin
JENKINS_TOKEN=your_jenkins_token

# Incident Management
PAGERDUTY_API_KEY=your_pagerduty_key
OPSGENIE_API_KEY=your_opsgenie_key

# Feature Flags
ENABLE_INFRASTRUCTURE=true
ENABLE_MONITORING=true
ENABLE_INCIDENT_RESPONSE=true
ENABLE_LOG_ANALYSIS=true
ENABLE_CICD=true
ENABLE_DANGEROUS_OPS=false  # Set to true to allow destructive operations
```

### Claude Desktop Configuration

Add this to your Claude Desktop config file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`

**Windows**: `%APPDATA%/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "devops-automation": {
      "command": "node",
      "args": ["/absolute/path/to/ai-devops-automation-agent/build/index.js"],
      "env": {
        "AWS_ACCESS_KEY_ID": "your_key",
        "AWS_SECRET_ACCESS_KEY": "your_secret",
        "PROMETHEUS_URL": "http://your-prometheus:9090",
        "KUBECONFIG": "/path/to/kubeconfig"
      }
    }
  }
}
```

### VS Code Configuration (with Cline or similar)

Add to your MCP settings:

```json
{
  "devops-automation": {
    "command": "node",
    "args": ["/absolute/path/to/ai-devops-automation-agent/build/index.js"]
  }
}
```

## Usage Examples

### Example 1: Monitoring and Incident Response

**User**: "Check if there are any critical alerts firing right now"

**AI uses**: `check_critical_alerts` tool

**AI Response**: "There are 2 critical alerts:
1. HighErrorRate on payment-service (5xx errors > 5%)
2. HighMemory on user-service (memory usage > 90%)"

**User**: "Scale the user-service to handle the load"

**AI uses**: `scale_deployment` with deployment=user-service, replicas=5

**AI Response**: "Scaled user-service to 5 replicas. Checking status..."

### Example 2: Log Analysis and Debugging

**User**: "Find all timeout errors in the API service from the last hour"

**AI uses**: `find_error_pattern` with pattern="timeout", service="api-service"

**AI Response**: "Found 47 timeout errors. Most common: 'Connection timeout to database (32 occurrences)'"

**User**: "Show me the database pod logs"

**AI uses**: `list_k8s_resources` then `get_k8s_pod_logs`

**AI Response**: "Database pod shows connection pool exhaustion. Recommendation: increase max_connections"

### Example 3: Automated Deployment

**User**: "Deploy the latest version to staging and monitor the rollout"

**AI uses**: `trigger_github_workflow` then monitors with `check_rollout_status`

**AI Response**: "Deployment started. Rollout status: 3/3 pods updated and ready. Checking for errors..."

**AI uses**: `analyze_logs` to check for new errors

**AI Response**: "No errors detected in the last 5 minutes. Deployment successful!"

### Example 4: Infrastructure Health Check

**User**: "Give me a full health report of our infrastructure"

**AI uses multiple tools**:
- `get_infrastructure_health`
- `check_critical_alerts`
- `get_service_health` for key services
- `get_log_statistics`

**AI Response**: "Infrastructure Health Report:
- Kubernetes: 5/5 nodes ready
- Critical Alerts: 0
- Service Health: All services green
- Error Rate: 0.02% (normal)
- Top Service by Volume: api-service (10k req/min)"

## Security Considerations

### Feature Flags

Use feature flags to control what operations the AI can perform:

```bash
# Safe configuration (read-only operations)
ENABLE_INFRASTRUCTURE=true
ENABLE_MONITORING=true
ENABLE_INCIDENT_RESPONSE=false  # No pod restarts/scaling
ENABLE_LOG_ANALYSIS=true
ENABLE_CICD=false  # No deployments
ENABLE_DANGEROUS_OPS=false  # No destructive operations

# Full automation (requires careful consideration)
ENABLE_DANGEROUS_OPS=true  # Allows apply, destroy, delete, rollback
```

### Dangerous Operations

When `ENABLE_DANGEROUS_OPS=false`, the following are blocked:
- Terraform apply/destroy
- Pod deletion
- Deployment rollbacks
- Infrastructure destruction

### Credentials

- Store credentials in `.env` file (never commit to git)
- Use read-only credentials where possible
- Implement least-privilege access for cloud IAM roles
- Rotate credentials regularly
- Consider using credential vaults (AWS Secrets Manager, HashiCorp Vault)

### Audit Logging

All operations are logged. Consider:
- Forwarding logs to a SIEM system
- Setting up alerts for dangerous operations
- Regular audit reviews

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    AI Assistant (Claude)                 │
│                                                           │
│  "Check alerts and scale services if needed"             │
└─────────────────────┬───────────────────────────────────┘
                      │ MCP Protocol
┌─────────────────────▼───────────────────────────────────┐
│              DevOps Automation MCP Server                │
│                                                           │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐    │
│  │Infrastructure│  │  Monitoring  │  │  Incident   │    │
│  │    Tools    │  │    Tools     │  │  Response   │    │
│  └─────────────┘  └──────────────┘  └─────────────┘    │
│                                                           │
│  ┌─────────────┐  ┌──────────────┐                      │
│  │Log Analysis │  │   CI/CD      │                      │
│  │   Tools     │  │   Tools      │                      │
│  └─────────────┘  └──────────────┘                      │
└───────────────┬──────────┬──────────┬────────────┬──────┘
                │          │          │            │
        ┌───────▼──┐  ┌───▼────┐  ┌─▼──────┐  ┌──▼─────┐
        │Kubernetes│  │Terraform│  │Prometheus│  │ Logs  │
        └──────────┘  └─────────┘  └──────────┘  └────────┘
```

## Roadmap

- [ ] Add support for more cloud providers (DigitalOcean, Linode)
- [ ] Implement cost optimization tools
- [ ] Add security scanning integration
- [ ] Support for Ansible playbooks
- [ ] Backup and disaster recovery automation
- [ ] Advanced anomaly detection with ML
- [ ] Integration with Slack/Teams for notifications
- [ ] Web dashboard for monitoring MCP operations

## Contributing

Contributions are welcome! This is a generic, reusable MCP server that can be adapted for various companies and use cases.

## License

MIT License - feel free to use this in your organization

## Real-World Impact

Based on the trial mentioned in the Reddit post:

> "The MCP was like a junior devops/SRE, and after that trial, the company stopped the hiring cycle"

This MCP server demonstrates similar capabilities:
- **Planning**: AI can analyze complex infrastructure issues and plan solutions
- **Execution**: Actually performs the operations (not just suggestions)
- **Multi-file operations**: Works across hundreds of files and services
- **First-try success**: Well-designed tools reduce trial-and-error

## Adapting for Your Company

This server is designed to be **generic and customizable**:

### 1. **Add Custom Tools**

Create new tool files in `src/tools/` for your specific needs:

```typescript
// src/tools/custom.ts
export class CustomTools {
  async myCustomOperation(args: any) {
    // Your company-specific logic
  }
}
```

### 2. **Modify Configurations**

Update `.env.example` with your company's specific services and endpoints.

### 3. **Extend Playbooks**

Add company-specific incident response playbooks in `src/tools/incident.ts`.

### 4. **Integration with Internal Systems**

Add integrations with your company's internal tools:
- Custom monitoring systems
- Internal deployment platforms
- Company-specific CI/CD pipelines
- Internal ticketing systems

### 5. **Compliance and Security**

Adjust security controls based on your compliance requirements (SOC 2, HIPAA, etc.).

## Questions?

See `docs/` folder for more detailed guides:
- `SETUP_GUIDE.md` - Step-by-step setup
- `TOOL_REFERENCE.md` - Complete tool documentation
- `EXAMPLES.md` - Real-world usage examples
- `SECURITY.md` - Security best practices

---

**Note**: This MCP server gives AI assistants powerful operational capabilities. Use appropriate safeguards, monitoring, and access controls in production environments.
