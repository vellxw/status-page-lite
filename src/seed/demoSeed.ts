import type { ProbeResult, ServiceConfig } from '../types.js';
import type { CheckRepository } from '../storage/checkRepository.js';

/**
 * Deterministic demo data used for the public screenshot and the Playwright
 * smoke test. It exercises every state (operational, degraded, outage) plus a
 * service with no checks (unknown / empty history) without touching the
 * network, so the rendered page is stable and reproducible.
 */

interface DemoSpec {
  service: ServiceConfig;
  /** Sequence of (state, latency) pairs, oldest first. */
  points: Array<{ state: ProbeResult['state']; latencyMs: number | null }>;
}

const BASE_TIME = Date.parse('2026-05-31T12:00:00.000Z');
const INTERVAL_MS = 5 * 60 * 1000; // 5 minutes between checks

const DEMO: DemoSpec[] = [
  {
    service: {
      id: 'api',
      name: 'API',
      url: 'https://example.com/health',
      timeoutMs: 5000,
      degradedThresholdMs: 1000,
      description: 'Primary API service.',
    },
    points: [
      { state: 'operational', latencyMs: 120 },
      { state: 'operational', latencyMs: 140 },
      { state: 'operational', latencyMs: 110 },
      { state: 'operational', latencyMs: 130 },
      { state: 'operational', latencyMs: 125 },
    ],
  },
  {
    service: {
      id: 'web',
      name: 'Web App',
      url: 'https://example.com',
      timeoutMs: 5000,
      degradedThresholdMs: 1000,
      description: 'Customer-facing web app.',
    },
    points: [
      { state: 'operational', latencyMs: 200 },
      { state: 'operational', latencyMs: 240 },
      { state: 'degraded', latencyMs: 1400 },
      { state: 'degraded', latencyMs: 1600 },
      { state: 'degraded', latencyMs: 1500 },
    ],
  },
  {
    service: {
      id: 'worker',
      name: 'Background Worker',
      url: 'https://example.com/worker',
      timeoutMs: 5000,
      degradedThresholdMs: 1000,
      description: 'Async job processor.',
    },
    points: [
      { state: 'operational', latencyMs: 300 },
      { state: 'operational', latencyMs: 320 },
      { state: 'outage', latencyMs: null },
      { state: 'outage', latencyMs: null },
      { state: 'outage', latencyMs: null },
    ],
  },
  {
    service: {
      id: 'cdn',
      name: 'CDN',
      url: 'https://example.com/cdn',
      timeoutMs: 5000,
      degradedThresholdMs: 1000,
      description: 'Edge cache (no checks recorded yet).',
    },
    points: [],
  },
];

function pointToResult(
  point: { state: ProbeResult['state']; latencyMs: number | null },
  checkedAt: string,
): ProbeResult {
  switch (point.state) {
    case 'operational':
      return {
        state: 'operational',
        outcome: 'success',
        statusCode: 200,
        latencyMs: point.latencyMs,
        checkedAt,
        error: null,
      };
    case 'degraded':
      return {
        state: 'degraded',
        outcome: 'slow',
        statusCode: 200,
        latencyMs: point.latencyMs,
        checkedAt,
        error: `Slow response: ${point.latencyMs}ms`,
      };
    case 'outage':
      return {
        state: 'outage',
        outcome: 'timeout',
        statusCode: null,
        latencyMs: null,
        checkedAt,
        error: 'Timed out after 5000ms',
      };
    default: {
      const _exhaustive: never = point.state;
      throw new Error(`Unhandled demo state: ${String(_exhaustive)}`);
    }
  }
}

/**
 * Seed deterministic demo services and check history into the repository.
 * Idempotent: if any demo service already has checks, seeding is skipped so
 * repeated server starts do not duplicate history.
 */
export function seedDemoData(repo: CheckRepository): void {
  for (const { service } of DEMO) {
    repo.upsertService(service);
  }
  const alreadySeeded = DEMO.some(
    ({ service, points }) => points.length > 0 && repo.latestCheck(service.id) !== null,
  );
  if (alreadySeeded) return;
  for (const { service, points } of DEMO) {
    points.forEach((point, index) => {
      const checkedAt = new Date(BASE_TIME + index * INTERVAL_MS).toISOString();
      repo.recordCheck(service.id, pointToResult(point, checkedAt));
    });
  }
}
