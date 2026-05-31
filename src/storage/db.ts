import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import sqlite from 'node-sqlite3-wasm';
import type { Database as DatabaseClass } from 'node-sqlite3-wasm';
import { SCHEMA_SQL } from './schema.js';

// `node-sqlite3-wasm` is published as CommonJS. Node's native ESM cannot pick up
// its named exports, so import the default (module.exports) and destructure.
const { Database } = sqlite;

export type DatabaseHandle = DatabaseClass;

/**
 * Open (and if needed create) a SQLite database, apply pragmas and schema.
 *
 * Use `:memory:` for an ephemeral database (handy in tests).
 *
 * Backed by `node-sqlite3-wasm`, a pure-WASM SQLite build that requires no
 * native toolchain. This keeps `npm install` reliable across machines and CI
 * without a C/C++ compiler.
 */
export function openDatabase(path: string): DatabaseHandle {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
  }
  const db = new Database(path);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA_SQL);
  return db;
}
