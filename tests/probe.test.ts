import { describe, it, expect } from 'vitest';
import { probeService, type FetchLike } from '../src/checks/probe.js';
import type { ServiceConfig } from '../src/types.js';

const service: ServiceConfig = {
  id: 'svc',
  name: 'Service',
  url: 'https://example.com',
  timeoutMs: 50,
  degradedThresholdMs: 1000,
};

function fixedClock(): Date {
  return new Date('2026-05-31T12:00:00.000Z');
}

describe('probeService', () => {
  it('returns operational for a quick 200 response', async () => {
    let t = 0;
    const fetchFn: FetchLike = async () => ({ status: 200 });
    const result = await probeService(service, {
      fetchFn,
      now: () => (t += 100),
      clock: fixedClock,
    });
    expect(result.state).toBe('operational');
    expect(result.statusCode).toBe(200);
    expect(result.latencyMs).toBe(100);
  });

  it('returns outage for a non-2xx response', async () => {
    const fetchFn: FetchLike = async () => ({ status: 503 });
    const result = await probeService(service, { fetchFn, now: () => 0, clock: fixedClock });
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('http_error');
    expect(result.statusCode).toBe(503);
  });

  it('returns timeout when fetch aborts via the signal', async () => {
    const fetchFn: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    const result = await probeService(service, { clock: fixedClock, fetchFn });
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('timeout');
    expect(result.latencyMs).toBeNull();
  });

  it('returns network_error when fetch rejects with a non-abort error', async () => {
    const fetchFn: FetchLike = async () => {
      const err = new Error('fetch failed');
      (err as { cause?: unknown }).cause = new Error('getaddrinfo ENOTFOUND example.com');
      throw err;
    };
    const result = await probeService(service, { fetchFn, now: () => 0, clock: fixedClock });
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('network_error');
    expect(result.error).toContain('ENOTFOUND');
  });

  it('does not throw on failure — failures are returned as data', async () => {
    const fetchFn: FetchLike = async () => {
      throw new Error('boom');
    };
    await expect(probeService(service, { fetchFn, clock: fixedClock })).resolves.toMatchObject({
      state: 'outage',
    });
  });
});
