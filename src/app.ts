import { existsSync } from 'node:fs';
import type { ServiceConfig } from './types.js';
import type { AppSettings } from './config/settings.js';
import { loadServicesFromFile } from './config/serviceConfig.js';
import { openDatabase, type DatabaseHandle } from './storage/db.js';
import { CheckRepository } from './storage/checkRepository.js';

/**
 * Wires together the database, repository, and configured services. Acts as the
 * composition root used by the CLI and HTTP server.
 */
export class AppContext {
  readonly db: DatabaseHandle;
  readonly repo: CheckRepository;

  constructor(
    readonly settings: AppSettings,
    db?: DatabaseHandle,
  ) {
    this.db = db ?? openDatabase(settings.databasePath);
    this.repo = new CheckRepository(this.db);
  }

  /**
   * Load configured services from disk. Returns an empty list (with a warning)
   * when no config file exists, so the app still boots into an empty state.
   */
  loadConfiguredServices(logger: Pick<Console, 'warn'> = console): ServiceConfig[] {
    if (!existsSync(this.settings.configPath)) {
      logger.warn(
        `[config] No config file at "${this.settings.configPath}". Starting with no services.`,
      );
      return [];
    }
    return loadServicesFromFile(this.settings.configPath);
  }

  /** Persist configured services into the database. */
  syncServicesFromConfig(logger: Pick<Console, 'warn' | 'log'> = console): ServiceConfig[] {
    const services = this.loadConfiguredServices(logger);
    if (services.length > 0) {
      this.repo.syncServices(services);
      logger.log(`[config] Synced ${services.length} service(s) from config.`);
    }
    return services;
  }

  close(): void {
    this.repo.dispose();
    this.db.close();
  }
}
