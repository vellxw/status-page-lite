import { describe, it, expect } from 'vitest';
import {
  parseServices,
  ConfigError,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_DEGRADED_THRESHOLD_MS,
} from '../src/config/serviceConfig.js';

describe('parseServices', () => {
  it('parses a bare array of services', () => {
    const services = parseServices([{ name: 'My API', url: 'https://api.example.com' }]);
    expect(services).toHaveLength(1);
    expect(services[0]).toMatchObject({
      id: 'my-api',
      name: 'My API',
      url: 'https://api.example.com/',
      timeoutMs: DEFAULT_TIMEOUT_MS,
      degradedThresholdMs: DEFAULT_DEGRADED_THRESHOLD_MS,
    });
  });

  it('parses an object with a services array', () => {
    const services = parseServices({
      services: [{ name: 'Web', url: 'https://example.com', timeoutMs: 2000 }],
    });
    expect(services[0]?.timeoutMs).toBe(2000);
  });

  it('derives a slug id from the name when id is absent', () => {
    const [svc] = parseServices([{ name: 'Auth Service 2!', url: 'https://a.example.com' }]);
    expect(svc?.id).toBe('auth-service-2');
  });

  it('honors an explicit id (lowercased)', () => {
    const [svc] = parseServices([{ id: 'API', name: 'API', url: 'https://a.example.com' }]);
    expect(svc?.id).toBe('api');
  });

  it('keeps an optional description', () => {
    const [svc] = parseServices([
      { name: 'API', url: 'https://a.example.com', description: '  Primary  ' },
    ]);
    expect(svc?.description).toBe('Primary');
  });

  it('rejects a missing name', () => {
    expect(() => parseServices([{ url: 'https://a.example.com' }])).toThrow(ConfigError);
  });

  it('rejects a missing url', () => {
    expect(() => parseServices([{ name: 'X' }])).toThrow(/missing a "url"/);
  });

  it('rejects a non-http(s) url', () => {
    expect(() => parseServices([{ name: 'X', url: 'ftp://a.example.com' }])).toThrow(
      /http or https/,
    );
  });

  it('rejects an unparseable url', () => {
    expect(() => parseServices([{ name: 'X', url: 'not a url' }])).toThrow(ConfigError);
  });

  it('rejects duplicate ids', () => {
    expect(() =>
      parseServices([
        { id: 'dup', name: 'A', url: 'https://a.example.com' },
        { id: 'dup', name: 'B', url: 'https://b.example.com' },
      ]),
    ).toThrow(/Duplicate service id/);
  });

  it('rejects a non-positive timeout', () => {
    expect(() =>
      parseServices([{ name: 'X', url: 'https://a.example.com', timeoutMs: 0 }]),
    ).toThrow(/positive number/);
  });

  it('rejects a fractional timeout that would floor to zero', () => {
    expect(() =>
      parseServices([{ name: 'X', url: 'https://a.example.com', timeoutMs: 0.5 }]),
    ).toThrow(/positive number/);
  });

  it('rejects a NaN threshold', () => {
    expect(() =>
      parseServices([{ name: 'X', url: 'https://a.example.com', degradedThresholdMs: Number.NaN }]),
    ).toThrow(/positive number/);
  });

  it('rejects input that is neither an array nor an object with services', () => {
    expect(() => parseServices(42)).toThrow(ConfigError);
    expect(() => parseServices({ nope: true })).toThrow(ConfigError);
  });
});
