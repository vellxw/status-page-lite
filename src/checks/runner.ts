import type { ProbeResult, ServiceConfig } from '../types.js';
import type { CheckRepository } from '../storage/checkRepository.js';
import { probeService, type ProbeDeps } from './probe.js';

export interface RunOutcome {
  serviceId: string;
  serviceName: string;
  result: ProbeResult | null;
  /** Set only when an unexpected error escaped probing/persistence. */
  failure?: string;
}

export interface RunSummary {
  startedAt: string;
  finishedAt: string;
  outcomes: RunOutcome[];
}

export interface RunnerDeps extends ProbeDeps {
  /** Optional logger; defaults to console. */
  logger?: Pick<Console, 'error' | 'log'>;
}

/**
 * Run a single round of checks across all services.
 *
 * Each service is probed and persisted independently. A failure probing or
 * storing one service is logged and isolated; it never aborts the run for the
 * others. This keeps the scheduler resilient (requirement 3).
 */
export async function runChecks(
  repo: CheckRepository,
  services: readonly ServiceConfig[],
  deps: RunnerDeps = {},
): Promise<RunSummary> {
  const logger = deps.logger ?? console;
  const startedAt = new Date().toISOString();
  const outcomes: RunOutcome[] = [];

  for (const service of services) {
    try {
      const result = await probeService(service, deps);
      repo.recordCheck(service.id, result);
      outcomes.push({ serviceId: service.id, serviceName: service.name, result });
      logger.log(
        `[check] ${service.name}: ${result.state}` +
          (result.latencyMs !== null ? ` (${result.latencyMs}ms)` : '') +
          (result.error ? ` - ${result.error}` : ''),
      );
    } catch (error) {
      // Should be rare: probeService swallows expected failures. This guards
      // against unexpected issues (e.g. storage errors) so one bad service
      // cannot crash the whole run.
      const failure = error instanceof Error ? error.message : String(error);
      outcomes.push({
        serviceId: service.id,
        serviceName: service.name,
        result: null,
        failure,
      });
      logger.error(`[check] ${service.name}: unexpected failure - ${failure}`);
    }
  }

  return { startedAt, finishedAt: new Date().toISOString(), outcomes };
}
