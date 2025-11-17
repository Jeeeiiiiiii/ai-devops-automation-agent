/**
 * Incident response and remediation tools
 */

import axios from 'axios';
import { Config, IncidentInfo } from '../types.js';
import { executeCommand, formatError } from '../utils.js';

export class IncidentResponseTools {
  constructor(private config: Config) {}

  /**
   * Scale a Kubernetes deployment
   */
  async scaleDeployment(args: {
    deployment: string;
    namespace: string;
    replicas: number;
  }): Promise<{ success: boolean; message: string }> {
    if (!this.config.features?.incidentResponse) {
      return {
        success: false,
        message: 'Incident response features are disabled',
      };
    }

    const command = `kubectl scale deployment ${args.deployment} --replicas=${args.replicas} -n ${args.namespace}`;

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    return {
      success: result.success,
      message: result.success
        ? `Scaled ${args.deployment} to ${args.replicas} replicas`
        : result.error || 'Failed to scale deployment',
    };
  }

  /**
   * Restart pods for a deployment
   */
  async restartDeployment(args: {
    deployment: string;
    namespace: string;
  }): Promise<{ success: boolean; message: string }> {
    if (!this.config.features?.incidentResponse) {
      return {
        success: false,
        message: 'Incident response features are disabled',
      };
    }

    const command = `kubectl rollout restart deployment/${args.deployment} -n ${args.namespace}`;

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    return {
      success: result.success,
      message: result.success
        ? `Restarted deployment ${args.deployment}`
        : result.error || 'Failed to restart deployment',
    };
  }

  /**
   * Rollback a Kubernetes deployment
   */
  async rollbackDeployment(args: {
    deployment: string;
    namespace: string;
    revision?: number;
  }): Promise<{ success: boolean; message: string }> {
    if (!this.config.features?.incidentResponse || !this.config.features?.dangerousOps) {
      return {
        success: false,
        message: 'Rollback requires both incident response and dangerous ops to be enabled',
      };
    }

    let command = `kubectl rollout undo deployment/${args.deployment} -n ${args.namespace}`;

    if (args.revision) {
      command += ` --to-revision=${args.revision}`;
    }

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    return {
      success: result.success,
      message: result.success
        ? `Rolled back deployment ${args.deployment}${args.revision ? ` to revision ${args.revision}` : ''}`
        : result.error || 'Failed to rollback deployment',
    };
  }

  /**
   * Delete pods matching a label
   */
  async deletePods(args: {
    namespace: string;
    labelSelector: string;
  }): Promise<{ success: boolean; message: string }> {
    if (!this.config.features?.incidentResponse || !this.config.features?.dangerousOps) {
      return {
        success: false,
        message: 'Delete operations require both incident response and dangerous ops to be enabled',
      };
    }

    const command = `kubectl delete pods -n ${args.namespace} -l ${args.labelSelector}`;

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    return {
      success: result.success,
      message: result.success
        ? `Deleted pods with label ${args.labelSelector}`
        : result.error || 'Failed to delete pods',
    };
  }

  /**
   * Create PagerDuty incident
   */
  async createPagerDutyIncident(args: {
    title: string;
    description: string;
    severity: 'critical' | 'error' | 'warning' | 'info';
    serviceId: string;
  }): Promise<IncidentInfo> {
    if (!this.config.pagerduty?.apiKey) {
      throw new Error('PagerDuty API key not configured');
    }

    try {
      const response = await axios.post(
        'https://api.pagerduty.com/incidents',
        {
          incident: {
            type: 'incident',
            title: args.title,
            service: {
              id: args.serviceId,
              type: 'service_reference',
            },
            urgency: args.severity === 'critical' ? 'high' : 'low',
            body: {
              type: 'incident_body',
              details: args.description,
            },
          },
        },
        {
          headers: {
            'Authorization': `Token token=${this.config.pagerduty.apiKey}`,
            'Content-Type': 'application/json',
            'Accept': 'application/vnd.pagerduty+json;version=2',
          },
        }
      );

      const incident = response.data.incident;

      return {
        id: incident.id,
        title: incident.title,
        severity: args.severity,
        status: incident.status,
        createdAt: incident.created_at,
        description: args.description,
      };
    } catch (error: any) {
      throw new Error(`Failed to create PagerDuty incident: ${formatError(error)}`);
    }
  }

  /**
   * Create Opsgenie alert
   */
  async createOpsgenieAlert(args: {
    message: string;
    description: string;
    priority: 'P1' | 'P2' | 'P3' | 'P4' | 'P5';
    tags?: string[];
  }): Promise<{ success: boolean; alertId: string }> {
    if (!this.config.opsgenie?.apiKey) {
      throw new Error('Opsgenie API key not configured');
    }

    try {
      const response = await axios.post(
        'https://api.opsgenie.com/v2/alerts',
        {
          message: args.message,
          description: args.description,
          priority: args.priority,
          tags: args.tags || [],
        },
        {
          headers: {
            'Authorization': `GenieKey ${this.config.opsgenie.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return {
        success: true,
        alertId: response.data.requestId,
      };
    } catch (error: any) {
      throw new Error(`Failed to create Opsgenie alert: ${formatError(error)}`);
    }
  }

  /**
   * Execute automated remediation based on incident type
   */
  async autoRemediate(args: {
    incidentType: 'high_cpu' | 'high_memory' | 'pod_crash_loop' | 'disk_full';
    namespace: string;
    deployment: string;
  }): Promise<{ success: boolean; actions: string[] }> {
    if (!this.config.features?.incidentResponse) {
      return {
        success: false,
        actions: ['Incident response features are disabled'],
      };
    }

    const actions: string[] = [];

    try {
      switch (args.incidentType) {
        case 'high_cpu':
        case 'high_memory':
          // Scale up the deployment
          const scaleResult = await this.scaleDeployment({
            deployment: args.deployment,
            namespace: args.namespace,
            replicas: 3, // Scale to 3 replicas
          });
          actions.push(
            scaleResult.success
              ? `Scaled ${args.deployment} to 3 replicas`
              : `Failed to scale: ${scaleResult.message}`
          );
          break;

        case 'pod_crash_loop':
          // Restart the deployment
          const restartResult = await this.restartDeployment({
            deployment: args.deployment,
            namespace: args.namespace,
          });
          actions.push(
            restartResult.success
              ? `Restarted ${args.deployment}`
              : `Failed to restart: ${restartResult.message}`
          );
          break;

        case 'disk_full':
          actions.push('Disk full remediation requires manual intervention');
          // Could trigger cleanup jobs here
          break;

        default:
          actions.push(`No automated remediation for incident type: ${args.incidentType}`);
      }

      return {
        success: true,
        actions,
      };
    } catch (error: any) {
      return {
        success: false,
        actions: [`Remediation failed: ${formatError(error)}`],
      };
    }
  }

  /**
   * Get incident response playbook recommendation
   */
  getPlaybookRecommendation(args: {
    alertName: string;
    severity: string;
    service: string;
  }): {
    steps: string[];
    escalation: boolean;
  } {
    const playbooks: Record<string, { steps: string[]; escalation: boolean }> = {
      'HighErrorRate': {
        steps: [
          '1. Check recent deployments and consider rollback',
          '2. Review application logs for errors',
          '3. Check database and external service connectivity',
          '4. Scale up pods if needed',
          '5. Create incident if issue persists',
        ],
        escalation: true,
      },
      'HighLatency': {
        steps: [
          '1. Check current pod count and scale if needed',
          '2. Review slow query logs',
          '3. Check external dependencies',
          '4. Analyze request patterns',
          '5. Consider caching improvements',
        ],
        escalation: false,
      },
      'PodCrashLoop': {
        steps: [
          '1. Get pod logs: kubectl logs <pod>',
          '2. Check recent configuration changes',
          '3. Verify resource limits',
          '4. Check for dependency issues',
          '5. Restart deployment if configuration issue',
        ],
        escalation: true,
      },
      'HighCPU': {
        steps: [
          '1. Identify CPU-intensive processes',
          '2. Scale up pods horizontally',
          '3. Review recent code changes',
          '4. Check for infinite loops or resource leaks',
          '5. Consider vertical scaling if needed',
        ],
        escalation: false,
      },
      'HighMemory': {
        steps: [
          '1. Check for memory leaks in application',
          '2. Review memory limits and requests',
          '3. Analyze heap dumps if available',
          '4. Scale up pods or increase memory limits',
          '5. Restart pods if memory leak suspected',
        ],
        escalation: false,
      },
    };

    const playbook = playbooks[args.alertName] || {
      steps: [
        '1. Review alert details and metrics',
        '2. Check recent changes (deployments, config)',
        '3. Review service logs',
        '4. Consult runbook for specific service',
        '5. Escalate if unable to resolve',
      ],
      escalation: args.severity === 'critical',
    };

    return playbook;
  }
}
