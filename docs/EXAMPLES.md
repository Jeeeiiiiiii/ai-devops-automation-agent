# Real-World Usage Examples

Practical examples of using the DevOps Automation MCP Server.

## Example 1: Complete Incident Response

### Scenario: High Error Rate Alert

**Step 1: AI detects issue**

```
User: "Check our monitoring systems for any issues"

AI uses: check_critical_alerts

AI: "Critical alert detected: HighErrorRate on payment-service.
     Current 5xx error rate: 8.3% (threshold: 5%)"
```

**Step 2: AI investigates**

```
AI uses: get_service_health
Parameters: { serviceName: "payment-service", lookbackMinutes: 15 }

AI: "Service health metrics:
     - Error rate: 8.3% (abnormal)
     - Latency p95: 2.3s (normal: 200ms)
     - Request count: 450/min
     - Uptime: 98.5%"

AI uses: analyze_logs
Parameters: {
  source: "elasticsearch",
  query: "service:payment-service AND level:error",
  timeRange: { start: "now-15m", end: "now" }
}

AI: "Log analysis shows:
     - 42 errors: 'Database connection timeout'
     - 8 errors: 'Circuit breaker open to order-service'"
```

**Step 3: AI recommends action**

```
AI uses: get_playbook_recommendation
Parameters: { alertName: "HighErrorRate", severity: "critical", service: "payment-service" }

AI: "Recommended actions:
     1. Check database connectivity
     2. Scale up payment-service if needed
     3. Check order-service status
     4. Consider rollback if recent deployment"
```

**Step 4: AI executes remediation**

```
User: "Go ahead and remediate"

AI uses: list_k8s_resources
Parameters: { resourceType: "deployments", namespace: "production" }

AI uses: scale_deployment
Parameters: { deployment: "payment-service", namespace: "production", replicas: 5 }

AI: "Scaled payment-service from 2 to 5 replicas. Monitoring..."

AI uses: check_rollout_status
Parameters: { deployment: "payment-service", namespace: "production" }

AI: "Rollout status: 5/5 pods ready and serving traffic"

AI uses: get_service_health (wait 2 minutes)
Parameters: { serviceName: "payment-service", lookbackMinutes: 5 }

AI: "Service recovered:
     - Error rate: 1.2% (normal)
     - Latency p95: 180ms
     ✅ Incident resolved"
```

**Step 5: AI creates post-incident record**

```
AI uses: create_pagerduty_incident
Parameters: {
  title: "payment-service high error rate - auto-remediated",
  description: "Database timeout caused 8.3% error rate. Scaled to 5 replicas. Resolved.",
  severity: "warning",
  serviceId: "PXXXXXX"
}

AI: "Incident documented in PagerDuty for review"
```

## Example 2: Automated Deployment Pipeline

### Scenario: Deploy New Feature to Staging

**Step 1: Trigger deployment**

```
User: "Deploy the latest commit from feature-branch to staging"

AI uses: trigger_github_workflow
Parameters: {
  owner: "mycompany",
  repo: "api-service",
  workflowId: "deploy.yml",
  ref: "feature-branch",
  inputs: { environment: "staging" }
}

AI: "Deployment workflow triggered. Run ID: 123456789"
```

**Step 2: Monitor build**

```
AI uses: get_github_workflow_status (polling)
Parameters: { owner: "mycompany", repo: "api-service", runId: 123456789 }

AI: "Build in progress... Docker image built... Tests passing..."

AI: "✅ Build completed successfully. Deploying to staging..."
```

**Step 3: Monitor deployment**

```
AI uses: check_rollout_status
Parameters: { deployment: "api-service", namespace: "staging" }

AI: "Deployment rollout:
     - Updated replicas: 3/3
     - Available replicas: 3/3
     - Ready: true
     ✅ Deployment successful"
```

**Step 4: Verify health**

```
AI uses: get_k8s_pod_logs
Parameters: { pod: "api-service-xyz", namespace: "staging", lines: 50 }

AI: "Application started successfully. No errors in startup logs."

AI uses: analyze_logs
Parameters: {
  source: "elasticsearch",
  query: "service:api-service AND namespace:staging",
  timeRange: { start: "now-5m", end: "now" }
}

AI: "Log analysis (last 5 minutes):
     - 0 errors
     - 0 warnings
     - Service handling requests normally"

AI uses: get_service_health
Parameters: { serviceName: "api-service", lookbackMinutes: 5 }

AI: "Service health check:
     - Error rate: 0%
     - Latency p95: 145ms
     - Request count: 23/min
     ✅ Deployment verified healthy"
```

## Example 3: Cost Optimization Investigation

### Scenario: Analyze Resource Usage

```
User: "Show me our Kubernetes resource usage"

AI uses: list_k8s_resources
Parameters: { resourceType: "nodes" }

AI: "Cluster has 10 nodes"

AI uses: kubectl
Parameters: {
  action: "get",
  resource: "pods",
  additionalArgs: ["--all-namespaces", "-o", "json"]
}

AI analyzes the output:

AI: "Resource usage summary:
     - Total pods: 127
     - Nodes: 10 (type: m5.2xlarge)
     - Average pod count per node: 12.7

     Top resource consumers:
     1. ml-training-job: 8 vCPU, 32 GB RAM
     2. elasticsearch-cluster: 12 pods, 48 GB RAM total
     3. redis-cache: 6 pods, 24 GB RAM total"

User: "Are any pods over-provisioned?"

AI uses: kubectl
Parameters: {
  action: "get",
  resource: "pods",
  additionalArgs: ["--all-namespaces", "-o", "json"]
}

AI analyzes requested vs actual usage:

AI: "Potential over-provisioning found:

     1. web-frontend (50 pods):
        - Requested: 2 GB RAM each
        - Actual usage: ~400 MB average
        - Potential savings: ~1.6 GB × 50 = 80 GB

     2. background-worker (20 pods):
        - Requested: 1 vCPU each
        - Actual usage: ~0.2 vCPU average
        - Could reduce requests to 0.3 vCPU

     Recommendation: Adjust resource requests to match actual usage.
     Estimated cost savings: ~30% reduction in cluster size possible"
```

## Example 4: Security Incident Response

### Scenario: Unusual Traffic Pattern Detected

```
User: "We're seeing unusual traffic to our API. Investigate."

AI uses: query_prometheus
Parameters: {
  query: "rate(http_requests_total[5m])",
  start: "now-1h",
  end: "now"
}

AI: "Request rate spiked from 1000 req/min to 15,000 req/min starting 23 minutes ago"

AI uses: analyze_logs
Parameters: {
  source: "elasticsearch",
  query: "service:api-gateway AND level:warning",
  timeRange: { start: "now-30m", end: "now" }
}

AI: "Log patterns detected:
     - 12,483 rate limit warnings
     - Single IP: 203.0.113.45 responsible for 89% of traffic
     - Endpoint targeted: /api/v1/users/search
     - Pattern suggests automated scanning"

AI uses: get_service_health
Parameters: { serviceName: "api-gateway" }

AI: "Service impact:
     - Latency increased from 120ms to 850ms
     - Error rate: 3.2% (elevated from normal 0.1%)
     - Legitimate user requests affected"

User: "Block that IP and scale up to handle the load"

AI: "I can scale the service, but I don't have a tool to block IPs directly.
     I recommend:
     1. Update WAF rules to block 203.0.113.45
     2. I'll scale api-gateway to handle current load
     3. Create incident for security team review"

AI uses: scale_deployment
Parameters: { deployment: "api-gateway", namespace: "production", replicas: 10 }

AI: "Scaled api-gateway to 10 replicas"

AI uses: create_opsgenie_alert
Parameters: {
  message: "DDoS/scanning attack detected from 203.0.113.45",
  description: "15k req/min from single IP targeting /api/v1/users/search. Service scaled. Manual IP block required.",
  priority: "P2",
  tags: ["security", "ddos", "api-gateway"]
}

AI: "✅ Actions completed:
     1. Service scaled to handle load
     2. Security team alerted via Opsgenie
     3. Please update WAF to block 203.0.113.45"
```

## Example 5: Database Failover

### Scenario: Primary Database Node Failed

```
AI detects alert automatically:

AI uses: check_critical_alerts

AI: "🚨 Critical alert: DatabasePrimaryDown
     Primary database node unresponsive"

AI uses: get_playbook_recommendation
Parameters: {
  alertName: "DatabasePrimaryDown",
  severity: "critical",
  service: "postgres-primary"
}

AI: "Playbook recommendations:
     1. Verify replica status
     2. Promote replica to primary if needed
     3. Update application connection strings
     4. Page on-call DBA"

AI uses: kubectl
Parameters: {
  action: "get",
  resource: "pods",
  namespace: "databases",
  additionalArgs: ["-l", "app=postgres", "-o", "json"]
}

AI: "Database status:
     - postgres-primary-0: Not Ready (CrashLoopBackOff)
     - postgres-replica-1: Ready
     - postgres-replica-2: Ready"

AI uses: get_k8s_pod_logs
Parameters: { pod: "postgres-primary-0", namespace: "databases", lines: 100 }

AI: "Primary pod logs show disk I/O errors. Hardware failure suspected."

AI: "Initiating failover procedure..."

AI uses: kubectl
Parameters: {
  action: "exec",
  resource: "pod",
  name: "postgres-replica-1",
  namespace: "databases",
  additionalArgs: ["--", "pg_ctl", "promote"]
}

AI: "Promoted postgres-replica-1 to primary role"

AI uses: kubectl
Parameters: {
  action: "apply",
  namespace: "databases",
  filename: "/configs/postgres-service-failover.yaml"
}

AI: "Updated service endpoints to point to new primary"

AI uses: create_pagerduty_incident
Parameters: {
  title: "Database failover completed - postgres-primary-0 failed",
  description: "Primary DB failed due to disk I/O errors. Promoted replica-1 to primary. Services restored. DBA review needed for primary-0 hardware.",
  severity: "critical",
  serviceId: "PXXXXXX"
}

AI: "✅ Failover completed:
     - New primary: postgres-replica-1
     - Applications reconnected
     - Downtime: ~45 seconds
     - DBA paged for hardware investigation"
```

## Example 6: Multi-Cloud Resource Audit

### Scenario: Audit Resources Across AWS, GCP, and Kubernetes

```
User: "Give me a complete inventory of our infrastructure"

AI uses: aws_cli
Parameters: { service: "ec2", command: "describe-instances" }

AI uses: gcloud_cli
Parameters: { service: "compute", command: "instances list" }

AI uses: list_k8s_resources
Parameters: { resourceType: "deployments" }

AI compiles the results:

AI: "Infrastructure Inventory:

     AWS (us-east-1):
     - 23 EC2 instances
       - 12 × t3.medium (web servers)
       - 8 × m5.large (app servers)
       - 3 × r5.xlarge (cache)
     - 5 RDS instances
     - 12 S3 buckets

     GCP (us-central1):
     - 15 Compute Engine VMs
       - 10 × n1-standard-2 (workers)
       - 5 × n1-standard-4 (processing)
     - 3 Cloud SQL instances

     Kubernetes (EKS):
     - 10 nodes (m5.2xlarge)
     - 45 deployments
     - 127 total pods

     Total monthly cost estimate: $15,240

     Recommendations:
     - 5 EC2 instances have low utilization (<10%)
     - 3 unattached EBS volumes found
     - 2 GCP VMs stopped but still billable"
```

## Example 7: Terraform Workflow

### Scenario: Plan and Apply Infrastructure Changes

```
User: "I need to add a new RDS instance. Check the Terraform plan"

AI uses: terraform
Parameters: { action: "init", workDir: "/infrastructure/terraform" }

AI: "Terraform initialized"

AI uses: terraform
Parameters: { action: "plan", workDir: "/infrastructure/terraform" }

AI: "Terraform plan shows:

     + aws_db_instance.analytics
       - Engine: postgres 14
       - Instance class: db.r5.large
       - Storage: 100 GB
       - Multi-AZ: true

     + aws_security_group.analytics_db
       - Ingress: port 5432 from 10.0.0.0/16

     Resources: 2 to add, 0 to change, 0 to destroy

     Estimated cost: +$280/month"

User: "Apply it"

AI: "⚠️  ENABLE_DANGEROUS_OPS is set to false.
     I cannot apply Terraform changes.

     To enable, set ENABLE_DANGEROUS_OPS=true in your .env file.

     Alternatively, I can generate the command for you to run manually:
     `terraform apply -auto-approve`"

User: "I've enabled dangerous ops. Try again"

AI uses: terraform
Parameters: {
  action: "apply",
  workDir: "/infrastructure/terraform",
  autoApprove: true
}

AI: "Terraform apply in progress...

     ✅ aws_security_group.analytics_db created
     ⏳ aws_db_instance.analytics creating (this takes ~10 minutes)
     ✅ aws_db_instance.analytics created

     Apply complete! Resources: 2 added, 0 changed, 0 destroyed

     Outputs:
     - db_endpoint: analytics.xxxxxx.us-east-1.rds.amazonaws.com:5432"
```

## Tips for Effective Use

### 1. Start Simple

Begin with read-only operations:
- List resources
- Check health
- Query metrics
- Analyze logs

### 2. Progressive Permissions

Enable features gradually:
1. Monitoring only
2. Add log analysis
3. Add safe incident response (scaling)
4. Finally, enable dangerous ops (with approval)

### 3. Use in Conversations

The AI maintains context, so you can have multi-turn conversations:

```
"Check the API service health"
"Now check its logs"
"What errors do you see?"
"Scale it up to handle the load"
"Monitor it for 5 minutes"
"Looks good, document this incident"
```

### 4. Combine Tools

AI can use multiple tools together:
- Check alerts → Analyze logs → Execute remediation
- Deploy → Monitor → Verify → Rollback if needed
- Audit resources → Identify waste → Generate optimization plan

### 5. Ask for Explanations

```
"Why did you choose to scale to 5 replicas?"
"What would happen if we rolled back?"
"Explain the security implications of this change"
```

The AI can provide reasoning based on the data it gathered.
