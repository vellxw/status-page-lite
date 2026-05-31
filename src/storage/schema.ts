/**
 * SQLite schema for Status Page Lite.
 *
 * Two tables:
 * - `services`: current service definitions (upserted from config).
 * - `checks`: immutable, append-only probe results. History is never mutated.
 *
 * All timestamps are stored as ISO-8601 UTC strings.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS services (
  id                    TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  url                   TEXT NOT NULL,
  timeout_ms            INTEGER NOT NULL,
  degraded_threshold_ms INTEGER NOT NULL,
  description           TEXT,
  created_at            TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  service_id  TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  state       TEXT NOT NULL,
  outcome     TEXT NOT NULL,
  status_code INTEGER,
  latency_ms  INTEGER,
  checked_at  TEXT NOT NULL,
  error       TEXT
);

CREATE INDEX IF NOT EXISTS idx_checks_service_time
  ON checks (service_id, checked_at DESC);
`;
