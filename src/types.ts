/**
 * Type definitions for the Root Cause Correlation MCP Server
 *
 * Focused on: kubectl, Jenkins, Prometheus, Elasticsearch
 * Tailored for: CoreMedia CMS on Azure AKS (12 clients x 4 environments)
 */

export interface Config {
  // Kubernetes (Azure AKS)
  kubeconfig?: string;

  // Monitoring (Prometheus via kube-prometheus-stack)
  prometheus?: {
    url: string;
  };

  // Logging (Elasticsearch via ECK)
  elasticsearch?: {
    url: string;
    username?: string;
    password?: string;
  };

  // CI/CD (Jenkins)
  jenkins?: {
    url: string;
    user?: string;
    token?: string;
  };

  // Company-specific: CoreMedia client namespaces
  coremedia?: {
    clients: string[]; // e.g., ['cltl', 'ebl', 'elec', 'elx', 'hel', 'pvi', 'tr', 'bp', 'bar', 'cle', 'gvi', 'vde']
    environments: string[]; // e.g., ['int', 'uat', 'prod', 'dr']
    namespacePattern: string; // e.g., '{client}-coremedia'
    jenkinsPathPattern: string; // e.g., 'cms/{client}/{env}/deploy'
  };

  // Feature flags
  features?: {
    kubernetesQueries?: boolean;
    prometheusQueries?: boolean;
    elasticsearchQueries?: boolean;
    jenkinsQueries?: boolean;
    crossClientAnalysis?: boolean;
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

export interface ClientHealthStatus {
  client: string;
  environment: string;
  namespace: string;
  podsTotal: number;
  podsHealthy: number;
  podsUnhealthy: number;
  unhealthyPods: Array<{
    name: string;
    status: string;
    restarts: number;
    reason?: string;
  }>;
}

export interface DeploymentInfo {
  client: string;
  environment: string;
  jobName: string;
  buildNumber: number;
  result: string;
  timestamp: string;
  duration: number;
  imageTag?: string;
}

export interface CorrelationResult {
  summary: string;
  timeline: Array<{
    timestamp: string;
    source: string;
    event: string;
  }>;
  affectedClients: string[];
  possibleCauses: string[];
  recommendedActions: string[];
}
