/**
 * Infrastructure provisioning and management tools
 */

import { Config, ExecutionResult, ResourceInfo } from '../types.js';
import { executeCommand, isCommandAvailable, sanitizeArg } from '../utils.js';

export class InfrastructureTools {
  constructor(private config: Config) {}

  /**
   * Execute Terraform commands
   */
  async terraform(args: {
    action: 'init' | 'plan' | 'apply' | 'destroy' | 'output' | 'state';
    workDir?: string;
    autoApprove?: boolean;
    vars?: Record<string, string>;
  }): Promise<ExecutionResult> {
    const available = await isCommandAvailable('terraform');
    if (!available) {
      return {
        success: false,
        error: 'Terraform is not installed or not in PATH',
      };
    }

    const workDir = args.workDir || this.config.terraform?.workspaceDir || process.cwd();
    let command = `terraform ${args.action}`;

    if (args.action === 'apply' || args.action === 'destroy') {
      if (!this.config.features?.dangerousOps && !args.autoApprove) {
        return {
          success: false,
          error: 'Dangerous operations are disabled. Enable ENABLE_DANGEROUS_OPS=true to allow apply/destroy without approval',
        };
      }
      if (args.autoApprove) {
        command += ' -auto-approve';
      }
    }

    if (args.vars) {
      for (const [key, value] of Object.entries(args.vars)) {
        command += ` -var="${sanitizeArg(key)}=${sanitizeArg(value)}"`;
      }
    }

    return executeCommand(command, { cwd: workDir });
  }

  /**
   * Execute kubectl commands
   */
  async kubectl(args: {
    action: 'get' | 'apply' | 'delete' | 'describe' | 'logs' | 'exec' | 'scale';
    resource?: string;
    name?: string;
    namespace?: string;
    filename?: string;
    additionalArgs?: string[];
  }): Promise<ExecutionResult> {
    const available = await isCommandAvailable('kubectl');
    if (!available) {
      return {
        success: false,
        error: 'kubectl is not installed or not in PATH',
      };
    }

    let command = `kubectl ${args.action}`;

    if (args.resource) {
      command += ` ${sanitizeArg(args.resource)}`;
    }

    if (args.name) {
      command += ` ${sanitizeArg(args.name)}`;
    }

    if (args.namespace) {
      command += ` -n ${sanitizeArg(args.namespace)}`;
    }

    if (args.filename) {
      command += ` -f ${sanitizeArg(args.filename)}`;
    }

    if (args.additionalArgs) {
      command += ' ' + args.additionalArgs.map(sanitizeArg).join(' ');
    }

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    return executeCommand(command, { env });
  }

  /**
   * List Kubernetes resources
   */
  async listK8sResources(args: {
    resourceType: 'pods' | 'services' | 'deployments' | 'namespaces' | 'nodes';
    namespace?: string;
  }): Promise<ResourceInfo[]> {
    const result = await this.kubectl({
      action: 'get',
      resource: args.resourceType,
      namespace: args.namespace,
      additionalArgs: ['-o', 'json'],
    });

    if (!result.success || !result.output) {
      return [];
    }

    try {
      const data = JSON.parse(result.output);
      const items = data.items || [];

      return items.map((item: any) => ({
        id: item.metadata?.uid || '',
        name: item.metadata?.name || '',
        type: args.resourceType,
        status: item.status?.phase || item.status?.conditions?.[0]?.type || 'Unknown',
        metadata: {
          namespace: item.metadata?.namespace,
          createdAt: item.metadata?.creationTimestamp,
          labels: item.metadata?.labels,
        },
      }));
    } catch {
      return [];
    }
  }

  /**
   * Execute AWS CLI commands
   */
  async aws(args: {
    service: string;
    command: string;
    parameters?: Record<string, string>;
    region?: string;
  }): Promise<ExecutionResult> {
    const available = await isCommandAvailable('aws');
    if (!available) {
      return {
        success: false,
        error: 'AWS CLI is not installed or not in PATH',
      };
    }

    let command = `aws ${sanitizeArg(args.service)} ${sanitizeArg(args.command)}`;

    if (args.parameters) {
      for (const [key, value] of Object.entries(args.parameters)) {
        command += ` --${sanitizeArg(key)} ${sanitizeArg(value)}`;
      }
    }

    const region = args.region || this.config.aws?.region;
    if (region) {
      command += ` --region ${region}`;
    }

    command += ' --output json';

    const env = {
      AWS_ACCESS_KEY_ID: this.config.aws?.accessKeyId || '',
      AWS_SECRET_ACCESS_KEY: this.config.aws?.secretAccessKey || '',
    };

    return executeCommand(command, { env });
  }

  /**
   * Execute GCloud commands
   */
  async gcloud(args: {
    service: string;
    command: string;
    parameters?: Record<string, string>;
  }): Promise<ExecutionResult> {
    const available = await isCommandAvailable('gcloud');
    if (!available) {
      return {
        success: false,
        error: 'gcloud CLI is not installed or not in PATH',
      };
    }

    let command = `gcloud ${sanitizeArg(args.service)} ${sanitizeArg(args.command)}`;

    if (args.parameters) {
      for (const [key, value] of Object.entries(args.parameters)) {
        command += ` --${sanitizeArg(key)}=${sanitizeArg(value)}`;
      }
    }

    if (this.config.gcp?.projectId) {
      command += ` --project=${this.config.gcp.projectId}`;
    }

    command += ' --format=json';

    const env = this.config.gcp?.credentialsPath
      ? { GOOGLE_APPLICATION_CREDENTIALS: this.config.gcp.credentialsPath }
      : undefined;

    return executeCommand(command, { env });
  }

  /**
   * Execute Azure CLI commands
   */
  async azure(args: {
    service: string;
    command: string;
    parameters?: Record<string, string>;
  }): Promise<ExecutionResult> {
    const available = await isCommandAvailable('az');
    if (!available) {
      return {
        success: false,
        error: 'Azure CLI is not installed or not in PATH',
      };
    }

    let command = `az ${sanitizeArg(args.service)} ${sanitizeArg(args.command)}`;

    if (args.parameters) {
      for (const [key, value] of Object.entries(args.parameters)) {
        command += ` --${sanitizeArg(key)} ${sanitizeArg(value)}`;
      }
    }

    command += ' --output json';

    return executeCommand(command);
  }

  /**
   * Get infrastructure health status
   */
  async getInfrastructureHealth(): Promise<{
    kubernetes?: { healthy: boolean; nodeCount: number };
    terraform?: { initialized: boolean };
  }> {
    const health: any = {};

    // Check Kubernetes
    const k8sNodes = await this.listK8sResources({ resourceType: 'nodes' });
    if (k8sNodes.length > 0) {
      health.kubernetes = {
        healthy: k8sNodes.every((n) => n.status === 'Ready'),
        nodeCount: k8sNodes.length,
      };
    }

    // Check Terraform
    if (this.config.terraform?.workspaceDir) {
      const tfState = await executeCommand('terraform show', {
        cwd: this.config.terraform.workspaceDir,
      });
      health.terraform = {
        initialized: tfState.success,
      };
    }

    return health;
  }
}
