# Time Study: Root Cause Correlation MCP Server

## What This Solves

When something breaks in our CoreMedia CMS environment on Azure AKS, identifying **WHY** it broke requires checking multiple tools: Lens, Jenkins, Grafana, Kibana, and Git configs. No single tool connects the data across all systems. This MCP server automates that cross-tool correlation.

> **Note:** This does NOT replace Lens, Kibana, Jenkins, or Grafana. Those already work well for their individual purposes. This only targets the correlation work that requires jumping between all of them.

---

## Scenarios & Time Comparison

| Scenario | Manual | With AI | Saved |
|----------|--------|---------|-------|
| **Post-deployment crash** — Pod OOM-kills after deploy. Need to check deploy timing, memory trend, and compare versions. | 30–60 min | 10–15 min | ~65% |
| **Infrastructure change impact** — App is slow but no deploy was done. Need to check if monitoring/infra was updated, node resource pressure, timeline of changes. | 30–50 min | 10–15 min | ~70% |

---

## Monthly Estimate

| Category | Incidents/Month | Manual | With AI | Hours Saved |
|----------|:-:|:-:|:-:|:-:|
| Post-deployment issues | 6–8 | 4.5 hrs | 1.5 hrs | 3 hrs |
| Infrastructure impact | 2–3 | 1.5 hrs | 0.5 hrs | 1 hr |
| **Total** | **8–11** | **~6 hrs** | **~2 hrs** | **~4 hrs** |

---

## Annual Summary

| Metric | Value |
|--------|-------|
| Monthly hours saved | ~4 hrs |
| Annual hours saved | ~48 hrs |
| Time reduction (root cause work) | ~70% |
| Avg time to find root cause | From ~45 min to ~13 min |

---

## How It Works

One command — `correlate_incident` — gathers data from all 4 systems in a single call:

| Source | What It Checks |
|--------|---------------|
| kubectl | Pod status, events, deployments, node resources |
| Jenkins API | Recent deploys, build results, timestamps |
| Prometheus API | Memory/CPU trends over time |
| Elasticsearch API | Application error logs and patterns |

The AI then reads all the combined data and identifies the root cause by correlating across the sources — something that manually requires switching between 4–5 different tools.
