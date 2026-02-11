/**
 * Jenkins query tools for root cause correlation
 *
 * Read-only: build history, deploy timestamps, job status
 * No triggering of jobs — only querying for correlation
 */

import axios from 'axios';
import { Config } from '../types.js';
import { formatError } from '../utils.js';

export class JenkinsQueryTools {
  constructor(private config: Config) {}

  private get auth() {
    if (!this.config.jenkins?.user || !this.config.jenkins?.token) {
      throw new Error('Jenkins credentials not configured');
    }
    return {
      username: this.config.jenkins.user,
      password: this.config.jenkins.token,
    };
  }

  private get baseUrl(): string {
    if (!this.config.jenkins?.url) {
      throw new Error('Jenkins URL not configured');
    }
    return this.config.jenkins.url;
  }

  /**
   * Get last N builds for a job (for correlating deploy timing with incidents)
   */
  async getRecentBuilds(args: {
    jobPath: string;
    limit?: number;
  }): Promise<any> {
    try {
      const encodedPath = args.jobPath.split('/').map(encodeURIComponent).join('/job/');
      const response = await axios.get(
        `${this.baseUrl}/job/${encodedPath}/api/json`,
        {
          auth: this.auth,
          params: {
            tree: `builds[number,result,timestamp,duration,displayName,description]{0,${args.limit || 5}}`,
          },
        }
      );

      return (response.data.builds || []).map((build: any) => ({
        number: build.number,
        result: build.result,
        timestamp: new Date(build.timestamp).toISOString(),
        duration: build.duration,
        displayName: build.displayName,
        description: build.description,
      }));
    } catch (error: any) {
      throw new Error(`Failed to get Jenkins builds for ${args.jobPath}: ${formatError(error)}`);
    }
  }

  /**
   * Get build details including parameters (to know what version was deployed)
   */
  async getBuildDetails(args: {
    jobPath: string;
    buildNumber: number;
  }): Promise<any> {
    try {
      const encodedPath = args.jobPath.split('/').map(encodeURIComponent).join('/job/');
      const response = await axios.get(
        `${this.baseUrl}/job/${encodedPath}/${args.buildNumber}/api/json`,
        { auth: this.auth }
      );

      const data = response.data;
      const params = data.actions
        ?.find((a: any) => a._class?.includes('ParametersAction'))
        ?.parameters?.map((p: any) => ({
          name: p.name,
          value: p.value,
        })) || [];

      return {
        number: data.number,
        result: data.result,
        building: data.building,
        timestamp: new Date(data.timestamp).toISOString(),
        duration: data.duration,
        displayName: data.displayName,
        description: data.description,
        url: data.url,
        parameters: params,
      };
    } catch (error: any) {
      throw new Error(`Failed to get build details: ${formatError(error)}`);
    }
  }

  /**
   * Get build console output (for diagnosing failed deploys)
   */
  async getBuildConsoleOutput(args: {
    jobPath: string;
    buildNumber: number;
    tailLines?: number;
  }): Promise<string> {
    try {
      const encodedPath = args.jobPath.split('/').map(encodeURIComponent).join('/job/');
      const response = await axios.get(
        `${this.baseUrl}/job/${encodedPath}/${args.buildNumber}/consoleText`,
        {
          auth: this.auth,
          responseType: 'text',
        }
      );

      const lines = response.data.split('\n');
      if (args.tailLines && lines.length > args.tailLines) {
        return lines.slice(-args.tailLines).join('\n');
      }
      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get build console: ${formatError(error)}`);
    }
  }

  /**
   * Get last successful build for a job (to know current deployed version)
   */
  async getLastSuccessfulBuild(args: {
    jobPath: string;
  }): Promise<any> {
    try {
      const encodedPath = args.jobPath.split('/').map(encodeURIComponent).join('/job/');
      const response = await axios.get(
        `${this.baseUrl}/job/${encodedPath}/lastSuccessfulBuild/api/json`,
        { auth: this.auth }
      );

      const data = response.data;
      return {
        number: data.number,
        result: data.result,
        timestamp: new Date(data.timestamp).toISOString(),
        displayName: data.displayName,
      };
    } catch (error: any) {
      if (error.response?.status === 404) {
        return { error: 'No successful build found' };
      }
      throw new Error(`Failed to get last successful build: ${formatError(error)}`);
    }
  }

  /**
   * Get deploy history across multiple clients for a specific environment
   * This is the key cross-client correlation tool
   */
  async getDeployHistoryAcrossClients(args: {
    environment: string;
    clients: string[];
    jenkinsPathPattern: string;
    limit?: number;
  }): Promise<any> {
    const results: any[] = [];

    for (const client of args.clients) {
      const jobPath = args.jenkinsPathPattern
        .replace('{client}', client)
        .replace('{env}', args.environment);

      try {
        const builds = await this.getRecentBuilds({
          jobPath,
          limit: args.limit || 3,
        });

        results.push({
          client,
          environment: args.environment,
          jobPath,
          builds,
        });
      } catch {
        results.push({
          client,
          environment: args.environment,
          jobPath,
          builds: [],
          error: `Could not query job ${jobPath}`,
        });
      }
    }

    return results;
  }
}
