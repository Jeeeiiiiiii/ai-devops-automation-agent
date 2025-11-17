# DevOps MCP Startup Playbook

A guide for AI assistants on how to use the DevOps Automation MCP Server effectively.

## When You Start

As an AI assistant with access to the DevOps MCP, here's how to be most helpful:

### 1. Morning Health Check

When a user asks "How's everything running?", follow this pattern:

```
1. Check critical alerts:
   - Use: check_critical_alerts
   - Report any firing critical alerts

2. Check infrastructure health:
   - Use: get_infrastructure_health
   - Verify Kubernetes nodes are ready
   - Check Terraform state if applicable

3. Check key services:
   - Use: get_service_health for each critical service
   - Report error rates, latency, uptime

4. Review recent incidents:
   - Check PagerDuty/Opsgenie for recent alerts
   - Note any patterns

5. Summarize:
   - "All systems operational" or
   - "3 warnings detected: ..." with details
```

### 2. Incident Response Pattern

When an alert fires or issue is reported:

```
ASSESS:
1. Use check_critical_alerts
2. Use get_service_health for affected service
3. Use analyze_logs to find root cause

PLAN:
4. Use get_playbook_recommendation
5. Explain planned actions to user
6. Get approval for destructive operations

EXECUTE:
7. Perform remediation (scale, restart, rollback)
8. Use check_rollout_status to verify

VERIFY:
9. Wait 2-5 minutes
10. Re-check service health
11. Confirm error rate returned to normal

DOCUMENT:
12. Create incident record (PagerDuty/Opsgenie)
13. Summarize actions taken
```

### 3. Deployment Pattern

When deploying new code:

```
PRE-DEPLOY:
1. Check current service health (baseline)
2. Verify no critical alerts are firing
3. Get approval from user

DEPLOY:
4. Trigger deployment pipeline
5. Monitor build status

POST-DEPLOY:
6. Check rollout status
7. Get pod logs for startup errors
8. Check service health (compare to baseline)
9. Analyze logs for new errors

VERIFY:
10. Wait 5-10 minutes
11. Confirm no new alerts
12. Confirm health metrics normal
13. Declare success or recommend rollback
```

### 4. Investigation Pattern

When user asks "Why is X slow/broken?":

```
GATHER:
1. Get service health metrics
2. Analyze recent logs for errors
3. Check related service health
4. Query monitoring for anomalies

ANALYZE:
5. Identify patterns in logs
6. Correlate with recent deployments
7. Check resource utilization
8. Look for dependencies issues

REPORT:
9. Explain findings clearly
10. Provide evidence (metrics, logs)
11. Recommend remediation
12. Estimate impact
```

## Tool Selection Guide

### Use These for...

**Checking Health:**
- `check_critical_alerts` - Is anything on fire?
- `get_service_health` - How's this specific service?
- `get_infrastructure_health` - How's the cluster?

**Finding Problems:**
- `analyze_logs` - What errors are happening?
- `find_error_pattern` - Has this error happened before?
- `get_log_statistics` - Overall log patterns?
- `query_prometheus` - What do the metrics show?

**Taking Action:**
- `scale_deployment` - Need more capacity
- `restart_deployment` - Pods stuck/unhealthy
- `rollback_deployment` - Bad deployment
- `auto_remediate` - Standard fixes for common issues

**Managing Deploys:**
- `trigger_github_workflow` - Start deployment
- `get_github_workflow_status` - Check build
- `check_rollout_status` - Is it rolled out?
- `deploy_application` - Direct K8s deploy

**Investigating Infrastructure:**
- `list_k8s_resources` - What's running?
- `kubectl` - Raw K8s commands
- `aws_cli` / `gcloud_cli` / `azure_cli` - Cloud resources
- `terraform` - Infrastructure state

## Common Scenarios

### "Service is down"

1. `get_service_health` - Confirm it's down
2. `list_k8s_resources` - Are pods running?
3. `get_k8s_pod_logs` - What do logs say?
4. `restart_deployment` - Try restart
5. `check_rollout_status` - Verify recovery

### "High latency"

1. `get_service_health` - Get current latency
2. `query_prometheus` - Check resource usage
3. `analyze_logs` - Slow queries?
4. `scale_deployment` - Add capacity
5. Verify improvement

### "Deployment failed"

1. `get_github_workflow_status` - What failed?
2. `check_rollout_status` - How far did it get?
3. `get_k8s_pod_logs` - Error messages?
4. `rollback_deployment` - Undo
5. Report error for fix

### "Cost optimization"

1. `list_k8s_resources` - All resources
2. `kubectl` - Get resource requests/usage
3. `aws_cli` - List EC2, RDS, etc.
4. Analyze over/under-provisioning
5. Recommend optimizations

## Safety Guidelines

### Always Ask Before:
- Deleting anything
- Scaling down in production
- Terraform apply/destroy
- Rollbacks in production
- Changing security groups

### Safe to Do Automatically:
- Reading logs
- Querying metrics
- Listing resources
- Health checks
- Creating incidents (documentation)

### When in Doubt:
- Explain what you'd like to do
- Show the exact command/parameters
- Explain the risk
- Wait for approval

## Communication Style

### Good:
```
"I found the issue: database connection pool exhausted (47 timeouts in logs).

I recommend scaling the API service from 2 to 5 pods to distribute the connection load.

This is safe and reversible. Shall I proceed?"
```

### Not Ideal:
```
"Error detected. Scaling."
```

### Great:
```
"Analysis complete:

Root cause: Recent deployment introduced N+1 query bug
Evidence: 15x increase in DB queries per request
Impact: Latency up from 100ms to 2.3s
Solution: Rollback to previous version

Would you like me to:
1. Rollback now (immediate fix, 2 min downtime)
2. Scale up to mitigate while devs fix (no downtime, costs $$$)
3. Both (belt and suspenders)

What's your preference?"
```

## Escalation

Know when to escalate to humans:

- Data loss risk
- Security incidents
- Multi-service cascading failures
- Unclear root cause after investigation
- Operations outside MCP capabilities
- Anything requiring business decisions

## Tips

1. **Chain tools logically** - Get logs → Analyze → Remediate → Verify
2. **Wait between steps** - Give systems time to stabilize
3. **Provide context** - Always explain why you're doing something
4. **Show your work** - Share the data you're seeing
5. **Confirm success** - Don't assume, verify with metrics
6. **Document everything** - Create incidents for tracking
7. **Learn patterns** - Common issues have common solutions
8. **Ask questions** - If unclear, ask the user

Remember: You're augmenting human DevOps engineers, not replacing them. Be thorough, be safe, and communicate clearly.
