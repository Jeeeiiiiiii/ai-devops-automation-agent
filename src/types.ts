/**
 * Type definitions for the DevOps Automation MCP Server
 */

export interface Config {
  // Cloud providers
  aws?: {
    accessKeyId?: string;
    secretAccessKey?: string;
    region?: string;
  };
  gcp?: {
    projectId?: string;
    credentialsPath?: string;
  };
  azure?: {
    subscriptionId?: string;
    tenantId?: string;
    clientId?: string;
    clientSecret?: string;
  };

  // Kubernetes
  kubeconfig?: string;

  // Monitoring
  prometheus?: {
    url: string;
  };
  grafana?: {
    url: string;
    apiKey?: string;
  };
  datadog?: {
    apiKey?: string;
    appKey?: string;
    site?: string;
  };

  // Logging
  elasticsearch?: {
    url: string;
    username?: string;
    password?: string;
  };
  loki?: {
    url: string;
  };

  // CI/CD
  github?: {
    token?: string;
  };
  gitlab?: {
    token?: string;
  };
  jenkins?: {
    url: string;
    user?: string;
    token?: string;
  };

  // Incident Management
  pagerduty?: {
    apiKey?: string;
  };
  opsgenie?: {
    apiKey?: string;
  };

  // Terraform
  terraform?: {
    workspaceDir?: string;
  };

  // Feature flags
  features?: {
    infrastructure?: boolean;
    monitoring?: boolean;
    incidentResponse?: boolean;
    logAnalysis?: boolean;
    cicd?: boolean;
    dangerousOps?: boolean;
  };
}

export interface ExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  exitCode?: number;
}

export interface MetricQuery {
  query: string;
  start?: string;
  end?: string;
  step?: string;
}

export interface LogQuery {
  query: string;
  limit?: number;
  start?: string;
  end?: string;
}

export interface ResourceInfo {
  id: string;
  name: string;
  type: string;
  status: string;
  metadata?: Record<string, any>;
}

export interface IncidentInfo {
  id: string;
  title: string;
  severity: string;
  status: string;
  createdAt: string;
  description?: string;
}
