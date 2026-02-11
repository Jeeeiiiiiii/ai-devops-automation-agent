/**
 * Elasticsearch log query tools for root cause correlation
 *
 * Read-only: log search, error pattern detection
 * Tailored for: ECK stack with Filebeat collecting container logs
 */

import axios from 'axios';
import { Config } from '../types.js';
import { formatError } from '../utils.js';

export class LogQueryTools {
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
              { query_string: { query: args.query } },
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
        total: response.data.hits.total?.value || response.data.hits.total,
        logs: response.data.hits.hits.map((hit: any) => ({
          timestamp: hit._source['@timestamp'],
          message: hit._source.message,
          level: hit._source.level || hit._source.log?.level,
          pod: hit._source.kubernetes?.pod?.name,
          namespace: hit._source.kubernetes?.namespace,
          container: hit._source.kubernetes?.container?.name,
        })),
      };
    } catch (error: any) {
      throw new Error(`Elasticsearch query failed: ${formatError(error)}`);
    }
  }

  /**
   * Search for error patterns in logs for a specific namespace
   * Useful for: "find all OOM errors in CLTL namespace"
   */
  async searchErrors(args: {
    namespace: string;
    errorPattern?: string;
    since?: string; // ISO timestamp or relative like 'now-2h'
    limit?: number;
  }): Promise<any> {
    const pattern = args.errorPattern || 'ERROR OR Exception OR OutOfMemory OR OOM';
    const query = `kubernetes.namespace:"${args.namespace}" AND (${pattern})`;

    return this.queryElasticsearch({
      index: 'filebeat-*',
      query,
      limit: args.limit || 50,
      startTime: args.since,
    });
  }

  /**
   * Compare error rates across multiple namespaces
   * Answers: "Is CLTL the only one with errors or are EBL, ELEC also affected?"
   */
  async compareErrorsAcrossNamespaces(args: {
    namespaces: string[];
    since?: string;
  }): Promise<any> {
    const results: any[] = [];

    for (const ns of args.namespaces) {
      try {
        const errors = await this.queryElasticsearch({
          index: 'filebeat-*',
          query: `kubernetes.namespace:"${ns}" AND (level:ERROR OR level:error)`,
          limit: 1,
          startTime: args.since || 'now-1h',
        });

        results.push({
          namespace: ns,
          errorCount: errors.total,
          latestError: errors.logs[0]?.message || null,
          latestTimestamp: errors.logs[0]?.timestamp || null,
        });
      } catch {
        results.push({
          namespace: ns,
          errorCount: -1,
          error: 'Could not query',
        });
      }
    }

    return results;
  }
}
