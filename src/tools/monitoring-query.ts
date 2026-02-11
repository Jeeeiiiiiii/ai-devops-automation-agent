/**
 * Prometheus query tools for root cause correlation
 *
 * Read-only: metrics queries, alert status
 * Focused on: resource usage trends, service health metrics
 */

import axios from 'axios';
import { Config, MetricQuery } from '../types.js';
import { formatError } from '../utils.js';

export class MonitoringQueryTools {
  constructor(private config: Config) {}

  /**
   * Query Prometheus metrics (instant or range)
   */
  async queryPrometheus(args: MetricQuery): Promise<any> {
    if (!this.config.prometheus?.url) {
      throw new Error('Prometheus URL not configured');
    }

    try {
      const params: any = { query: args.query };

      if (args.start && args.end) {
        params.start = args.start;
        params.end = args.end;
        params.step = args.step || '60s';

        const response = await axios.get(
          `${this.config.prometheus.url}/api/v1/query_range`,
          { params }
        );
        return response.data;
      } else {
        const response = await axios.get(
          `${this.config.prometheus.url}/api/v1/query`,
          { params }
        );
        return response.data;
      }
    } catch (error: any) {
      throw new Error(`Prometheus query failed: ${formatError(error)}`);
    }
  }

  /**
   * Get firing alerts from Prometheus
   */
  async getAlerts(): Promise<any> {
    if (!this.config.prometheus?.url) {
      throw new Error('Prometheus URL not configured');
    }

    try {
      const response = await axios.get(
        `${this.config.prometheus.url}/api/v1/alerts`
      );

      const firing = (response.data.data?.alerts || []).filter(
        (a: any) => a.state === 'firing'
      );

      return firing.map((alert: any) => ({
        name: alert.labels?.alertname || 'Unknown',
        severity: alert.labels?.severity || 'warning',
        namespace: alert.labels?.namespace,
        pod: alert.labels?.pod,
        description: alert.annotations?.description || alert.annotations?.summary || '',
        activeAt: alert.activeAt,
      }));
    } catch (error: any) {
      throw new Error(`Failed to get alerts: ${formatError(error)}`);
    }
  }

  /**
   * Get resource usage trend for a namespace (memory, CPU over time)
   * Useful for root cause: "when did memory start increasing?"
   */
  async getResourceTrend(args: {
    namespace: string;
    resource: 'memory' | 'cpu';
    duration?: string; // e.g., '2h', '24h'
  }): Promise<any> {
    const duration = args.duration || '2h';
    const step = duration.includes('h') ? '5m' : '1m';

    let query: string;
    if (args.resource === 'memory') {
      query = `sum(container_memory_working_set_bytes{namespace="${args.namespace}",container!=""}) by (pod)`;
    } else {
      query = `sum(rate(container_cpu_usage_seconds_total{namespace="${args.namespace}",container!=""}[5m])) by (pod)`;
    }

    const end = Math.floor(Date.now() / 1000);
    const start = end - parseDuration(duration);

    return this.queryPrometheus({
      query,
      start: start.toString(),
      end: end.toString(),
      step,
    });
  }
}

/**
 * Parse duration string like '2h', '30m', '1d' into seconds
 */
function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) return 7200; // default 2 hours

  const value = parseInt(match[1]);
  switch (match[2]) {
    case 's': return value;
    case 'm': return value * 60;
    case 'h': return value * 3600;
    case 'd': return value * 86400;
    default: return 7200;
  }
}
