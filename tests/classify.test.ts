import { describe, it, expect } from 'vitest';
import { classifyAttempt, type ProbeAttempt } from '../src/checks/classify.js';
import type { ServiceConfig } from '../src/types.js';

const service: ServiceConfig = {
  id: 'svc',
  name: 'Service',
  url: 'https://example.com',
  timeoutMs: 5000,
  degradedThresholdMs: 1000,
};

const AT = '2026-05-31T12:00:00.000Z';

describe('classifyAttempt', () => {
  it('classifies a fast 2xx response as operational/success', () => {
    const attempt: ProbeAttempt = { kind: 'response', statusCode: 200, latencyMs: 120 };
    const result = classifyAttempt(service, attempt, AT);
    expect(result.state).toBe('operational');
    expect(result.outcome).toBe('success');
    expect(result.statusCode).toBe(200);
    expect(result.latencyMs).toBe(120);
    expect(result.error).toBeNull();
    expect(result.checkedAt).toBe(AT);
  });

  it('classifies a slow 2xx response (>= threshold) as degraded/slow', () => {
    const attempt: ProbeAttempt = { kind: 'response', statusCode: 204, latencyMs: 1000 };
    const result = classifyAttempt(service, attempt, AT);
    expect(result.state).toBe('degraded');
    expect(result.outcome).toBe('slow');
    expect(result.latencyMs).toBe(1000);
    expect(result.error).toContain('Slow response');
  });

  it('treats latency just under the threshold as operational', () => {
    const attempt: ProbeAttempt = { kind: 'response', statusCode: 200, latencyMs: 999 };
    expect(classifyAttempt(service, attempt, AT).state).toBe('operational');
  });

  it('classifies a 3xx response as http_error/outage', () => {
    const attempt: ProbeAttempt = { kind: 'response', statusCode: 302, latencyMs: 80 };
    const result = classifyAttempt(service, attempt, AT);
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('http_error');
    expect(result.error).toBe('HTTP 302');
  });

  it('classifies a 500 response as http_error/outage and keeps latency/status', () => {
    const attempt: ProbeAttempt = { kind: 'response', statusCode: 500, latencyMs: 60 };
    const result = classifyAttempt(service, attempt, AT);
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('http_error');
    expect(result.statusCode).toBe(500);
    expect(result.latencyMs).toBe(60);
  });

  it('classifies a timeout as timeout/outage with null latency', () => {
    const attempt: ProbeAttempt = { kind: 'timeout', timeoutMs: 5000 };
    const result = classifyAttempt(service, attempt, AT);
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('timeout');
    expect(result.statusCode).toBeNull();
    expect(result.latencyMs).toBeNull();
    expect(result.error).toContain('5000ms');
  });

  it('classifies a network error as network_error/outage', () => {
    const attempt: ProbeAttempt = { kind: 'network_error', message: 'getaddrinfo ENOTFOUND' };
    const result = classifyAttempt(service, attempt, AT);
    expect(result.state).toBe('outage');
    expect(result.outcome).toBe('network_error');
    expect(result.error).toBe('getaddrinfo ENOTFOUND');
  });
});
