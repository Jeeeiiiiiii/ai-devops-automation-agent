/**
 * Configuration loader for the DevOps Automation MCP Server
 */

import { config as dotenvConfig } from 'dotenv';
import { Config } from './types.js';

dotenvConfig();

export function loadConfig(): Config {
  const config: Config = {
    aws: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'us-east-1',
    },
    gcp: {
      projectId: process.env.GCP_PROJECT_ID,
      credentialsPath: process.env.GCP_CREDENTIALS_PATH,
    },
    azure: {
      subscriptionId: process.env.AZURE_SUBSCRIPTION_ID,
      tenantId: process.env.AZURE_TENANT_ID,
      clientId: process.env.AZURE_CLIENT_ID,
      clientSecret: process.env.AZURE_CLIENT_SECRET,
    },
    kubeconfig: process.env.KUBECONFIG,
    prometheus: {
      url: process.env.PROMETHEUS_URL || 'http://localhost:9090',
    },
    grafana: {
      url: process.env.GRAFANA_URL || 'http://localhost:3000',
      apiKey: process.env.GRAFANA_API_KEY,
    },
    datadog: {
      apiKey: process.env.DATADOG_API_KEY,
      appKey: process.env.DATADOG_APP_KEY,
      site: process.env.DATADOG_SITE || 'datadoghq.com',
    },
    elasticsearch: {
      url: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
      username: process.env.ELASTICSEARCH_USERNAME,
      password: process.env.ELASTICSEARCH_PASSWORD,
    },
    loki: {
      url: process.env.LOKI_URL || 'http://localhost:3100',
    },
    github: {
      token: process.env.GITHUB_TOKEN,
    },
    gitlab: {
      token: process.env.GITLAB_TOKEN,
    },
    jenkins: {
      url: process.env.JENKINS_URL || 'http://localhost:8080',
      user: process.env.JENKINS_USER,
      token: process.env.JENKINS_TOKEN,
    },
    pagerduty: {
      apiKey: process.env.PAGERDUTY_API_KEY,
    },
    opsgenie: {
      apiKey: process.env.OPSGENIE_API_KEY,
    },
    terraform: {
      workspaceDir: process.env.TF_WORKSPACE_DIR,
    },
    features: {
      infrastructure: process.env.ENABLE_INFRASTRUCTURE !== 'false',
      monitoring: process.env.ENABLE_MONITORING !== 'false',
      incidentResponse: process.env.ENABLE_INCIDENT_RESPONSE !== 'false',
      logAnalysis: process.env.ENABLE_LOG_ANALYSIS !== 'false',
      cicd: process.env.ENABLE_CICD !== 'false',
      dangerousOps: process.env.ENABLE_DANGEROUS_OPS === 'true',
    },
  };

  return config;
}

export function validateConfig(config: Config): string[] {
  const warnings: string[] = [];

  // Check for common configurations
  if (!config.aws?.accessKeyId && !config.gcp?.projectId && !config.azure?.subscriptionId) {
    warnings.push('No cloud provider credentials configured');
  }

  if (config.features?.monitoring && !config.prometheus?.url && !config.datadog?.apiKey) {
    warnings.push('Monitoring enabled but no monitoring service configured');
  }

  if (config.features?.logAnalysis && !config.elasticsearch?.url && !config.loki?.url) {
    warnings.push('Log analysis enabled but no logging service configured');
  }

  return warnings;
}
