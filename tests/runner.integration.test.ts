import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openDatabase, type DatabaseHandle } from '../src/storage/db.js';
import { CheckRepository } from '../src/storage/checkRepository.js';
import { runChecks } from '../src/checks/runner.js';
import type { FetchLike } from '../src/checks/probe.js';
import type { ServiceConfig } from '../src/types.js';

const services: ServiceConfig[] = [
  { id: 'ok', name: 'OK', url: 'https://ok.example.com', timeoutMs: 1000, degradedThresholdMs: 500 },
  { id: 'down', name: 'Down', url: 'https://down.example.com', timeoutMs: 1000, degradedThresholdMs: 500 },
];

describe('runChecks (scheduler)', () => {
  let db: DatabaseHandle;
  let repo: CheckRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    repo = new CheckRepository(db);
    repo.syncServices(services);
  });

  afterEach(() => {
    db.close();
  });

  it('probes every service and persists one check each', async () => {
    const fetchFn: FetchLike = async (url) => ({
      status: url.includes('down') ? 500 : 200,
    });
    const logger = { log: vi.fn(), error: vi.fn() };
    const summary = await runChecks(repo, services, { fetchFn, now: () => 0, logger });

    expect(summary.outcomes).toHaveLength(2);
    expect(repo.latestCheck('ok')?.state).toBe('operational');
    expect(repo.latestCheck('down')?.state).toBe('outage');
  });

  it('isolates a failing probe and keeps checking the rest', async () => {
    // First service throws a non-abort error -> recorded as network_error data.
    // Ensure the run still completes and the second service is checked.
    const fetchFn: FetchLike = async (url) => {
      if (url.includes('ok')) throw new Error('boom');
      return { status: 200 };
    };
    const logger = { log: vi.fn(), error: vi.fn() };
    const summary = await runChecks(repo, services, { fetchFn, now: () => 0, logger });

    expect(summary.outcomes).toHaveLength(2);
    expect(repo.latestCheck('ok')?.state).toBe('outage');
    expect(repo.latestCheck('ok')?.outcome).toBe('network_error');
    expect(repo.latestCheck('down')?.state).toBe('operational');
  });

  it('does not crash when there are no services', async () => {
    const summary = await runChecks(repo, [], { logger: { log: vi.fn(), error: vi.fn() } });
    expect(summary.outcomes).toHaveLength(0);
  });
});
