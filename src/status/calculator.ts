import type {
  CheckRecord,
  ServiceConfig,
  ServiceStatusSummary,
  StatusState,
} from '../types.js';

/**
 * States that count as "service was reachable" for uptime purposes.
 * Degraded still means the service answered, so it counts as up.
 */
const UP_STATES: ReadonlySet<StatusState> = new Set<StatusState>(['operational', 'degraded']);

/**
 * Determine whether a given check counts as "up".
 */
export function isUp(state: StatusState): boolean {
  return UP_STATES.has(state);
}

/**
 * Compute uptime percentage over a set of checks.
 *
 * Returns null when there are no checks (never fabricates uptime). Otherwise a
 * number in [0, 100] rounded to two decimals.
 */
export function calculateUptimePercent(checks: readonly CheckRecord[]): number | null {
  if (checks.length === 0) return null;
  const upCount = checks.reduce((acc, c) => acc + (isUp(c.state) ? 1 : 0), 0);
  return round2((upCount / checks.length) * 100);
}

/**
 * Average latency across checks that recorded a latency value. Checks without
 * latency (timeouts, network errors) are excluded. Returns null when no check
 * has a latency value.
 */
export function calculateAverageLatency(checks: readonly CheckRecord[]): number | null {
  const withLatency = checks.filter(
    (c): c is CheckRecord & { latencyMs: number } => typeof c.latencyMs === 'number',
  );
  if (withLatency.length === 0) return null;
  const total = withLatency.reduce((acc, c) => acc + c.latencyMs, 0);
  return Math.round(total / withLatency.length);
}

/**
 * Build a full status summary for one service from its recent checks.
 *
 * `checks` must be ordered newest-first (as returned by the repository). When
 * empty, the summary reports `unknown` with null metrics.
 */
export function summarizeService(
  service: ServiceConfig,
  checks: readonly CheckRecord[],
): ServiceStatusSummary {
  const history = [...checks];
  const latest = history[0] ?? null;

  return {
    service,
    currentState: latest ? latest.state : 'unknown',
    outcome: latest ? latest.outcome : null,
    lastCheckedAt: latest ? latest.checkedAt : null,
    lastLatencyMs: latest ? latest.latencyMs : null,
    averageLatencyMs: calculateAverageLatency(history),
    uptimePercent: calculateUptimePercent(history),
    totalChecks: history.length,
    history,
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
