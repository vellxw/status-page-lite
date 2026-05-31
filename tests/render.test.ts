import { describe, it, expect } from 'vitest';
import { renderStatusPage, overallState, escapeHtml } from '../src/routes/render.js';
import { summarizeService } from '../src/status/calculator.js';
import type { CheckRecord, ServiceConfig, StatusState, StatusPageData } from '../src/types.js';

const service: ServiceConfig = {
  id: 'api',
  name: 'API',
  url: 'https://example.com',
  timeoutMs: 5000,
  degradedThresholdMs: 1000,
};

let seq = 1;
function check(state: StatusState, latencyMs: number | null): CheckRecord {
  return {
    id: seq++,
    serviceId: 'api',
    state: state as Exclude<StatusState, 'unknown'>,
    outcome: state === 'operational' ? 'success' : state === 'degraded' ? 'slow' : 'timeout',
    statusCode: latencyMs === null ? null : 200,
    latencyMs,
    checkedAt: '2026-05-31T12:00:00.000Z',
    error: null,
  };
}

function pageWith(states: StatusState[]): StatusPageData {
  return {
    generatedAt: '2026-05-31T12:00:00.000Z',
    services: states.map((s, i) => {
      const svc = { ...service, id: `svc-${i}`, name: `Service ${i}` };
      return s === 'unknown' ? summarizeService(svc, []) : summarizeService(svc, [check(s, 100)]);
    }),
  };
}

describe('escapeHtml', () => {
  it('escapes HTML-significant characters', () => {
    expect(escapeHtml('<b>"x"&\'y\'</b>')).toBe('&lt;b&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/b&gt;');
  });
});

describe('overallState', () => {
  it('is unknown with no services', () => {
    expect(overallState([])).toBe('unknown');
  });
  it('prioritizes outage over degraded and operational', () => {
    expect(overallState(pageWith(['operational', 'degraded', 'outage']).services)).toBe('outage');
  });
  it('is degraded when degraded present but no outage', () => {
    expect(overallState(pageWith(['operational', 'degraded']).services)).toBe('degraded');
  });
  it('is operational when all operational', () => {
    expect(overallState(pageWith(['operational', 'operational']).services)).toBe('operational');
  });
  it('is unknown when all unknown', () => {
    expect(overallState(pageWith(['unknown', 'unknown']).services)).toBe('unknown');
  });
});

describe('renderStatusPage', () => {
  it('renders an empty state when there are no services', () => {
    const html = renderStatusPage({ generatedAt: '2026-05-31T12:00:00.000Z', services: [] });
    expect(html).toContain('No services configured');
    expect(html).toContain('services.json');
    expect(html).toContain('<!doctype html>');
  });

  it('renders cards with state badges for each service', () => {
    const html = renderStatusPage(pageWith(['operational', 'degraded', 'outage']));
    expect(html).toContain('badge-operational');
    expect(html).toContain('badge-degraded');
    expect(html).toContain('badge-outage');
    expect(html).toContain('Active outage');
  });

  it('shows unknown state and dash metrics for services without checks', () => {
    const html = renderStatusPage(pageWith(['unknown']));
    expect(html).toContain('badge-unknown');
    expect(html).toContain('No checks yet');
  });

  it('escapes service names to prevent HTML injection', () => {
    const evil = { ...service, id: 'x', name: '<script>alert(1)</script>' };
    const data: StatusPageData = {
      generatedAt: '2026-05-31T12:00:00.000Z',
      services: [summarizeService(evil, [check('operational', 100)])],
    };
    const html = renderStatusPage(data);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
