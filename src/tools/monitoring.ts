/**
 * Monitoring and alerting tools
 */

import axios from 'axios';
import { Config, MetricQuery } from '../types.js';
import { formatError } from '../utils.js';

export class MonitoringTools {
  constructor(private config: Config) {}

  /**
   * Query Prometheus metrics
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
        params.step = args.step || '15s';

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
   * Get current alerts from Prometheus
   */
  async getPrometheusAlerts(): Promise<any> {
    if (!this.config.prometheus?.url) {
      throw new Error('Prometheus URL not configured');
    }

    try {
      const response = await axios.get(
        `${this.config.prometheus.url}/api/v1/alerts`
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get Prometheus alerts: ${formatError(error)}`);
    }
  }

  /**
   * Query Datadog metrics
   */
  async queryDatadog(args: {
    query: string;
    from: number;
    to: number;
  }): Promise<any> {
    if (!this.config.datadog?.apiKey || !this.config.datadog?.appKey) {
      throw new Error('Datadog credentials not configured');
    }

    try {
      const response = await axios.get(
        `https://api.${this.config.datadog.site}/api/v1/query`,
        {
          params: {
            query: args.query,
            from: args.from,
            to: args.to,
          },
          headers: {
            'DD-API-KEY': this.config.datadog.apiKey,
            'DD-APPLICATION-KEY': this.config.datadog.appKey,
          },
        }
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Datadog query failed: ${formatError(error)}`);
    }
  }

  /**
   * Get Datadog monitors (alerts)
   */
  async getDatadogMonitors(args?: {
    state?: 'alert' | 'warn' | 'no data' | 'ok';
  }): Promise<any> {
    if (!this.config.datadog?.apiKey || !this.config.datadog?.appKey) {
      throw new Error('Datadog credentials not configured');
    }

    try {
      const params: any = {};
      if (args?.state) {
        params.monitor_tags = `state:${args.state}`;
      }

      const response = await axios.get(
        `https://api.${this.config.datadog.site}/api/v1/monitor`,
        {
          params,
          headers: {
            'DD-API-KEY': this.config.datadog.apiKey,
            'DD-APPLICATION-KEY': this.config.datadog.appKey,
          },
        }
      );

      return response.data;
    } catch (error: any) {
      throw new Error(`Failed to get Datadog monitors: ${formatError(error)}`);
    }
  }

  /**
   * Get service health metrics
   */
  async getServiceHealth(args: {
    serviceName: string;
    lookbackMinutes?: number;
  }): Promise<{
    uptime: number;
    errorRate: number;
    latencyP95: number;
    requestCount: number;
  }> {
    const lookback = args.lookbackMinutes || 15;
    const now = Math.floor(Date.now() / 1000);
    const start = now - lookback * 60;

    try {
      // Try Prometheus first
      if (this.config.prometheus?.url) {
        const uptimeQuery = `up{job="${args.serviceName}"}`;
        const errorRateQuery = `rate(http_requests_total{job="${args.serviceName}",status=~"5.."}[5m])`;
        const latencyQuery = `histogram_quantile(0.95, rate(http_request_duration_seconds_bucket{job="${args.serviceName}"}[5m]))`;
        const requestCountQuery = `sum(rate(http_requests_total{job="${args.serviceName}"}[5m]))`;

        const [uptime, errorRate, latency, requestCount] = await Promise.all([
          this.queryPrometheus({ query: uptimeQuery }),
          this.queryPrometheus({ query: errorRateQuery }),
          this.queryPrometheus({ query: latencyQuery }),
          this.queryPrometheus({ query: requestCountQuery }),
        ]);

        return {
          uptime: uptime.data?.result?.[0]?.value?.[1] || 0,
          errorRate: parseFloat(errorRate.data?.result?.[0]?.value?.[1] || '0'),
          latencyP95: parseFloat(latency.data?.result?.[0]?.value?.[1] || '0'),
          requestCount: parseFloat(requestCount.data?.result?.[0]?.value?.[1] || '0'),
        };
      }

      // Fallback to Datadog
      if (this.config.datadog?.apiKey) {
        const [uptime, errorRate, latency, requestCount] = await Promise.all([
          this.queryDatadog({
            query: `avg:system.uptime{service:${args.serviceName}}`,
            from: start,
            to: now,
          }),
          this.queryDatadog({
            query: `sum:trace.web.request.errors{service:${args.serviceName}}.as_rate()`,
            from: start,
            to: now,
          }),
          this.queryDatadog({
            query: `avg:trace.web.request.duration.by.service.95p{service:${args.serviceName}}`,
            from: start,
            to: now,
          }),
          this.queryDatadog({
            query: `sum:trace.web.request.hits{service:${args.serviceName}}.as_rate()`,
            from: start,
            to: now,
          }),
        ]);

        return {
          uptime: uptime.series?.[0]?.pointlist?.[0]?.[1] || 0,
          errorRate: errorRate.series?.[0]?.pointlist?.[0]?.[1] || 0,
          latencyP95: latency.series?.[0]?.pointlist?.[0]?.[1] || 0,
          requestCount: requestCount.series?.[0]?.pointlist?.[0]?.[1] || 0,
        };
      }

      throw new Error('No monitoring service configured');
    } catch (error: any) {
      throw new Error(`Failed to get service health: ${formatError(error)}`);
    }
  }

  /**
   * Check if any critical alerts are firing
   */
  async checkCriticalAlerts(): Promise<{
    hasCriticalAlerts: boolean;
    alerts: Array<{ name: string; severity: string; description: string }>;
  }> {
    const alerts: Array<{ name: string; severity: string; description: string }> = [];

    try {
      // Check Prometheus alerts
      if (this.config.prometheus?.url) {
        const promAlerts = await this.getPrometheusAlerts();
        const firing = promAlerts.data?.alerts?.filter(
          (a: any) => a.state === 'firing'
        ) || [];

        firing.forEach((alert: any) => {
          alerts.push({
            name: alert.labels?.alertname || 'Unknown',
            severity: alert.labels?.severity || 'warning',
            description: alert.annotations?.description || alert.annotations?.summary || '',
          });
        });
      }

      // Check Datadog monitors
      if (this.config.datadog?.apiKey) {
        const ddMonitors = await this.getDatadogMonitors({ state: 'alert' });

        ddMonitors.forEach((monitor: any) => {
          alerts.push({
            name: monitor.name,
            severity: monitor.priority === 1 ? 'critical' : 'warning',
            description: monitor.message || '',
          });
        });
      }

      const hasCriticalAlerts = alerts.some((a) => a.severity === 'critical');

      return { hasCriticalAlerts, alerts };
    } catch (error: any) {
      throw new Error(`Failed to check alerts: ${formatError(error)}`);
    }
  }
}
