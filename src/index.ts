#!/usr/bin/env node

/**
 * Root Cause Correlation MCP Server
 *
 * A focused MCP server for CoreMedia CMS operations that answers "WHY did it break?"
 * by correlating data across Kubernetes, Jenkins, Prometheus, and Elasticsearch.
 *
 * Tools: 15 focused tools (down from 40+ generic tools)
 * Integrations: kubectl, Jenkins API, Prometheus API, Elasticsearch API
 * All operations are READ-ONLY — no deployments, scaling, or destructive actions.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { loadConfig, validateConfig, getClientNamespace } from './config.js';
import { KubernetesTools } from './tools/kubernetes.js';
import { JenkinsQueryTools } from './tools/jenkins-query.js';
import { MonitoringQueryTools } from './tools/monitoring-query.js';
import { LogQueryTools } from './tools/log-query.js';
import { CorrelationTools } from './tools/correlation.js';

// Load configuration
const config = loadConfig();
const warnings = validateConfig(config);

if (warnings.length > 0) {
  console.error('Configuration warnings:', warnings);
}

// Initialize tool classes
const k8sTools = new KubernetesTools(config);
const jenkinsTools = new JenkinsQueryTools(config);
const monitoringTools = new MonitoringQueryTools(config);
const logTools = new LogQueryTools(config);
const correlationTools = new CorrelationTools(config);

// Create MCP server
const server = new Server(
  {
    name: 'root-cause-correlation-mcp',
    version: '2.0.0',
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

  // --- Kubernetes tools (read-only) ---
  if (config.features?.kubernetesQueries) {
    tools.push(
      {
        name: 'get_pods',
        description: 'Get pod status for a Kubernetes namespace. Shows pod health, restart counts, images, and resource limits. Use this to check what is currently happening in a client namespace.',
        inputSchema: {
          type: 'object',
          properties: {
            namespace: { type: 'string', description: 'Kubernetes namespace (e.g., cltl-coremedia)' },
            labelSelector: { type: 'string', description: 'Label selector to filter pods (optional)' },
          },
          required: ['namespace'],
        },
      },
      {
        name: 'get_pod_logs',
        description: 'Get logs from a specific pod. Use this to read error messages and stack traces from a crashing or unhealthy pod.',
        inputSchema: {
          type: 'object',
          properties: {
            pod: { type: 'string', description: 'Pod name' },
            namespace: { type: 'string', description: 'Kubernetes namespace' },
            container: { type: 'string', description: 'Container name (optional)' },
            lines: { type: 'number', description: 'Number of lines to retrieve (default: 200)' },
            since: { type: 'string', description: 'Time duration e.g. 1h, 30m (optional)' },
            previous: { type: 'boolean', description: 'Get logs from previous crashed container (optional)' },
          },
          required: ['pod', 'namespace'],
        },
      },
      {
        name: 'get_events',
        description: 'Get recent Kubernetes events for a namespace. Events show OOM kills, scheduling failures, image pull errors, and other cluster-level issues. Essential for root cause analysis.',
        inputSchema: {
          type: 'object',
          properties: {
            namespace: { type: 'string', description: 'Kubernetes namespace' },
          },
          required: ['namespace'],
        },
      },
      {
        name: 'get_deployments',
        description: 'Get deployment info for a namespace including image tags, replica counts, and readiness. Use this to check what version is running and if replicas are healthy.',
        inputSchema: {
          type: 'object',
          properties: {
            namespace: { type: 'string', description: 'Kubernetes namespace' },
          },
          required: ['namespace'],
        },
      },
      {
        name: 'get_node_resources',
        description: 'Get CPU and memory usage for all cluster nodes. Use this to check if node resource pressure is causing pod issues.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      }
    );
  }

  // --- Jenkins tools (read-only) ---
  if (config.features?.jenkinsQueries) {
    tools.push(
      {
        name: 'get_recent_deploys',
        description: 'Get recent Jenkins deploy builds for a specific job path. Use this to check when the last deployment happened and whether it succeeded. Essential for correlating deployments with incidents.',
        inputSchema: {
          type: 'object',
          properties: {
            jobPath: { type: 'string', description: 'Jenkins job path (e.g., cms/cltl/prod/deploy/cms-deploy)' },
            limit: { type: 'number', description: 'Number of builds to return (default: 5)' },
          },
          required: ['jobPath'],
        },
      },
      {
        name: 'get_build_details',
        description: 'Get detailed info about a specific Jenkins build including parameters, result, and duration. Use this to see what version or image tag was deployed.',
        inputSchema: {
          type: 'object',
          properties: {
            jobPath: { type: 'string', description: 'Jenkins job path' },
            buildNumber: { type: 'number', description: 'Build number' },
          },
          required: ['jobPath', 'buildNumber'],
        },
      },
      {
        name: 'get_build_console',
        description: 'Get Jenkins build console output (logs). Use this when a deploy failed and you need to see why.',
        inputSchema: {
          type: 'object',
          properties: {
            jobPath: { type: 'string', description: 'Jenkins job path' },
            buildNumber: { type: 'number', description: 'Build number' },
            tailLines: { type: 'number', description: 'Only return last N lines (optional)' },
          },
          required: ['jobPath', 'buildNumber'],
        },
      }
    );
  }

  // --- Prometheus tools (read-only) ---
  if (config.features?.prometheusQueries) {
    tools.push(
      {
        name: 'query_prometheus',
        description: 'Query Prometheus metrics using PromQL. Use this to check resource usage trends, request rates, and error rates over time.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'PromQL query' },
            start: { type: 'string', description: 'Start time for range query (Unix timestamp or ISO, optional)' },
            end: { type: 'string', description: 'End time for range query (optional)' },
            step: { type: 'string', description: 'Query step interval (default: 60s)' },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_resource_trend',
        description: 'Get memory or CPU usage trend for a namespace over time. Use this to see when resource usage changed — essential for correlating with deployments.',
        inputSchema: {
          type: 'object',
          properties: {
            namespace: { type: 'string', description: 'Kubernetes namespace' },
            resource: { type: 'string', enum: ['memory', 'cpu'], description: 'Resource type' },
            duration: { type: 'string', description: 'Lookback duration e.g. 2h, 24h (default: 2h)' },
          },
          required: ['namespace', 'resource'],
        },
      },
      {
        name: 'get_firing_alerts',
        description: 'Get currently firing Prometheus alerts. Shows alert name, severity, affected namespace/pod.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      }
    );
  }

  // --- Elasticsearch log tools (read-only) ---
  if (config.features?.elasticsearchQueries) {
    tools.push(
      {
        name: 'search_logs',
        description: 'Search application logs in Elasticsearch. Logs are collected by Filebeat from all pods. Use this to find error messages, exceptions, and patterns.',
        inputSchema: {
          type: 'object',
          properties: {
            namespace: { type: 'string', description: 'Kubernetes namespace to search logs for' },
            errorPattern: { type: 'string', description: 'Error pattern to search (default: ERROR OR Exception OR OOM)' },
            since: { type: 'string', description: 'Start time ISO format or relative like now-2h (optional)' },
            limit: { type: 'number', description: 'Max results (default: 50)' },
          },
          required: ['namespace'],
        },
      }
    );
  }

  // --- Cross-client correlation tools (the unique value) ---
  if (config.features?.crossClientAnalysis) {
    tools.push(
      {
        name: 'compare_client_health',
        description: 'Compare pod health across all 12 CoreMedia clients for a given environment. Answers: "Is this issue affecting just CLTL, or all clients?" Shows unhealthy pods per client.',
        inputSchema: {
          type: 'object',
          properties: {
            environment: { type: 'string', description: 'Environment (int, uat, prod, dr)' },
            clients: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific clients to check (optional, defaults to all 12)',
            },
          },
          required: ['environment'],
        },
      },
      {
        name: 'compare_deployed_versions',
        description: 'Compare deployed CMS versions across all clients. Answers: "Which clients are on v12.3.1 vs v12.3.0? Is DR in sync with PROD?" Shows image tags per client.',
        inputSchema: {
          type: 'object',
          properties: {
            environment: { type: 'string', description: 'Environment (int, uat, prod, dr)' },
            clients: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific clients to check (optional, defaults to all 12)',
            },
          },
          required: ['environment'],
        },
      },
      {
        name: 'get_changes_timeline',
        description: 'Get a combined timeline of recent changes for a client: Kubernetes events + Jenkins deploys. Answers: "What changed in the last few hours?" Sorted by time.',
        inputSchema: {
          type: 'object',
          properties: {
            client: { type: 'string', description: 'Client code (e.g., cltl, ebl, elec)' },
            environment: { type: 'string', description: 'Environment (int, uat, prod, dr)' },
            hoursBack: { type: 'number', description: 'How many hours to look back (default: all recent)' },
          },
          required: ['client', 'environment'],
        },
      },
      {
        name: 'correlate_incident',
        description: 'Gather all relevant data for a client incident in one call: pod status, events, deployments, recent Jenkins deploys, error logs, and memory usage. This is the primary root cause correlation tool — use it when something is broken and you need to find WHY.',
        inputSchema: {
          type: 'object',
          properties: {
            client: { type: 'string', description: 'Client code (e.g., cltl, ebl, elec)' },
            environment: { type: 'string', description: 'Environment (int, uat, prod, dr)' },
            symptom: { type: 'string', description: 'Describe the symptom (e.g., pod crashing, high error rate, slow response)' },
          },
          required: ['client', 'environment', 'symptom'],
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

    switch (name) {
      // Kubernetes tools
      case 'get_pods':
        result = await k8sTools.getPods(args as any);
        break;
      case 'get_pod_logs':
        result = await k8sTools.getPodLogs(args as any);
        break;
      case 'get_events':
        result = await k8sTools.getEvents(args as any);
        break;
      case 'get_deployments':
        result = await k8sTools.getDeployments(args as any);
        break;
      case 'get_node_resources':
        result = await k8sTools.getNodeResources();
        break;

      // Jenkins tools
      case 'get_recent_deploys':
        result = await jenkinsTools.getRecentBuilds(args as any);
        break;
      case 'get_build_details':
        result = await jenkinsTools.getBuildDetails(args as any);
        break;
      case 'get_build_console':
        result = await jenkinsTools.getBuildConsoleOutput(args as any);
        break;

      // Prometheus tools
      case 'query_prometheus':
        result = await monitoringTools.queryPrometheus(args as any);
        break;
      case 'get_resource_trend':
        result = await monitoringTools.getResourceTrend(args as any);
        break;
      case 'get_firing_alerts':
        result = await monitoringTools.getAlerts();
        break;

      // Elasticsearch tools
      case 'search_logs':
        result = await logTools.searchErrors(args as any);
        break;

      // Cross-client correlation tools
      case 'compare_client_health':
        result = await correlationTools.compareClientHealth(args as any);
        break;
      case 'compare_deployed_versions':
        result = await correlationTools.compareDeployedVersions(args as any);
        break;
      case 'get_changes_timeline':
        result = await correlationTools.getRecentChangesTimeline(args as any);
        break;
      case 'correlate_incident':
        result = await correlationTools.correlateIncident(args as any);
        break;

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: 'text',
          text: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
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
  console.error('Root Cause Correlation MCP Server running on stdio');
  console.error(`Configured clients: ${config.coremedia?.clients?.join(', ')}`);
  console.error(`Configured environments: ${config.coremedia?.environments?.join(', ')}`);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
