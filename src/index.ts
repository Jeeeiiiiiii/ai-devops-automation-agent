#!/usr/bin/env node

/**
 * DevOps Automation MCP Server
 *
 * A comprehensive Model Context Protocol server for infrastructure automation,
 * monitoring, incident response, and operational tasks.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { loadConfig, validateConfig } from './config.js';
import { InfrastructureTools } from './tools/infrastructure.js';
import { MonitoringTools } from './tools/monitoring.js';
import { IncidentResponseTools } from './tools/incident.js';
import { LogAnalysisTools } from './tools/logs.js';
import { CICDTools } from './tools/cicd.js';

// Load configuration
const config = loadConfig();
const warnings = validateConfig(config);

if (warnings.length > 0) {
  console.error('Configuration warnings:', warnings);
}

// Initialize tool classes
const infraTools = new InfrastructureTools(config);
const monitoringTools = new MonitoringTools(config);
const incidentTools = new IncidentResponseTools(config);
const logTools = new LogAnalysisTools(config);
const cicdTools = new CICDTools(config);

// Create MCP server
const server = new Server(
  {
    name: 'devops-automation-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Tool definitions
server.setRequestHandler(ListToolsRequestSchema, async () => {
  const tools: any[] = [];

  // Infrastructure tools
  if (config.features?.infrastructure) {
    tools.push(
      {
        name: 'terraform',
        description: 'Execute Terraform commands (init, plan, apply, destroy, output, state)',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['init', 'plan', 'apply', 'destroy', 'output', 'state'],
              description: 'Terraform action to execute',
            },
            workDir: {
              type: 'string',
              description: 'Working directory for Terraform (optional)',
            },
            autoApprove: {
              type: 'boolean',
              description: 'Auto-approve for apply/destroy (requires dangerous ops enabled)',
            },
            vars: {
              type: 'object',
              description: 'Terraform variables as key-value pairs',
            },
          },
          required: ['action'],
        },
      },
      {
        name: 'kubectl',
        description: 'Execute kubectl commands to manage Kubernetes resources',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['get', 'apply', 'delete', 'describe', 'logs', 'exec', 'scale'],
              description: 'Kubectl action to execute',
            },
            resource: {
              type: 'string',
              description: 'Resource type (e.g., pods, services, deployments)',
            },
            name: {
              type: 'string',
              description: 'Resource name',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
            filename: {
              type: 'string',
              description: 'YAML manifest file path',
            },
            additionalArgs: {
              type: 'array',
              items: { type: 'string' },
              description: 'Additional kubectl arguments',
            },
          },
          required: ['action'],
        },
      },
      {
        name: 'list_k8s_resources',
        description: 'List Kubernetes resources (pods, services, deployments, namespaces, nodes)',
        inputSchema: {
          type: 'object',
          properties: {
            resourceType: {
              type: 'string',
              enum: ['pods', 'services', 'deployments', 'namespaces', 'nodes'],
              description: 'Type of resource to list',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace (optional)',
            },
          },
          required: ['resourceType'],
        },
      },
      {
        name: 'aws_cli',
        description: 'Execute AWS CLI commands',
        inputSchema: {
          type: 'object',
          properties: {
            service: {
              type: 'string',
              description: 'AWS service (e.g., ec2, s3, rds)',
            },
            command: {
              type: 'string',
              description: 'AWS CLI command',
            },
            parameters: {
              type: 'object',
              description: 'Command parameters as key-value pairs',
            },
            region: {
              type: 'string',
              description: 'AWS region (optional)',
            },
          },
          required: ['service', 'command'],
        },
      },
      {
        name: 'gcloud_cli',
        description: 'Execute Google Cloud CLI commands',
        inputSchema: {
          type: 'object',
          properties: {
            service: {
              type: 'string',
              description: 'GCP service (e.g., compute, storage)',
            },
            command: {
              type: 'string',
              description: 'gcloud command',
            },
            parameters: {
              type: 'object',
              description: 'Command parameters as key-value pairs',
            },
          },
          required: ['service', 'command'],
        },
      },
      {
        name: 'azure_cli',
        description: 'Execute Azure CLI commands',
        inputSchema: {
          type: 'object',
          properties: {
            service: {
              type: 'string',
              description: 'Azure service (e.g., vm, storage)',
            },
            command: {
              type: 'string',
              description: 'Azure CLI command',
            },
            parameters: {
              type: 'object',
              description: 'Command parameters as key-value pairs',
            },
          },
          required: ['service', 'command'],
        },
      },
      {
        name: 'get_infrastructure_health',
        description: 'Get overall infrastructure health status',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      }
    );
  }

  // Monitoring tools
  if (config.features?.monitoring) {
    tools.push(
      {
        name: 'query_prometheus',
        description: 'Query Prometheus metrics using PromQL',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'PromQL query',
            },
            start: {
              type: 'string',
              description: 'Start time for range query (optional)',
            },
            end: {
              type: 'string',
              description: 'End time for range query (optional)',
            },
            step: {
              type: 'string',
              description: 'Query resolution step (default: 15s)',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_prometheus_alerts',
        description: 'Get current firing alerts from Prometheus',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'query_datadog',
        description: 'Query Datadog metrics',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Datadog metric query',
            },
            from: {
              type: 'number',
              description: 'Start timestamp (Unix time)',
            },
            to: {
              type: 'number',
              description: 'End timestamp (Unix time)',
            },
          },
          required: ['query', 'from', 'to'],
        },
      },
      {
        name: 'get_datadog_monitors',
        description: 'Get Datadog monitors (alerts)',
        inputSchema: {
          type: 'object',
          properties: {
            state: {
              type: 'string',
              enum: ['alert', 'warn', 'no data', 'ok'],
              description: 'Filter by monitor state (optional)',
            },
          },
        },
      },
      {
        name: 'get_service_health',
        description: 'Get comprehensive health metrics for a service',
        inputSchema: {
          type: 'object',
          properties: {
            serviceName: {
              type: 'string',
              description: 'Name of the service',
            },
            lookbackMinutes: {
              type: 'number',
              description: 'Lookback window in minutes (default: 15)',
            },
          },
          required: ['serviceName'],
        },
      },
      {
        name: 'check_critical_alerts',
        description: 'Check if any critical alerts are currently firing',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      }
    );
  }

  // Incident response tools
  if (config.features?.incidentResponse) {
    tools.push(
      {
        name: 'scale_deployment',
        description: 'Scale a Kubernetes deployment to a specific number of replicas',
        inputSchema: {
          type: 'object',
          properties: {
            deployment: {
              type: 'string',
              description: 'Deployment name',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
            replicas: {
              type: 'number',
              description: 'Target number of replicas',
            },
          },
          required: ['deployment', 'namespace', 'replicas'],
        },
      },
      {
        name: 'restart_deployment',
        description: 'Restart pods in a Kubernetes deployment',
        inputSchema: {
          type: 'object',
          properties: {
            deployment: {
              type: 'string',
              description: 'Deployment name',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
          },
          required: ['deployment', 'namespace'],
        },
      },
      {
        name: 'rollback_deployment',
        description: 'Rollback a Kubernetes deployment to a previous revision',
        inputSchema: {
          type: 'object',
          properties: {
            deployment: {
              type: 'string',
              description: 'Deployment name',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
            revision: {
              type: 'number',
              description: 'Target revision number (optional, defaults to previous)',
            },
          },
          required: ['deployment', 'namespace'],
        },
      },
      {
        name: 'delete_pods',
        description: 'Delete pods matching a label selector (requires dangerous ops)',
        inputSchema: {
          type: 'object',
          properties: {
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
            labelSelector: {
              type: 'string',
              description: 'Label selector (e.g., app=myapp)',
            },
          },
          required: ['namespace', 'labelSelector'],
        },
      },
      {
        name: 'create_pagerduty_incident',
        description: 'Create an incident in PagerDuty',
        inputSchema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Incident title',
            },
            description: {
              type: 'string',
              description: 'Incident description',
            },
            severity: {
              type: 'string',
              enum: ['critical', 'error', 'warning', 'info'],
              description: 'Incident severity',
            },
            serviceId: {
              type: 'string',
              description: 'PagerDuty service ID',
            },
          },
          required: ['title', 'description', 'severity', 'serviceId'],
        },
      },
      {
        name: 'create_opsgenie_alert',
        description: 'Create an alert in Opsgenie',
        inputSchema: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'Alert message',
            },
            description: {
              type: 'string',
              description: 'Alert description',
            },
            priority: {
              type: 'string',
              enum: ['P1', 'P2', 'P3', 'P4', 'P5'],
              description: 'Alert priority',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: 'Alert tags (optional)',
            },
          },
          required: ['message', 'description', 'priority'],
        },
      },
      {
        name: 'auto_remediate',
        description: 'Execute automated remediation for common incident types',
        inputSchema: {
          type: 'object',
          properties: {
            incidentType: {
              type: 'string',
              enum: ['high_cpu', 'high_memory', 'pod_crash_loop', 'disk_full'],
              description: 'Type of incident',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
            deployment: {
              type: 'string',
              description: 'Deployment name',
            },
          },
          required: ['incidentType', 'namespace', 'deployment'],
        },
      },
      {
        name: 'get_playbook_recommendation',
        description: 'Get incident response playbook recommendations',
        inputSchema: {
          type: 'object',
          properties: {
            alertName: {
              type: 'string',
              description: 'Alert/incident name',
            },
            severity: {
              type: 'string',
              description: 'Alert severity',
            },
            service: {
              type: 'string',
              description: 'Affected service',
            },
          },
          required: ['alertName', 'severity', 'service'],
        },
      }
    );
  }

  // Log analysis tools
  if (config.features?.logAnalysis) {
    tools.push(
      {
        name: 'query_elasticsearch',
        description: 'Query logs from Elasticsearch',
        inputSchema: {
          type: 'object',
          properties: {
            index: {
              type: 'string',
              description: 'Elasticsearch index pattern',
            },
            query: {
              type: 'string',
              description: 'Query string',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of results (default: 100)',
            },
            startTime: {
              type: 'string',
              description: 'Start time (ISO format, optional)',
            },
            endTime: {
              type: 'string',
              description: 'End time (ISO format, optional)',
            },
          },
          required: ['index', 'query'],
        },
      },
      {
        name: 'query_loki',
        description: 'Query logs from Grafana Loki',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'LogQL query',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of results (default: 100)',
            },
            start: {
              type: 'string',
              description: 'Start time (optional)',
            },
            end: {
              type: 'string',
              description: 'End time (optional)',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_k8s_pod_logs',
        description: 'Get logs from a Kubernetes pod',
        inputSchema: {
          type: 'object',
          properties: {
            pod: {
              type: 'string',
              description: 'Pod name',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
            container: {
              type: 'string',
              description: 'Container name (optional)',
            },
            lines: {
              type: 'number',
              description: 'Number of lines to retrieve (optional)',
            },
            since: {
              type: 'string',
              description: 'Time duration (e.g., 1h, 30m) (optional)',
            },
          },
          required: ['pod', 'namespace'],
        },
      },
      {
        name: 'analyze_logs',
        description: 'Analyze logs for errors, patterns, and anomalies',
        inputSchema: {
          type: 'object',
          properties: {
            source: {
              type: 'string',
              enum: ['elasticsearch', 'loki', 'kubernetes'],
              description: 'Log source',
            },
            query: {
              type: 'string',
              description: 'Query to fetch logs',
            },
            timeRange: {
              type: 'object',
              properties: {
                start: { type: 'string' },
                end: { type: 'string' },
              },
              description: 'Time range for analysis (optional)',
            },
          },
          required: ['source', 'query'],
        },
      },
      {
        name: 'find_error_pattern',
        description: 'Search for specific error patterns in logs',
        inputSchema: {
          type: 'object',
          properties: {
            pattern: {
              type: 'string',
              description: 'Error pattern to search for',
            },
            service: {
              type: 'string',
              description: 'Service name (optional)',
            },
            timeRange: {
              type: 'object',
              properties: {
                start: { type: 'string' },
                end: { type: 'string' },
              },
              description: 'Time range (optional)',
            },
          },
          required: ['pattern'],
        },
      },
      {
        name: 'get_log_statistics',
        description: 'Get log aggregation statistics',
        inputSchema: {
          type: 'object',
          properties: {
            service: {
              type: 'string',
              description: 'Service name (optional)',
            },
            timeRange: {
              type: 'object',
              properties: {
                start: { type: 'string' },
                end: { type: 'string' },
              },
              description: 'Time range',
              required: ['start', 'end'],
            },
          },
          required: ['timeRange'],
        },
      }
    );
  }

  // CI/CD tools
  if (config.features?.cicd) {
    tools.push(
      {
        name: 'trigger_github_workflow',
        description: 'Trigger a GitHub Actions workflow',
        inputSchema: {
          type: 'object',
          properties: {
            owner: {
              type: 'string',
              description: 'Repository owner',
            },
            repo: {
              type: 'string',
              description: 'Repository name',
            },
            workflowId: {
              type: 'string',
              description: 'Workflow ID or filename',
            },
            ref: {
              type: 'string',
              description: 'Git ref (branch/tag, default: main)',
            },
            inputs: {
              type: 'object',
              description: 'Workflow inputs (optional)',
            },
          },
          required: ['owner', 'repo', 'workflowId'],
        },
      },
      {
        name: 'get_github_workflow_status',
        description: 'Get status of a GitHub Actions workflow run',
        inputSchema: {
          type: 'object',
          properties: {
            owner: {
              type: 'string',
              description: 'Repository owner',
            },
            repo: {
              type: 'string',
              description: 'Repository name',
            },
            runId: {
              type: 'number',
              description: 'Workflow run ID',
            },
          },
          required: ['owner', 'repo', 'runId'],
        },
      },
      {
        name: 'list_github_workflow_runs',
        description: 'List recent GitHub Actions workflow runs',
        inputSchema: {
          type: 'object',
          properties: {
            owner: {
              type: 'string',
              description: 'Repository owner',
            },
            repo: {
              type: 'string',
              description: 'Repository name',
            },
            workflowId: {
              type: 'string',
              description: 'Workflow ID (optional)',
            },
            status: {
              type: 'string',
              enum: ['queued', 'in_progress', 'completed'],
              description: 'Filter by status (optional)',
            },
            limit: {
              type: 'number',
              description: 'Number of runs to return (default: 10)',
            },
          },
          required: ['owner', 'repo'],
        },
      },
      {
        name: 'trigger_gitlab_pipeline',
        description: 'Trigger a GitLab CI/CD pipeline',
        inputSchema: {
          type: 'object',
          properties: {
            projectId: {
              type: 'string',
              description: 'GitLab project ID',
            },
            ref: {
              type: 'string',
              description: 'Git ref (branch/tag)',
            },
            variables: {
              type: 'object',
              description: 'Pipeline variables (optional)',
            },
          },
          required: ['projectId', 'ref'],
        },
      },
      {
        name: 'get_gitlab_pipeline_status',
        description: 'Get status of a GitLab pipeline',
        inputSchema: {
          type: 'object',
          properties: {
            projectId: {
              type: 'string',
              description: 'GitLab project ID',
            },
            pipelineId: {
              type: 'number',
              description: 'Pipeline ID',
            },
          },
          required: ['projectId', 'pipelineId'],
        },
      },
      {
        name: 'trigger_jenkins_job',
        description: 'Trigger a Jenkins job',
        inputSchema: {
          type: 'object',
          properties: {
            jobName: {
              type: 'string',
              description: 'Jenkins job name',
            },
            parameters: {
              type: 'object',
              description: 'Job parameters (optional)',
            },
          },
          required: ['jobName'],
        },
      },
      {
        name: 'get_jenkins_build_status',
        description: 'Get status of a Jenkins build',
        inputSchema: {
          type: 'object',
          properties: {
            jobName: {
              type: 'string',
              description: 'Jenkins job name',
            },
            buildNumber: {
              type: 'number',
              description: 'Build number',
            },
          },
          required: ['jobName', 'buildNumber'],
        },
      },
      {
        name: 'deploy_application',
        description: 'Deploy application using kubectl',
        inputSchema: {
          type: 'object',
          properties: {
            manifest: {
              type: 'string',
              description: 'Path to Kubernetes manifest',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
          },
          required: ['manifest', 'namespace'],
        },
      },
      {
        name: 'check_rollout_status',
        description: 'Check deployment rollout status',
        inputSchema: {
          type: 'object',
          properties: {
            deployment: {
              type: 'string',
              description: 'Deployment name',
            },
            namespace: {
              type: 'string',
              description: 'Kubernetes namespace',
            },
          },
          required: ['deployment', 'namespace'],
        },
      }
    );
  }

  return { tools };
});

// Tool execution handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let result: any;

    // Infrastructure tools
    switch (name) {
      case 'terraform':
        result = await infraTools.terraform(args as any);
        break;
      case 'kubectl':
        result = await infraTools.kubectl(args as any);
        break;
      case 'list_k8s_resources':
        result = await infraTools.listK8sResources(args as any);
        break;
      case 'aws_cli':
        result = await infraTools.aws(args as any);
        break;
      case 'gcloud_cli':
        result = await infraTools.gcloud(args as any);
        break;
      case 'azure_cli':
        result = await infraTools.azure(args as any);
        break;
      case 'get_infrastructure_health':
        result = await infraTools.getInfrastructureHealth();
        break;

      // Monitoring tools
      case 'query_prometheus':
        result = await monitoringTools.queryPrometheus(args as any);
        break;
      case 'get_prometheus_alerts':
        result = await monitoringTools.getPrometheusAlerts();
        break;
      case 'query_datadog':
        result = await monitoringTools.queryDatadog(args as any);
        break;
      case 'get_datadog_monitors':
        result = await monitoringTools.getDatadogMonitors(args as any);
        break;
      case 'get_service_health':
        result = await monitoringTools.getServiceHealth(args as any);
        break;
      case 'check_critical_alerts':
        result = await monitoringTools.checkCriticalAlerts();
        break;

      // Incident response tools
      case 'scale_deployment':
        result = await incidentTools.scaleDeployment(args as any);
        break;
      case 'restart_deployment':
        result = await incidentTools.restartDeployment(args as any);
        break;
      case 'rollback_deployment':
        result = await incidentTools.rollbackDeployment(args as any);
        break;
      case 'delete_pods':
        result = await incidentTools.deletePods(args as any);
        break;
      case 'create_pagerduty_incident':
        result = await incidentTools.createPagerDutyIncident(args as any);
        break;
      case 'create_opsgenie_alert':
        result = await incidentTools.createOpsgenieAlert(args as any);
        break;
      case 'auto_remediate':
        result = await incidentTools.autoRemediate(args as any);
        break;
      case 'get_playbook_recommendation':
        result = incidentTools.getPlaybookRecommendation(args as any);
        break;

      // Log analysis tools
      case 'query_elasticsearch':
        result = await logTools.queryElasticsearch(args as any);
        break;
      case 'query_loki':
        result = await logTools.queryLoki(args as any);
        break;
      case 'get_k8s_pod_logs':
        result = await logTools.getK8sPodLogs(args as any);
        break;
      case 'analyze_logs':
        result = await logTools.analyzeLogs(args as any);
        break;
      case 'find_error_pattern':
        result = await logTools.findErrorPattern(args as any);
        break;
      case 'get_log_statistics':
        result = await logTools.getLogStatistics(args as any);
        break;

      // CI/CD tools
      case 'trigger_github_workflow':
        result = await cicdTools.triggerGitHubWorkflow(args as any);
        break;
      case 'get_github_workflow_status':
        result = await cicdTools.getGitHubWorkflowStatus(args as any);
        break;
      case 'list_github_workflow_runs':
        result = await cicdTools.listGitHubWorkflowRuns(args as any);
        break;
      case 'trigger_gitlab_pipeline':
        result = await cicdTools.triggerGitLabPipeline(args as any);
        break;
      case 'get_gitlab_pipeline_status':
        result = await cicdTools.getGitLabPipelineStatus(args as any);
        break;
      case 'trigger_jenkins_job':
        result = await cicdTools.triggerJenkinsJob(args as any);
        break;
      case 'get_jenkins_build_status':
        result = await cicdTools.getJenkinsBuildStatus(args as any);
        break;
      case 'deploy_application':
        result = await cicdTools.deployApplication(args as any);
        break;
      case 'check_rollout_status':
        result = await cicdTools.checkRolloutStatus(args as any);
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error: any) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('DevOps Automation MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
