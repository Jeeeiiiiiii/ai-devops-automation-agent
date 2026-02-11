/**
 * Cross-client correlation tools
 *
 * These are the tools unique to this MCP server — they don't exist in Lens,
 * Kibana, Jenkins, or any single tool. They correlate data across multiple
 * systems and multiple clients to answer "WHY did it break?"
 */

import { Config, ClientHealthStatus } from '../types.js';
import { KubernetesTools } from './kubernetes.js';
import { JenkinsQueryTools } from './jenkins-query.js';
import { MonitoringQueryTools } from './monitoring-query.js';
import { LogQueryTools } from './log-query.js';
import { getClientNamespace, getJenkinsJobPath } from '../config.js';

export class CorrelationTools {
  private k8s: KubernetesTools;
  private jenkins: JenkinsQueryTools;
  private monitoring: MonitoringQueryTools;
  private logs: LogQueryTools;

  constructor(private config: Config) {
    this.k8s = new KubernetesTools(config);
    this.jenkins = new JenkinsQueryTools(config);
    this.monitoring = new MonitoringQueryTools(config);
    this.logs = new LogQueryTools(config);
  }

  /**
   * Compare health status across all clients for a given environment
   * Answers: "Is this issue affecting one client or all of them?"
   */
  async compareClientHealth(args: {
    environment: string;
    clients?: string[];
  }): Promise<ClientHealthStatus[]> {
    const clients = args.clients || this.config.coremedia?.clients || [];
    const results: ClientHealthStatus[] = [];

    for (const client of clients) {
      const namespace = getClientNamespace(this.config, client);

      try {
        const pods = await this.k8s.getPods({ namespace });

        const unhealthyPods = pods.filter(
          (p: any) => p.status !== 'Running' || !p.ready || p.restarts > 3
        );

        results.push({
          client,
          environment: args.environment,
          namespace,
          podsTotal: pods.length,
          podsHealthy: pods.length - unhealthyPods.length,
          podsUnhealthy: unhealthyPods.length,
          unhealthyPods: unhealthyPods.map((p: any) => ({
            name: p.name,
            status: p.status,
            restarts: p.restarts,
            reason: p.reason,
          })),
        });
      } catch {
        results.push({
          client,
          environment: args.environment,
          namespace,
          podsTotal: 0,
          podsHealthy: 0,
          podsUnhealthy: 0,
          unhealthyPods: [],
        });
      }
    }

    return results;
  }

  /**
   * Compare deployed versions across all clients for an environment
   * Answers: "Which clients are on which version? Is DR in sync with PROD?"
   */
  async compareDeployedVersions(args: {
    environment: string;
    clients?: string[];
  }): Promise<any> {
    const clients = args.clients || this.config.coremedia?.clients || [];
    const results: any[] = [];

    for (const client of clients) {
      const namespace = getClientNamespace(this.config, client);

      try {
        const deployments = await this.k8s.getDeployments({ namespace });

        // Extract image tags from key deployments
        const cmsDeployments = deployments.filter((d: any) =>
          d.name?.includes('content-management') ||
          d.name?.includes('master-live') ||
          d.name?.includes('cae-feeder') ||
          d.name?.includes('cae-live')
        );

        results.push({
          client,
          environment: args.environment,
          namespace,
          deployments: cmsDeployments.map((d: any) => ({
            name: d.name,
            image: d.image,
            readyReplicas: d.readyReplicas,
            replicas: d.replicas,
          })),
        });
      } catch {
        results.push({
          client,
          environment: args.environment,
          namespace,
          deployments: [],
          error: 'Could not query namespace',
        });
      }
    }

    return results;
  }

  /**
   * Get a timeline of recent changes for a specific client
   * Answers: "What changed in the last N hours?" across K8s events + Jenkins deploys
   */
  async getRecentChangesTimeline(args: {
    client: string;
    environment: string;
    hoursBack?: number;
  }): Promise<any> {
    const namespace = getClientNamespace(this.config, args.client);
    const timeline: Array<{ timestamp: string; source: string; event: string }> = [];

    // 1. Get Kubernetes events
    try {
      const events = await this.k8s.getEvents({ namespace });
      events.forEach((event: any) => {
        timeline.push({
          timestamp: event.lastTimestamp || event.firstTimestamp,
          source: 'kubernetes',
          event: `[${event.type}] ${event.reason}: ${event.message} (${event.involvedObject})`,
        });
      });
    } catch {
      // K8s events unavailable
    }

    // 2. Get recent Jenkins deploys
    try {
      const jobPath = getJenkinsJobPath(this.config, args.client, args.environment);
      const builds = await this.jenkins.getRecentBuilds({ jobPath, limit: 5 });
      builds.forEach((build: any) => {
        timeline.push({
          timestamp: build.timestamp,
          source: 'jenkins',
          event: `Deploy ${build.displayName} — ${build.result} (duration: ${Math.round(build.duration / 1000)}s)`,
        });
      });
    } catch {
      // Jenkins unavailable
    }

    // Sort by timestamp descending
    timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Filter by hours back
    if (args.hoursBack) {
      const cutoff = new Date(Date.now() - args.hoursBack * 60 * 60 * 1000).toISOString();
      return timeline.filter((t) => t.timestamp >= cutoff);
    }

    return timeline;
  }

  /**
   * Correlate an incident for a specific client by gathering all relevant data
   * This is the primary "WHY did it break?" tool
   */
  async correlateIncident(args: {
    client: string;
    environment: string;
    symptom: string; // e.g., "pod crashing", "high error rate", "slow response"
  }): Promise<any> {
    const namespace = getClientNamespace(this.config, args.client);
    const correlation: any = {
      client: args.client,
      environment: args.environment,
      namespace,
      symptom: args.symptom,
      data: {},
    };

    // 1. Pod status
    try {
      correlation.data.pods = await this.k8s.getPods({ namespace });
    } catch (e: any) {
      correlation.data.pods = { error: e.message };
    }

    // 2. Recent events
    try {
      correlation.data.events = await this.k8s.getEvents({ namespace });
    } catch (e: any) {
      correlation.data.events = { error: e.message };
    }

    // 3. Deployment versions
    try {
      correlation.data.deployments = await this.k8s.getDeployments({ namespace });
    } catch (e: any) {
      correlation.data.deployments = { error: e.message };
    }

    // 4. Recent Jenkins deploys
    try {
      const jobPath = getJenkinsJobPath(this.config, args.client, args.environment);
      correlation.data.recentDeploys = await this.jenkins.getRecentBuilds({
        jobPath,
        limit: 5,
      });
    } catch (e: any) {
      correlation.data.recentDeploys = { error: e.message };
    }

    // 5. Error logs from Elasticsearch
    try {
      correlation.data.recentErrors = await this.logs.queryElasticsearch({
        index: 'filebeat-*',
        query: `kubernetes.namespace:"${namespace}" AND (level:ERROR OR level:error)`,
        limit: 20,
      });
    } catch (e: any) {
      correlation.data.recentErrors = { error: e.message };
    }

    // 6. Prometheus metrics (memory, CPU)
    try {
      correlation.data.memoryUsage = await this.monitoring.queryPrometheus({
        query: `container_memory_working_set_bytes{namespace="${namespace}"}`,
      });
    } catch (e: any) {
      correlation.data.memoryUsage = { error: e.message };
    }

    // 7. Node resources
    try {
      correlation.data.nodeResources = await this.k8s.getNodeResources();
    } catch (e: any) {
      correlation.data.nodeResources = { error: e.message };
    }

    return correlation;
  }
}
