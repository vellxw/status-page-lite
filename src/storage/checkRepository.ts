import type { Statement } from 'node-sqlite3-wasm';
import type {
  CheckRecord,
  ProbeResult,
  ServiceConfig,
  ServiceRecord,
  StatusState,
  ProbeOutcome,
} from '../types.js';
import type { DatabaseHandle } from './db.js';

/** Raw row shapes as stored in SQLite (snake_case columns). */
interface ServiceRow {
  id: string;
  name: string;
  url: string;
  timeout_ms: number;
  degraded_threshold_ms: number;
  description: string | null;
  created_at: string;
}

interface CheckRow {
  id: number;
  service_id: string;
  state: string;
  outcome: string;
  status_code: number | null;
  latency_ms: number | null;
  checked_at: string;
  error: string | null;
}

/**
 * Data access for services and check results. Keeps SQL isolated from the rest
 * of the application. Uses positional parameters for portability.
 */
export class CheckRepository {
  private readonly upsertServiceStmt: Statement;
  private readonly listServicesStmt: Statement;
  private readonly getServiceStmt: Statement;
  private readonly insertCheckStmt: Statement;
  private readonly recentChecksStmt: Statement;
  private readonly latestCheckStmt: Statement;

  constructor(private readonly db: DatabaseHandle) {
    this.upsertServiceStmt = db.prepare(`
      INSERT INTO services (id, name, url, timeout_ms, degraded_threshold_ms, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        url = excluded.url,
        timeout_ms = excluded.timeout_ms,
        degraded_threshold_ms = excluded.degraded_threshold_ms,
        description = excluded.description
    `);
    this.listServicesStmt = db.prepare(`SELECT * FROM services ORDER BY name COLLATE NOCASE ASC`);
    this.getServiceStmt = db.prepare(`SELECT * FROM services WHERE id = ?`);
    this.insertCheckStmt = db.prepare(`
      INSERT INTO checks (service_id, state, outcome, status_code, latency_ms, checked_at, error)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    this.recentChecksStmt = db.prepare(`
      SELECT * FROM checks WHERE service_id = ? ORDER BY checked_at DESC, id DESC LIMIT ?
    `);
    this.latestCheckStmt = db.prepare(`
      SELECT * FROM checks WHERE service_id = ? ORDER BY checked_at DESC, id DESC LIMIT 1
    `);
  }

  /** Insert or update a service definition. */
  upsertService(service: ServiceConfig, createdAt: string = new Date().toISOString()): void {
    this.upsertServiceStmt.run([
      service.id,
      service.name,
      service.url,
      service.timeoutMs,
      service.degradedThresholdMs,
      service.description ?? null,
      createdAt,
    ]);
  }

  /** Upsert many services in a single transaction. */
  syncServices(services: ServiceConfig[]): void {
    const now = new Date().toISOString();
    this.db.exec('BEGIN');
    try {
      for (const service of services) {
        this.upsertService(service, now);
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  listServices(): ServiceRecord[] {
    return (this.listServicesStmt.all() as unknown as ServiceRow[]).map(rowToService);
  }

  getService(id: string): ServiceRecord | null {
    const row = this.getServiceStmt.get([id]) as unknown as ServiceRow | undefined;
    return row ? rowToService(row) : null;
  }

  /** Append an immutable check result for a service. Returns its row id. */
  recordCheck(serviceId: string, result: ProbeResult): number {
    const info = this.insertCheckStmt.run([
      serviceId,
      result.state,
      result.outcome,
      result.statusCode,
      result.latencyMs,
      result.checkedAt,
      result.error,
    ]);
    return Number(info.lastInsertRowid);
  }

  /** Most recent checks for a service, newest first. */
  recentChecks(serviceId: string, limit: number): CheckRecord[] {
    return (this.recentChecksStmt.all([serviceId, limit]) as unknown as CheckRow[]).map(rowToCheck);
  }

  latestCheck(serviceId: string): CheckRecord | null {
    const row = this.latestCheckStmt.get([serviceId]) as unknown as CheckRow | undefined;
    return row ? rowToCheck(row) : null;
  }

  /**
   * Finalize all prepared statements. Call before closing the database to
   * release WASM-side resources deterministically.
   */
  dispose(): void {
    for (const stmt of [
      this.upsertServiceStmt,
      this.listServicesStmt,
      this.getServiceStmt,
      this.insertCheckStmt,
      this.recentChecksStmt,
      this.latestCheckStmt,
    ]) {
      if (!stmt.isFinalized) {
        stmt.finalize();
      }
    }
  }
}

function rowToService(row: ServiceRow): ServiceRecord {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    timeoutMs: row.timeout_ms,
    degradedThresholdMs: row.degraded_threshold_ms,
    createdAt: row.created_at,
    ...(row.description ? { description: row.description } : {}),
  };
}

function rowToCheck(row: CheckRow): CheckRecord {
  return {
    id: row.id,
    serviceId: row.service_id,
    state: row.state as Exclude<StatusState, 'unknown'>,
    outcome: row.outcome as ProbeOutcome,
    statusCode: row.status_code,
    latencyMs: row.latency_ms,
    checkedAt: row.checked_at,
    error: row.error,
  };
}
