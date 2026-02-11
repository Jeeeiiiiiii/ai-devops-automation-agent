/**
 * Configuration loader for the Root Cause Correlation MCP Server
 *
 * Only loads credentials for: Kubernetes, Prometheus, Elasticsearch, Jenkins
 * Plus company-specific CoreMedia client configuration
 */

import { config as dotenvConfig } from 'dotenv';
import { Config } from './types.js';

dotenvConfig();

export function loadConfig(): Config {
  // Parse comma-separated client list
  const clientsRaw = process.env.COREMEDIA_CLIENTS || 'cltl,ebl,elec,elx,hel,pvi,tr,bp,bar,cle,gvi,vde';
  const environmentsRaw = process.env.COREMEDIA_ENVIRONMENTS || 'int,uat,prod,dr';

  const config: Config = {
    // Kubernetes (Azure AKS)
    kubeconfig: process.env.KUBECONFIG,

    // Monitoring (Prometheus)
    prometheus: {
      url: process.env.PROMETHEUS_URL || 'http://localhost:9090',
    },

    // Logging (Elasticsearch via ECK)
    elasticsearch: {
      url: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
      username: process.env.ELASTICSEARCH_USERNAME,
      password: process.env.ELASTICSEARCH_PASSWORD,
    },

    // CI/CD (Jenkins)
    jenkins: {
      url: process.env.JENKINS_URL || 'http://localhost:8080',
      user: process.env.JENKINS_USER,
      token: process.env.JENKINS_TOKEN,
    },

    // Company-specific: CoreMedia configuration
    coremedia: {
      clients: clientsRaw.split(',').map((c) => c.trim()),
      environments: environmentsRaw.split(',').map((e) => e.trim()),
      namespacePattern: process.env.COREMEDIA_NAMESPACE_PATTERN || '{client}-coremedia',
      jenkinsPathPattern: process.env.COREMEDIA_JENKINS_PATH || 'cms/{client}/{env}/deploy',
    },

    // Feature flags — all read-only by default
    features: {
      kubernetesQueries: process.env.ENABLE_KUBERNETES !== 'false',
      prometheusQueries: process.env.ENABLE_PROMETHEUS !== 'false',
      elasticsearchQueries: process.env.ENABLE_ELASTICSEARCH !== 'false',
      jenkinsQueries: process.env.ENABLE_JENKINS !== 'false',
      crossClientAnalysis: process.env.ENABLE_CROSS_CLIENT !== 'false',
    },
  };

  return config;
}

export function validateConfig(config: Config): string[] {
  const warnings: string[] = [];

  if (!config.kubeconfig) {
    warnings.push('KUBECONFIG not set — Kubernetes queries will use default context');
  }

  if (config.features?.prometheusQueries && config.prometheus?.url === 'http://localhost:9090') {
    warnings.push('Prometheus URL is default (localhost:9090) — set PROMETHEUS_URL for your cluster');
  }

  if (config.features?.elasticsearchQueries && config.elasticsearch?.url === 'http://localhost:9200') {
    warnings.push('Elasticsearch URL is default (localhost:9200) — set ELASTICSEARCH_URL for your cluster');
  }

  if (config.features?.jenkinsQueries && (!config.jenkins?.user || !config.jenkins?.token)) {
    warnings.push('Jenkins credentials not configured — deploy history queries will fail');
  }

  if (!config.coremedia?.clients?.length) {
    warnings.push('No CoreMedia clients configured — set COREMEDIA_CLIENTS');
  }

  return warnings;
}

/**
 * Helper to resolve namespace for a given client
 */
export function getClientNamespace(config: Config, client: string): string {
  const pattern = config.coremedia?.namespacePattern || '{client}-coremedia';
  return pattern.replace('{client}', client);
}

/**
 * Helper to resolve Jenkins job path for a given client/environment
 */
export function getJenkinsJobPath(config: Config, client: string, env: string): string {
  const pattern = config.coremedia?.jenkinsPathPattern || 'cms/{client}/{env}/deploy';
  return pattern.replace('{client}', client).replace('{env}', env);
}
