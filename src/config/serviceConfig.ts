import { readFileSync } from 'node:fs';
import type { ServiceConfig } from '../types.js';

export const DEFAULT_TIMEOUT_MS = 5_000;
export const DEFAULT_DEGRADED_THRESHOLD_MS = 1_000;

/** Raw, untrusted shape as read from a JSON config file. */
interface RawService {
  id?: unknown;
  name?: unknown;
  url?: unknown;
  timeoutMs?: unknown;
  degradedThresholdMs?: unknown;
  description?: unknown;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function asPositiveInt(value: unknown, fallback: number, field: string): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ConfigError(`"${field}" must be a positive number when provided.`);
  }
  const floored = Math.floor(value);
  if (floored < 1) {
    throw new ConfigError(`"${field}" must be a positive number (>= 1) when provided.`);
  }
  return floored;
}

function validateUrl(value: unknown, context: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ConfigError(`Service ${context} is missing a "url".`);
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ConfigError(`Service ${context} has an invalid URL: ${value}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ConfigError(`Service ${context} URL must use http or https: ${value}`);
  }
  return parsed.toString();
}

/**
 * Validate and normalize a list of raw service definitions into
 * {@link ServiceConfig}. Throws {@link ConfigError} on the first problem.
 */
export function parseServices(input: unknown): ServiceConfig[] {
  const list = Array.isArray(input)
    ? input
    : isRecord(input) && Array.isArray(input.services)
      ? input.services
      : null;

  if (!list) {
    throw new ConfigError(
      'Config must be an array of services or an object with a "services" array.',
    );
  }

  const seen = new Set<string>();
  const services: ServiceConfig[] = [];

  list.forEach((raw, index) => {
    if (!isRecord(raw)) {
      throw new ConfigError(`Service at index ${index} must be an object.`);
    }
    const service = parseService(raw as RawService, index);
    if (seen.has(service.id)) {
      throw new ConfigError(`Duplicate service id "${service.id}".`);
    }
    seen.add(service.id);
    services.push(service);
  });

  return services;
}

function parseService(raw: RawService, index: number): ServiceConfig {
  const context = `at index ${index}`;

  if (typeof raw.name !== 'string' || raw.name.trim() === '') {
    throw new ConfigError(`Service ${context} is missing a "name".`);
  }
  const name = raw.name.trim();

  const url = validateUrl(raw.url, `"${name}"`);

  let id: string;
  if (raw.id === undefined || raw.id === null) {
    id = slugify(name);
  } else if (typeof raw.id === 'string') {
    id = raw.id.trim().toLowerCase();
  } else {
    throw new ConfigError(`Service "${name}" has a non-string "id".`);
  }

  if (!SLUG_RE.test(id)) {
    throw new ConfigError(
      `Service "${name}" produced an invalid id "${id}". Use lowercase letters, numbers, and dashes.`,
    );
  }

  const timeoutMs = asPositiveInt(raw.timeoutMs, DEFAULT_TIMEOUT_MS, 'timeoutMs');
  const degradedThresholdMs = asPositiveInt(
    raw.degradedThresholdMs,
    DEFAULT_DEGRADED_THRESHOLD_MS,
    'degradedThresholdMs',
  );

  if (raw.description !== undefined && typeof raw.description !== 'string') {
    throw new ConfigError(`Service "${name}" has a non-string "description".`);
  }

  return {
    id,
    name,
    url,
    timeoutMs,
    degradedThresholdMs,
    ...(raw.description ? { description: raw.description.trim() } : {}),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Read and parse services from a JSON file path.
 */
export function loadServicesFromFile(path: string): ServiceConfig[] {
  let contents: string;
  try {
    contents = readFileSync(path, 'utf8');
  } catch (cause) {
    throw new ConfigError(`Unable to read config file at "${path}": ${(cause as Error).message}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(contents);
  } catch (cause) {
    throw new ConfigError(`Config file "${path}" is not valid JSON: ${(cause as Error).message}`);
  }

  return parseServices(json);
}
