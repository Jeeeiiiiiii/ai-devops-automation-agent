/**
 * CI/CD pipeline management tools
 */

import axios from 'axios';
import { Config } from '../types.js';
import { executeCommand, formatError } from '../utils.js';

export class CICDTools {
  constructor(private config: Config) {}

  /**
   * Trigger GitHub Actions workflow
   */
  async triggerGitHubWorkflow(args: {
    owner: string;
    repo: string;
    workflowId: string;
    ref?: string;
    inputs?: Record<string, any>;
  }): Promise<{ success: boolean; runId?: number }> {
    if (!this.config.github?.token) {
      throw new Error('GitHub token not configured');
    }

    try {
      const response = await axios.post(
        `https://api.github.com/repos/${args.owner}/${args.repo}/actions/workflows/${args.workflowId}/dispatches`,
        {
          ref: args.ref || 'main',
          inputs: args.inputs || {},
        },
        {
          headers: {
            'Authorization': `token ${this.config.github.token}`,
            'Accept': 'application/vnd.github.v3+json',
          },
        }
      );

      return {
        success: response.status === 204,
      };
    } catch (error: any) {
      throw new Error(`Failed to trigger GitHub workflow: ${formatError(error)}`);
    }
  }

  /**
   * Get GitHub Actions workflow run status
   */
  async getGitHubWorkflowStatus(args: {
    owner: string;
    repo: string;
    runId: number;
  }): Promise<{
    status: string;
    conclusion: string | null;
    htmlUrl: string;
  }> {
    if (!this.config.github?.token) {
      throw new Error('GitHub token not configured');
    }

    try {
      const response = await axios.get(
        `https://api.github.com/repos/${args.owner}/${args.repo}/actions/runs/${args.runId}`,
        {
          headers: {
            'Authorization': `token ${this.config.github.token}`,
            'Accept': 'application/vnd.github.v3+json',
          },
        }
      );

      return {
        status: response.data.status,
        conclusion: response.data.conclusion,
        htmlUrl: response.data.html_url,
      };
    } catch (error: any) {
      throw new Error(`Failed to get workflow status: ${formatError(error)}`);
    }
  }

  /**
   * List recent GitHub Actions runs
   */
  async listGitHubWorkflowRuns(args: {
    owner: string;
    repo: string;
    workflowId?: string;
    status?: 'queued' | 'in_progress' | 'completed';
    limit?: number;
  }): Promise<Array<{
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
    createdAt: string;
  }>> {
    if (!this.config.github?.token) {
      throw new Error('GitHub token not configured');
    }

    try {
      const url = args.workflowId
        ? `https://api.github.com/repos/${args.owner}/${args.repo}/actions/workflows/${args.workflowId}/runs`
        : `https://api.github.com/repos/${args.owner}/${args.repo}/actions/runs`;

      const response = await axios.get(url, {
        params: {
          per_page: args.limit || 10,
          status: args.status,
        },
        headers: {
          'Authorization': `token ${this.config.github.token}`,
          'Accept': 'application/vnd.github.v3+json',
        },
      });

      return response.data.workflow_runs.map((run: any) => ({
        id: run.id,
        name: run.name,
        status: run.status,
        conclusion: run.conclusion,
        createdAt: run.created_at,
      }));
    } catch (error: any) {
      throw new Error(`Failed to list workflow runs: ${formatError(error)}`);
    }
  }

  /**
   * Trigger GitLab pipeline
   */
  async triggerGitLabPipeline(args: {
    projectId: string;
    ref: string;
    variables?: Record<string, string>;
  }): Promise<{ success: boolean; pipelineId?: number }> {
    if (!this.config.gitlab?.token) {
      throw new Error('GitLab token not configured');
    }

    try {
      const response = await axios.post(
        `https://gitlab.com/api/v4/projects/${args.projectId}/pipeline`,
        {
          ref: args.ref,
          variables: args.variables
            ? Object.entries(args.variables).map(([key, value]) => ({
                key,
                value,
              }))
            : [],
        },
        {
          headers: {
            'PRIVATE-TOKEN': this.config.gitlab.token,
          },
        }
      );

      return {
        success: true,
        pipelineId: response.data.id,
      };
    } catch (error: any) {
      throw new Error(`Failed to trigger GitLab pipeline: ${formatError(error)}`);
    }
  }

  /**
   * Get GitLab pipeline status
   */
  async getGitLabPipelineStatus(args: {
    projectId: string;
    pipelineId: number;
  }): Promise<{
    status: string;
    ref: string;
    webUrl: string;
  }> {
    if (!this.config.gitlab?.token) {
      throw new Error('GitLab token not configured');
    }

    try {
      const response = await axios.get(
        `https://gitlab.com/api/v4/projects/${args.projectId}/pipelines/${args.pipelineId}`,
        {
          headers: {
            'PRIVATE-TOKEN': this.config.gitlab.token,
          },
        }
      );

      return {
        status: response.data.status,
        ref: response.data.ref,
        webUrl: response.data.web_url,
      };
    } catch (error: any) {
      throw new Error(`Failed to get pipeline status: ${formatError(error)}`);
    }
  }

  /**
   * Trigger Jenkins job
   */
  async triggerJenkinsJob(args: {
    jobName: string;
    parameters?: Record<string, string>;
  }): Promise<{ success: boolean; queueId?: number }> {
    if (!this.config.jenkins?.url || !this.config.jenkins?.user || !this.config.jenkins?.token) {
      throw new Error('Jenkins credentials not configured');
    }

    try {
      const url = args.parameters
        ? `${this.config.jenkins.url}/job/${args.jobName}/buildWithParameters`
        : `${this.config.jenkins.url}/job/${args.jobName}/build`;

      const response = await axios.post(url, null, {
        params: args.parameters,
        auth: {
          username: this.config.jenkins.user,
          password: this.config.jenkins.token,
        },
      });

      const queueLocation = response.headers['location'];
      const queueId = queueLocation ? parseInt(queueLocation.split('/').slice(-2, -1)[0]) : undefined;

      return {
        success: response.status === 201,
        queueId,
      };
    } catch (error: any) {
      throw new Error(`Failed to trigger Jenkins job: ${formatError(error)}`);
    }
  }

  /**
   * Get Jenkins build status
   */
  async getJenkinsBuildStatus(args: {
    jobName: string;
    buildNumber: number;
  }): Promise<{
    building: boolean;
    result: string | null;
    duration: number;
    url: string;
  }> {
    if (!this.config.jenkins?.url || !this.config.jenkins?.user || !this.config.jenkins?.token) {
      throw new Error('Jenkins credentials not configured');
    }

    try {
      const response = await axios.get(
        `${this.config.jenkins.url}/job/${args.jobName}/${args.buildNumber}/api/json`,
        {
          auth: {
            username: this.config.jenkins.user,
            password: this.config.jenkins.token,
          },
        }
      );

      return {
        building: response.data.building,
        result: response.data.result,
        duration: response.data.duration,
        url: response.data.url,
      };
    } catch (error: any) {
      throw new Error(`Failed to get build status: ${formatError(error)}`);
    }
  }

  /**
   * Deploy application using kubectl
   */
  async deployApplication(args: {
    manifest: string;
    namespace: string;
  }): Promise<{ success: boolean; message: string }> {
    const command = `kubectl apply -f ${args.manifest} -n ${args.namespace}`;

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    return {
      success: result.success,
      message: result.success
        ? 'Application deployed successfully'
        : result.error || 'Deployment failed',
    };
  }

  /**
   * Rollback deployment to previous version
   */
  async rollbackApplication(args: {
    deployment: string;
    namespace: string;
    revision?: number;
  }): Promise<{ success: boolean; message: string }> {
    if (!this.config.features?.dangerousOps) {
      return {
        success: false,
        message: 'Rollback requires dangerous operations to be enabled',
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
        ? `Rolled back ${args.deployment} successfully`
        : result.error || 'Rollback failed',
    };
  }

  /**
   * Check deployment rollout status
   */
  async checkRolloutStatus(args: {
    deployment: string;
    namespace: string;
  }): Promise<{
    ready: boolean;
    replicas: number;
    updatedReplicas: number;
    availableReplicas: number;
  }> {
    const command = `kubectl get deployment ${args.deployment} -n ${args.namespace} -o json`;

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    if (!result.success || !result.output) {
      throw new Error('Failed to get deployment status');
    }

    try {
      const deployment = JSON.parse(result.output);
      const status = deployment.status;

      return {
        ready: status.readyReplicas === status.replicas,
        replicas: status.replicas || 0,
        updatedReplicas: status.updatedReplicas || 0,
        availableReplicas: status.availableReplicas || 0,
      };
    } catch (error: any) {
      throw new Error(`Failed to parse deployment status: ${formatError(error)}`);
    }
  }
}
