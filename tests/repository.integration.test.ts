import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDatabase, type DatabaseHandle } from '../src/storage/db.js';
import { CheckRepository } from '../src/storage/checkRepository.js';
import { buildStatusPageData } from '../src/status/statusService.js';
import type { ProbeResult, ServiceConfig } from '../src/types.js';

const serviceA: ServiceConfig = {
  id: 'api',
  name: 'API',
  url: 'https://api.example.com',
  timeoutMs: 5000,
  degradedThresholdMs: 1000,
  description: 'Primary API',
};

const serviceB: ServiceConfig = {
  id: 'web',
  name: 'Web',
  url: 'https://example.com',
  timeoutMs: 3000,
  degradedThresholdMs: 800,
};

function result(
  state: ProbeResult['state'],
  latencyMs: number | null,
  checkedAt: string,
): ProbeResult {
  return {
    state,
    outcome: state === 'operational' ? 'success' : state === 'degraded' ? 'slow' : 'timeout',
    statusCode: latencyMs === null ? null : 200,
    latencyMs,
    checkedAt,
    error: state === 'outage' ? 'Timed out' : null,
  };
}

describe('CheckRepository (SQLite integration)', () => {
  let db: DatabaseHandle;
  let repo: CheckRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    repo = new CheckRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('persists and reads back services', () => {
    repo.syncServices([serviceA, serviceB]);
    const services = repo.listServices();
    expect(services.map((s) => s.id).sort()).toEqual(['api', 'web']);
    const api = repo.getService('api');
    expect(api).toMatchObject({ name: 'API', url: 'https://api.example.com', description: 'Primary API' });
    expect(api?.createdAt).toBeTruthy();
  });

  it('upserts services without creating duplicates', () => {
    repo.upsertService(serviceA);
    repo.upsertService({ ...serviceA, name: 'API v2', url: 'https://api2.example.com' });
    const services = repo.listServices();
    expect(services).toHaveLength(1);
    expect(services[0]?.name).toBe('API v2');
    expect(services[0]?.url).toBe('https://api2.example.com');
  });

  it('persists check results and returns them newest-first', () => {
    repo.upsertService(serviceA);
    const id1 = repo.recordCheck('api', result('operational', 100, '2026-05-31T12:00:00.000Z'));
    const id2 = repo.recordCheck('api', result('outage', null, '2026-05-31T12:05:00.000Z'));
    expect(id2).toBeGreaterThan(id1);

    const recent = repo.recentChecks('api', 10);
    expect(recent).toHaveLength(2);
    expect(recent[0]?.checkedAt).toBe('2026-05-31T12:05:00.000Z');
    expect(recent[0]?.state).toBe('outage');
    expect(recent[0]?.latencyMs).toBeNull();
    expect(recent[1]?.statusCode).toBe(200);
  });

  it('respects the recentChecks limit', () => {
    repo.upsertService(serviceA);
    for (let i = 0; i < 5; i++) {
      repo.recordCheck(
        'api',
        result('operational', 100 + i, `2026-05-31T12:0${i}:00.000Z`),
      );
    }
    expect(repo.recentChecks('api', 3)).toHaveLength(3);
  });

  it('returns the latest check or null', () => {
    repo.upsertService(serviceA);
    expect(repo.latestCheck('api')).toBeNull();
    repo.recordCheck('api', result('degraded', 1500, '2026-05-31T12:10:00.000Z'));
    expect(repo.latestCheck('api')?.state).toBe('degraded');
  });

  it('builds status page data with computed summaries', () => {
    repo.syncServices([serviceA, serviceB]);
    repo.recordCheck('api', result('operational', 120, '2026-05-31T12:00:00.000Z'));
    repo.recordCheck('api', result('outage', null, '2026-05-31T12:05:00.000Z'));
    // serviceB intentionally has no checks -> unknown.

    const data = buildStatusPageData(repo, 50);
    const api = data.services.find((s) => s.service.id === 'api');
    const web = data.services.find((s) => s.service.id === 'web');

    expect(api?.currentState).toBe('outage');
    expect(api?.uptimePercent).toBe(50);
    expect(api?.totalChecks).toBe(2);
    expect(web?.currentState).toBe('unknown');
    expect(web?.uptimePercent).toBeNull();
  });

  it('cascades check deletion is not required, but foreign keys are enforced', () => {
    // Recording a check for a non-existent service should fail (FK constraint).
    expect(() =>
      repo.recordCheck('ghost', result('operational', 100, '2026-05-31T12:00:00.000Z')),
    ).toThrow();
  });
});
