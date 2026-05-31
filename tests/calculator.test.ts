import { describe, it, expect } from 'vitest';
import {
  calculateUptimePercent,
  calculateAverageLatency,
  summarizeService,
  isUp,
} from '../src/status/calculator.js';
import type { CheckRecord, ServiceConfig, StatusState } from '../src/types.js';

const service: ServiceConfig = {
  id: 'svc',
  name: 'Service',
  url: 'https://example.com',
  timeoutMs: 5000,
  degradedThresholdMs: 1000,
};

let seq = 1;
function check(state: StatusState, latencyMs: number | null, checkedAt: string): CheckRecord {
  return {
    id: seq++,
    serviceId: 'svc',
    state: state as Exclude<StatusState, 'unknown'>,
    outcome: state === 'operational' ? 'success' : state === 'degraded' ? 'slow' : 'timeout',
    statusCode: latencyMs === null ? null : 200,
    latencyMs,
    checkedAt,
    error: null,
  };
}

describe('isUp', () => {
  it('counts operational and degraded as up; outage and unknown as down', () => {
    expect(isUp('operational')).toBe(true);
    expect(isUp('degraded')).toBe(true);
    expect(isUp('outage')).toBe(false);
    expect(isUp('unknown')).toBe(false);
  });
});

describe('calculateUptimePercent', () => {
  it('returns null with no checks (never fabricates uptime)', () => {
    expect(calculateUptimePercent([])).toBeNull();
  });

  it('computes 100% when all checks are up', () => {
    const checks = [
      check('operational', 100, '2026-05-31T12:00:00Z'),
      check('degraded', 1200, '2026-05-31T12:05:00Z'),
    ];
    expect(calculateUptimePercent(checks)).toBe(100);
  });

  it('computes a known fraction with mixed states', () => {
    // 3 up of 4 -> 75%
    const checks = [
      check('operational', 100, '2026-05-31T12:00:00Z'),
      check('outage', null, '2026-05-31T12:05:00Z'),
      check('operational', 110, '2026-05-31T12:10:00Z'),
      check('degraded', 1500, '2026-05-31T12:15:00Z'),
    ];
    expect(calculateUptimePercent(checks)).toBe(75);
  });

  it('rounds to two decimals', () => {
    // 2 up of 3 -> 66.666... -> 66.67
    const checks = [
      check('operational', 100, '2026-05-31T12:00:00Z'),
      check('operational', 100, '2026-05-31T12:05:00Z'),
      check('outage', null, '2026-05-31T12:10:00Z'),
    ];
    expect(calculateUptimePercent(checks)).toBe(66.67);
  });

  it('computes 0% when everything is down', () => {
    const checks = [
      check('outage', null, '2026-05-31T12:00:00Z'),
      check('outage', null, '2026-05-31T12:05:00Z'),
    ];
    expect(calculateUptimePercent(checks)).toBe(0);
  });
});

describe('calculateAverageLatency', () => {
  it('returns null when no checks have latency', () => {
    expect(calculateAverageLatency([])).toBeNull();
    expect(
      calculateAverageLatency([check('outage', null, '2026-05-31T12:00:00Z')]),
    ).toBeNull();
  });

  it('averages only checks that recorded latency', () => {
    const checks = [
      check('operational', 100, '2026-05-31T12:00:00Z'),
      check('outage', null, '2026-05-31T12:05:00Z'),
      check('operational', 300, '2026-05-31T12:10:00Z'),
    ];
    expect(calculateAverageLatency(checks)).toBe(200);
  });
});

describe('summarizeService', () => {
  it('reports unknown with null metrics when there is no history', () => {
    const summary = summarizeService(service, []);
    expect(summary.currentState).toBe('unknown');
    expect(summary.uptimePercent).toBeNull();
    expect(summary.averageLatencyMs).toBeNull();
    expect(summary.lastCheckedAt).toBeNull();
    expect(summary.totalChecks).toBe(0);
    expect(summary.outcome).toBeNull();
  });

  it('uses the newest check (history is newest-first) for current state', () => {
    const checks = [
      check('degraded', 1500, '2026-05-31T12:15:00Z'),
      check('operational', 100, '2026-05-31T12:10:00Z'),
    ];
    const summary = summarizeService(service, checks);
    expect(summary.currentState).toBe('degraded');
    expect(summary.lastCheckedAt).toBe('2026-05-31T12:15:00Z');
    expect(summary.lastLatencyMs).toBe(1500);
    expect(summary.totalChecks).toBe(2);
    expect(summary.uptimePercent).toBe(100);
  });
});
