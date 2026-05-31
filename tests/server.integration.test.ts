import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { openDatabase, type DatabaseHandle } from '../src/storage/db.js';
import { AppContext } from '../src/app.js';
import { buildServer } from '../src/server.js';
import { loadSettings } from '../src/config/settings.js';
import type { FetchLike } from '../src/checks/probe.js';
import type { ProbeResult } from '../src/types.js';

function result(state: ProbeResult['state'], latencyMs: number | null, at: string): ProbeResult {
  return {
    state,
    outcome: state === 'operational' ? 'success' : 'timeout',
    statusCode: latencyMs === null ? null : 200,
    latencyMs,
    checkedAt: at,
    error: null,
  };
}

describe('HTTP server (Fastify inject)', () => {
  let db: DatabaseHandle;
  let ctx: AppContext;
  let app: FastifyInstance;

  beforeEach(async () => {
    db = openDatabase(':memory:');
    const settings = loadSettings({ DATABASE_PATH: ':memory:' });
    ctx = new AppContext(settings, db);
    // seed one service with a check and one without
    ctx.repo.upsertService({
      id: 'api',
      name: 'API',
      url: 'https://example.com',
      timeoutMs: 5000,
      degradedThresholdMs: 1000,
    });
    ctx.repo.recordCheck('api', result('operational', 120, '2026-05-31T12:00:00.000Z'));
    ctx.repo.upsertService({
      id: 'web',
      name: 'Web',
      url: 'https://example.org',
      timeoutMs: 5000,
      degradedThresholdMs: 1000,
    });
    const fetchFn: FetchLike = async () => ({ status: 200 });
    app = buildServer(ctx, { probeDeps: { fetchFn, now: () => 0 } });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    ctx.close();
  });

  it('GET /api/health returns ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
  });

  it('GET /api/status returns computed summaries', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/status' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.services).toHaveLength(2);
    const api = body.services.find((s: { service: { id: string } }) => s.service.id === 'api');
    const web = body.services.find((s: { service: { id: string } }) => s.service.id === 'web');
    expect(api.currentState).toBe('operational');
    expect(api.uptimePercent).toBe(100);
    expect(web.currentState).toBe('unknown');
    expect(web.uptimePercent).toBeNull();
  });

  it('GET / returns HTML with service cards', async () => {
    const res = await app.inject({ method: 'GET', url: '/' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.body).toContain('<!doctype html>');
    expect(res.body).toContain('API');
  });

  it('POST /api/checks/run probes services and reports outcomes', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/checks/run' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.checked).toBe(2);
    expect(Array.isArray(body.outcomes)).toBe(true);
  });
});
