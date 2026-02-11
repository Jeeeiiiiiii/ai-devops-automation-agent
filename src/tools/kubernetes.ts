/**
 * Kubernetes query tools for root cause correlation
 *
 * Read-only operations: pod status, logs, events, deployment info
 * No write operations (no scale, restart, delete)
 */

import { Config, ExecutionResult } from '../types.js';
import { executeCommand, sanitizeArg } from '../utils.js';

export class KubernetesTools {
  constructor(private config: Config) {}

  private get env(): Record<string, string> | undefined {
    return this.config.kubeconfig ? { KUBECONFIG: this.config.kubeconfig } : undefined;
  }

  /**
   * Get pod status for a namespace
   */
  async getPods(args: {
    namespace: string;
    labelSelector?: string;
  }): Promise<any> {
    let command = `kubectl get pods -n ${sanitizeArg(args.namespace)} -o json`;
    if (args.labelSelector) {
      command += ` -l ${sanitizeArg(args.labelSelector)}`;
    }

    const result = await executeCommand(command, { env: this.env });
    if (!result.success || !result.output) {
      throw new Error(`Failed to get pods: ${result.error}`);
    }

    const data = JSON.parse(result.output);
    return (data.items || []).map((pod: any) => ({
      name: pod.metadata?.name,
      namespace: pod.metadata?.namespace,
      status: pod.status?.phase,
      restarts: pod.status?.containerStatuses?.[0]?.restartCount || 0,
      ready: pod.status?.containerStatuses?.every((c: any) => c.ready) || false,
      reason: pod.status?.containerStatuses?.[0]?.state?.waiting?.reason || null,
      image: pod.spec?.containers?.[0]?.image,
      nodeName: pod.spec?.nodeName,
      startTime: pod.status?.startTime,
      resourceLimits: {
        cpu: pod.spec?.containers?.[0]?.resources?.limits?.cpu,
        memory: pod.spec?.containers?.[0]?.resources?.limits?.memory,
      },
      resourceRequests: {
        cpu: pod.spec?.containers?.[0]?.resources?.requests?.cpu,
        memory: pod.spec?.containers?.[0]?.resources?.requests?.memory,
      },
    }));
  }

  /**
   * Get pod logs
   */
  async getPodLogs(args: {
    pod: string;
    namespace: string;
    container?: string;
    lines?: number;
    since?: string;
    previous?: boolean;
  }): Promise<string> {
    let command = `kubectl logs ${sanitizeArg(args.pod)} -n ${sanitizeArg(args.namespace)}`;
    if (args.container) command += ` -c ${sanitizeArg(args.container)}`;
    if (args.lines) command += ` --tail=${args.lines}`;
    if (args.since) command += ` --since=${sanitizeArg(args.since)}`;
    if (args.previous) command += ' --previous';

    const result = await executeCommand(command, { env: this.env });
    if (!result.success) {
      throw new Error(`Failed to get pod logs: ${result.error}`);
    }
    return result.output || '';
  }

  /**
   * Describe a pod (events, conditions, volumes)
   */
  async describePod(args: {
    pod: string;
    namespace: string;
  }): Promise<string> {
    const command = `kubectl describe pod ${sanitizeArg(args.pod)} -n ${sanitizeArg(args.namespace)}`;
    const result = await executeCommand(command, { env: this.env });
    if (!result.success) {
      throw new Error(`Failed to describe pod: ${result.error}`);
    }
    return result.output || '';
  }

  /**
   * Get recent events in a namespace (useful for root cause — shows scheduling, OOM, pull errors)
   */
  async getEvents(args: {
    namespace: string;
    since?: string;
  }): Promise<any> {
    let command = `kubectl get events -n ${sanitizeArg(args.namespace)} --sort-by=.lastTimestamp -o json`;

    const result = await executeCommand(command, { env: this.env });
    if (!result.success || !result.output) {
      throw new Error(`Failed to get events: ${result.error}`);
    }

    const data = JSON.parse(result.output);
    return (data.items || []).map((event: any) => ({
      type: event.type,
      reason: event.reason,
      message: event.message,
      involvedObject: `${event.involvedObject?.kind}/${event.involvedObject?.name}`,
      count: event.count,
      firstTimestamp: event.firstTimestamp,
      lastTimestamp: event.lastTimestamp,
    }));
  }

  /**
   * Get deployment info (image tags, replicas, strategy)
   */
  async getDeployments(args: {
    namespace: string;
  }): Promise<any> {
    const command = `kubectl get deployments -n ${sanitizeArg(args.namespace)} -o json`;
    const result = await executeCommand(command, { env: this.env });
    if (!result.success || !result.output) {
      throw new Error(`Failed to get deployments: ${result.error}`);
    }

    const data = JSON.parse(result.output);
    return (data.items || []).map((dep: any) => ({
      name: dep.metadata?.name,
      namespace: dep.metadata?.namespace,
      replicas: dep.spec?.replicas,
      readyReplicas: dep.status?.readyReplicas || 0,
      updatedReplicas: dep.status?.updatedReplicas || 0,
      availableReplicas: dep.status?.availableReplicas || 0,
      image: dep.spec?.template?.spec?.containers?.[0]?.image,
      lastUpdated: dep.metadata?.managedFields?.[0]?.time || dep.metadata?.creationTimestamp,
    }));
  }

  /**
   * Get node resource usage (useful for root cause — node pressure can cause pod issues)
   */
  async getNodeResources(): Promise<any> {
    const command = 'kubectl top nodes --no-headers';
    const result = await executeCommand(command, { env: this.env });
    if (!result.success || !result.output) {
      return { error: 'kubectl top not available — metrics-server may not be installed' };
    }

    return result.output.trim().split('\n').map((line: string) => {
      const parts = line.trim().split(/\s+/);
      return {
        node: parts[0],
        cpuUsage: parts[1],
        cpuPercent: parts[2],
        memoryUsage: parts[3],
        memoryPercent: parts[4],
      };
    });
  }
}
