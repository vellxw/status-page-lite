import type { ProbeResult, ServiceConfig } from '../types.js';
import { classifyAttempt, type ProbeAttempt } from './classify.js';

/**
 * A minimal fetch signature so the runner can be injected with a fake in tests.
 */
export type FetchLike = (
  input: string,
  init: { method: string; signal: AbortSignal; redirect: 'follow' | 'error' | 'manual' },
) => Promise<{ status: number }>;

/** Monotonic-ish clock injection for deterministic latency in tests. */
export interface ProbeDeps {
  fetchFn?: FetchLike;
  now?: () => number;
  clock?: () => Date;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || error.name === 'TimeoutError')
  );
}

/**
 * Probe a single service URL with a hard timeout and classify the result.
 *
 * This never throws for expected failure conditions (timeout, DNS/network
 * error, non-2xx). Those are returned as normal {@link ProbeResult} data so the
 * scheduler can keep running.
 */
export async function probeService(
  service: ServiceConfig,
  deps: ProbeDeps = {},
): Promise<ProbeResult> {
  const fetchFn = deps.fetchFn ?? (globalThis.fetch as unknown as FetchLike);
  const now = deps.now ?? (() => performance.now());
  const clock = deps.clock ?? (() => new Date());

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), service.timeoutMs);
  const start = now();

  let attempt: ProbeAttempt;
  try {
    const response = await fetchFn(service.url, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'follow',
    });
    // Clamp to >= 0 so a backward clock adjustment during the request can never
    // produce a negative latency.
    const latencyMs = Math.max(0, Math.round(now() - start));
    attempt = { kind: 'response', statusCode: response.status, latencyMs };
  } catch (error) {
    if (isAbortError(error)) {
      attempt = { kind: 'timeout', timeoutMs: service.timeoutMs };
    } else {
      attempt = {
        kind: 'network_error',
        message: normalizeErrorMessage(error),
      };
    }
  } finally {
    clearTimeout(timer);
  }

  return classifyAttempt(service, attempt, clock().toISOString());
}

function normalizeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    // fetch wraps the underlying cause (e.g. ENOTFOUND) in `cause`.
    const cause = (error as { cause?: unknown }).cause;
    if (cause instanceof Error && cause.message) {
      return `${error.message} (${cause.message})`;
    }
    return error.message || 'Network error';
  }
  return 'Network error';
}
