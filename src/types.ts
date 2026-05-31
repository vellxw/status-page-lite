/**
 * Core domain types for Status Page Lite.
 *
 * Monitoring logic is intentionally kept independent from UI rendering and
 * persistence. These types are the contract shared across the modules.
 */

/**
 * Result state for an individual probe and the derived current state of a
 * service.
 *
 * - `operational`: the service responded successfully and quickly.
 * - `degraded`: the service responded successfully but slowly (latency over
 *   the configured threshold).
 * - `outage`: the service failed (timeout, network error, or non-2xx HTTP
 *   status).
 * - `unknown`: only valid as a *summary* state when no checks exist yet. A
 *   single probe never produces `unknown`.
 */
export type StatusState = 'operational' | 'degraded' | 'outage' | 'unknown';

/**
 * Why a probe ended up in its state. Useful for debugging and for rendering
 * helpful messages on the public page.
 */
export type ProbeOutcome =
  | 'success'
  | 'slow'
  | 'http_error'
  | 'timeout'
  | 'network_error';

/**
 * A monitored service, as defined by configuration.
 */
export interface ServiceConfig {
  /** Stable identifier (slug). Used as the primary key in storage. */
  id: string;
  /** Human-friendly name shown on the status page. */
  name: string;
  /** Fully-qualified URL to probe (http/https). */
  url: string;
  /** Per-service probe timeout in milliseconds. */
  timeoutMs: number;
  /**
   * Latency (ms) at or above which a successful response is considered
   * `degraded` rather than `operational`.
   */
  degradedThresholdMs: number;
  /** Optional free-form description shown on the page. */
  description?: string;
}

/**
 * A persisted service row (mirrors {@link ServiceConfig} plus storage metadata).
 */
export interface ServiceRecord extends ServiceConfig {
  /** ISO-8601 UTC timestamp when the service was first stored. */
  createdAt: string;
}

/**
 * The classified outcome of probing a single URL once.
 *
 * `latencyMs` and `statusCode` are null when the probe never received a
 * response (timeout or network error).
 */
export interface ProbeResult {
  state: Exclude<StatusState, 'unknown'>;
  outcome: ProbeOutcome;
  statusCode: number | null;
  latencyMs: number | null;
  /** ISO-8601 UTC timestamp of when the probe completed. */
  checkedAt: string;
  /** Short, human-readable explanation. Always present. */
  error: string | null;
}

/**
 * A persisted check result, tied to a service.
 */
export interface CheckRecord extends ProbeResult {
  id: number;
  serviceId: string;
}

/**
 * Aggregated, query-derived view of a single service for the public page.
 */
export interface ServiceStatusSummary {
  service: ServiceConfig;
  /** Current state derived from the most recent check, or `unknown`. */
  currentState: StatusState;
  outcome: ProbeOutcome | null;
  /** ISO-8601 UTC timestamp of the latest check, or null when none exist. */
  lastCheckedAt: string | null;
  /** Latency of the most recent check, or null. */
  lastLatencyMs: number | null;
  /** Average latency over the summarized window, or null when none. */
  averageLatencyMs: number | null;
  /**
   * Uptime as a percentage (0–100) over the summarized window, or null when no
   * checks exist. Never fabricated.
   */
  uptimePercent: number | null;
  /** Number of checks considered in the summary window. */
  totalChecks: number;
  /** Recent checks, newest first, for sparkline/history rendering. */
  history: CheckRecord[];
}

/**
 * Top-level payload rendered by the status page / returned by the API.
 */
export interface StatusPageData {
  generatedAt: string;
  services: ServiceStatusSummary[];
}
