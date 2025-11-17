/**
 * Log analysis and debugging tools
 */

import axios from 'axios';
import { Config, LogQuery } from '../types.js';
import { executeCommand, formatError } from '../utils.js';

export class LogAnalysisTools {
  constructor(private config: Config) {}

  /**
   * Query Elasticsearch logs
   */
  async queryElasticsearch(args: {
    index: string;
    query: string;
    limit?: number;
    startTime?: string;
    endTime?: string;
  }): Promise<any> {
    if (!this.config.elasticsearch?.url) {
      throw new Error('Elasticsearch URL not configured');
    }

    try {
      const body: any = {
        query: {
          bool: {
            must: [
              {
                query_string: {
                  query: args.query,
                },
              },
            ],
          },
        },
        size: args.limit || 100,
        sort: [{ '@timestamp': 'desc' }],
      };

      if (args.startTime || args.endTime) {
        body.query.bool.must.push({
          range: {
            '@timestamp': {
              ...(args.startTime && { gte: args.startTime }),
              ...(args.endTime && { lte: args.endTime }),
            },
          },
        });
      }

      const auth =
        this.config.elasticsearch.username && this.config.elasticsearch.password
          ? {
              username: this.config.elasticsearch.username,
              password: this.config.elasticsearch.password,
            }
          : undefined;

      const response = await axios.post(
        `${this.config.elasticsearch.url}/${args.index}/_search`,
        body,
        { auth }
      );

      return {
        total: response.data.hits.total.value,
        logs: response.data.hits.hits.map((hit: any) => ({
          timestamp: hit._source['@timestamp'] || hit._source.timestamp,
          message: hit._source.message,
          level: hit._source.level || hit._source.severity,
          service: hit._source.service || hit._source.app,
          ...hit._source,
        })),
      };
    } catch (error: any) {
      throw new Error(`Elasticsearch query failed: ${formatError(error)}`);
    }
  }

  /**
   * Query Loki logs
   */
  async queryLoki(args: LogQuery): Promise<any> {
    if (!this.config.loki?.url) {
      throw new Error('Loki URL not configured');
    }

    try {
      const params: any = {
        query: args.query,
        limit: args.limit || 100,
      };

      if (args.start) params.start = args.start;
      if (args.end) params.end = args.end;

      const response = await axios.get(`${this.config.loki.url}/loki/api/v1/query_range`, {
        params,
      });

      const streams = response.data.data?.result || [];
      const logs: any[] = [];

      streams.forEach((stream: any) => {
        stream.values.forEach((value: any) => {
          logs.push({
            timestamp: value[0],
            message: value[1],
            labels: stream.stream,
          });
        });
      });

      return {
        total: logs.length,
        logs: logs.sort((a, b) => b.timestamp - a.timestamp),
      };
    } catch (error: any) {
      throw new Error(`Loki query failed: ${formatError(error)}`);
    }
  }

  /**
   * Get Kubernetes pod logs
   */
  async getK8sPodLogs(args: {
    pod: string;
    namespace: string;
    container?: string;
    lines?: number;
    since?: string;
  }): Promise<string> {
    let command = `kubectl logs ${args.pod} -n ${args.namespace}`;

    if (args.container) {
      command += ` -c ${args.container}`;
    }

    if (args.lines) {
      command += ` --tail=${args.lines}`;
    }

    if (args.since) {
      command += ` --since=${args.since}`;
    }

    const env = this.config.kubeconfig
      ? { KUBECONFIG: this.config.kubeconfig }
      : undefined;

    const result = await executeCommand(command, { env });

    if (!result.success) {
      throw new Error(`Failed to get pod logs: ${result.error}`);
    }

    return result.output || '';
  }

  /**
   * Analyze logs for errors and patterns
   */
  async analyzeLogs(args: {
    source: 'elasticsearch' | 'loki' | 'kubernetes';
    query: string;
    timeRange?: { start: string; end: string };
  }): Promise<{
    errorCount: number;
    warningCount: number;
    commonErrors: Array<{ message: string; count: number }>;
    patterns: Array<{ pattern: string; occurrences: number }>;
  }> {
    let logs: any[] = [];

    try {
      // Fetch logs based on source
      if (args.source === 'elasticsearch') {
        const result = await this.queryElasticsearch({
          index: 'logs-*',
          query: args.query,
          limit: 1000,
          startTime: args.timeRange?.start,
          endTime: args.timeRange?.end,
        });
        logs = result.logs;
      } else if (args.source === 'loki') {
        const result = await this.queryLoki({
          query: args.query,
          limit: 1000,
          start: args.timeRange?.start,
          end: args.timeRange?.end,
        });
        logs = result.logs;
      }

      // Analyze logs
      let errorCount = 0;
      let warningCount = 0;
      const errorMessages: Record<string, number> = {};
      const patterns: Record<string, number> = {};

      logs.forEach((log) => {
        const level = (log.level || '').toLowerCase();
        const message = log.message || '';

        if (level === 'error' || message.toLowerCase().includes('error')) {
          errorCount++;
          // Extract error message (simplified)
          const errorMsg = message.substring(0, 100);
          errorMessages[errorMsg] = (errorMessages[errorMsg] || 0) + 1;
        }

        if (level === 'warning' || level === 'warn') {
          warningCount++;
        }

        // Detect common patterns (simplified)
        if (message.includes('timeout')) {
          patterns['timeout'] = (patterns['timeout'] || 0) + 1;
        }
        if (message.includes('connection')) {
          patterns['connection_issue'] = (patterns['connection_issue'] || 0) + 1;
        }
        if (message.includes('out of memory') || message.includes('OOM')) {
          patterns['memory_issue'] = (patterns['memory_issue'] || 0) + 1;
        }
        if (message.includes('disk') || message.includes('storage')) {
          patterns['disk_issue'] = (patterns['disk_issue'] || 0) + 1;
        }
      });

      // Get top errors
      const commonErrors = Object.entries(errorMessages)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([message, count]) => ({ message, count }));

      const patternsList = Object.entries(patterns)
        .sort((a, b) => b[1] - a[1])
        .map(([pattern, occurrences]) => ({ pattern, occurrences }));

      return {
        errorCount,
        warningCount,
        commonErrors,
        patterns: patternsList,
      };
    } catch (error: any) {
      throw new Error(`Log analysis failed: ${formatError(error)}`);
    }
  }

  /**
   * Search for specific error patterns
   */
  async findErrorPattern(args: {
    pattern: string;
    service?: string;
    timeRange?: { start: string; end: string };
  }): Promise<{
    found: boolean;
    occurrences: number;
    examples: Array<{ timestamp: string; message: string }>;
  }> {
    try {
      let query = args.pattern;
      if (args.service) {
        query += ` AND service:${args.service}`;
      }

      // Try Elasticsearch first
      if (this.config.elasticsearch?.url) {
        const result = await this.queryElasticsearch({
          index: 'logs-*',
          query,
          limit: 100,
          startTime: args.timeRange?.start,
          endTime: args.timeRange?.end,
        });

        return {
          found: result.total > 0,
          occurrences: result.total,
          examples: result.logs.slice(0, 5).map((log: any) => ({
            timestamp: log.timestamp,
            message: log.message,
          })),
        };
      }

      // Fallback to Loki
      if (this.config.loki?.url) {
        const result = await this.queryLoki({
          query: `{service="${args.service || '*'}"} |= "${args.pattern}"`,
          limit: 100,
          start: args.timeRange?.start,
          end: args.timeRange?.end,
        });

        return {
          found: result.total > 0,
          occurrences: result.total,
          examples: result.logs.slice(0, 5).map((log: any) => ({
            timestamp: log.timestamp,
            message: log.message,
          })),
        };
      }

      throw new Error('No logging service configured');
    } catch (error: any) {
      throw new Error(`Error pattern search failed: ${formatError(error)}`);
    }
  }

  /**
   * Get log aggregation and statistics
   */
  async getLogStatistics(args: {
    service?: string;
    timeRange: { start: string; end: string };
  }): Promise<{
    totalLogs: number;
    errorRate: number;
    logsByLevel: Record<string, number>;
    topServices: Array<{ service: string; count: number }>;
  }> {
    try {
      const query = args.service ? `service:${args.service}` : '*';

      if (this.config.elasticsearch?.url) {
        const result = await this.queryElasticsearch({
          index: 'logs-*',
          query,
          limit: 10000,
          startTime: args.timeRange.start,
          endTime: args.timeRange.end,
        });

        const logsByLevel: Record<string, number> = {};
        const serviceCount: Record<string, number> = {};
        let errorCount = 0;

        result.logs.forEach((log: any) => {
          const level = log.level || 'unknown';
          logsByLevel[level] = (logsByLevel[level] || 0) + 1;

          if (level === 'error') errorCount++;

          const service = log.service || 'unknown';
          serviceCount[service] = (serviceCount[service] || 0) + 1;
        });

        const topServices = Object.entries(serviceCount)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([service, count]) => ({ service, count }));

        return {
          totalLogs: result.total,
          errorRate: result.total > 0 ? errorCount / result.total : 0,
          logsByLevel,
          topServices,
        };
      }

      throw new Error('No logging service configured for statistics');
    } catch (error: any) {
      throw new Error(`Failed to get log statistics: ${formatError(error)}`);
    }
  }
}
