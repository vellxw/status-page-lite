import { resolve } from 'node:path';

/**
 * Runtime settings resolved from environment variables with sensible defaults.
 */
export interface AppSettings {
  host: string;
  port: number;
  databasePath: string;
  configPath: string;
  historyLimit: number;
  /** When true, the server seeds services from config on startup. */
  seedOnStart: boolean;
  /** When true, seed deterministic demo data on startup (for demos/e2e). */
  demoSeed: boolean;
}

function parsePort(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 0 || port > 65_535) {
    throw new Error(`Invalid PORT value: ${value}`);
  }
  return port;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

/**
 * Resolve settings from `process.env` (or an injected env map for tests).
 */
export function loadSettings(env: NodeJS.ProcessEnv = process.env): AppSettings {
  const historyLimit = env.HISTORY_LIMIT ? Number(env.HISTORY_LIMIT) : 50;
  if (!Number.isInteger(historyLimit) || historyLimit <= 0) {
    throw new Error(`Invalid HISTORY_LIMIT value: ${env.HISTORY_LIMIT}`);
  }

  return {
    host: env.HOST ?? '127.0.0.1',
    port: parsePort(env.PORT, 4321),
    databasePath: resolve(env.DATABASE_PATH ?? './data/status.sqlite'),
    configPath: resolve(env.CONFIG_PATH ?? './services.json'),
    historyLimit,
    seedOnStart: parseBool(env.SEED_ON_START, false),
    demoSeed: parseBool(env.DEMO_SEED, false),
  };
}
