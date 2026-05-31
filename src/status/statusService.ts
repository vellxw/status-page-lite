import type { ServiceConfig, StatusPageData } from '../types.js';
import type { CheckRepository } from '../storage/checkRepository.js';
import { summarizeService } from './calculator.js';

export const DEFAULT_HISTORY_LIMIT = 50;

/**
 * Build the full status-page payload by reading summaries from storage.
 *
 * No probing happens here — the page renders precomputed/query-derived data
 * only (per the design's data flow).
 */
export function buildStatusPageData(
  repo: CheckRepository,
  historyLimit: number = DEFAULT_HISTORY_LIMIT,
): StatusPageData {
  const services = repo.listServices();
  return {
    generatedAt: new Date().toISOString(),
    services: services.map((service) => {
      const config: ServiceConfig = service;
      const history = repo.recentChecks(service.id, historyLimit);
      return summarizeService(config, history);
    }),
  };
}
