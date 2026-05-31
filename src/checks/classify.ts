import type { ProbeResult, ServiceConfig } from '../types.js';

/**
 * Inputs describing how a single probe attempt ended. This is deliberately a
 * plain data structure so classification can be unit tested without any real
 * network access.
 */
export type ProbeAttempt =
  | {
      kind: 'response';
      statusCode: number;
      latencyMs: number;
    }
  | {
      kind: 'timeout';
      timeoutMs: number;
    }
  | {
      kind: 'network_error';
      message: string;
    };

/**
 * Pure classification of a probe attempt into a {@link ProbeResult}.
 *
 * Rules:
 * - 2xx within the degraded threshold -> operational.
 * - 2xx at/over the degraded threshold -> degraded (slow).
 * - any non-2xx response -> outage (http_error).
 * - timeout -> outage (timeout).
 * - network/DNS error -> outage (network_error).
 */
export function classifyAttempt(
  service: ServiceConfig,
  attempt: ProbeAttempt,
  checkedAt: string,
): ProbeResult {
  switch (attempt.kind) {
    case 'response': {
      const { statusCode, latencyMs } = attempt;
      const ok = statusCode >= 200 && statusCode < 300;
      if (!ok) {
        return {
          state: 'outage',
          outcome: 'http_error',
          statusCode,
          latencyMs,
          checkedAt,
          error: `HTTP ${statusCode}`,
        };
      }
      if (latencyMs >= service.degradedThresholdMs) {
        return {
          state: 'degraded',
          outcome: 'slow',
          statusCode,
          latencyMs,
          checkedAt,
          error: `Slow response: ${latencyMs}ms >= ${service.degradedThresholdMs}ms threshold`,
        };
      }
      return {
        state: 'operational',
        outcome: 'success',
        statusCode,
        latencyMs,
        checkedAt,
        error: null,
      };
    }
    case 'timeout':
      return {
        state: 'outage',
        outcome: 'timeout',
        statusCode: null,
        latencyMs: null,
        checkedAt,
        error: `Timed out after ${attempt.timeoutMs}ms`,
      };
    case 'network_error':
      return {
        state: 'outage',
        outcome: 'network_error',
        statusCode: null,
        latencyMs: null,
        checkedAt,
        error: attempt.message,
      };
    default: {
      // Exhaustiveness guard: if a new attempt kind is added, this fails to
      // compile, prompting an explicit classification decision.
      const _exhaustive: never = attempt;
      return _exhaustive;
    }
  }
}
