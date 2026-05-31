import { AppContext } from './app.js';
import { loadSettings } from './config/settings.js';
import { buildServer } from './server.js';
import { runChecks } from './checks/runner.js';
import { seedDemoData } from './seed/demoSeed.js';
import { ConfigError } from './config/serviceConfig.js';

type Command = 'serve' | 'check' | 'seed' | 'help';

function parseCommand(argv: string[]): Command {
  const cmd = argv[2];
  switch (cmd) {
    case 'serve':
    case 'check':
    case 'seed':
      return cmd;
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      return 'help';
    default:
      throw new Error(`Unknown command: ${cmd}`);
  }
}

const HELP = `Status Page Lite

Usage: status-page-lite <command>

Commands:
  serve   Start the HTTP server and serve the public status page.
  check   Run one round of checks against all configured services, then exit.
  seed    Load services from config into the database without probing.
  help    Show this message.

Environment:
  HOST            Bind host (default 127.0.0.1)
  PORT            Bind port (default 4321)
  DATABASE_PATH   SQLite file path (default ./data/status.sqlite)
  CONFIG_PATH     Services JSON file (default ./services.json)
  HISTORY_LIMIT   Checks per service in summaries (default 50)
  SEED_ON_START   Seed services from config when serving (default off)
`;

async function main(): Promise<void> {
  const command = parseCommand(process.argv);

  if (command === 'help') {
    process.stdout.write(HELP);
    return;
  }

  const settings = loadSettings();
  const ctx = new AppContext(settings);

  try {
    switch (command) {
      case 'seed': {
        const services = ctx.syncServicesFromConfig();
        console.log(`Seeded ${services.length} service(s).`);
        return;
      }
      case 'check': {
        const services = ctx.syncServicesFromConfig();
        if (services.length === 0) {
          console.warn('No services to check. Add services to your config file.');
          return;
        }
        const summary = await runChecks(ctx.repo, services);
        const failures = summary.outcomes.filter((o) => o.failure).length;
        console.log(
          `Checked ${summary.outcomes.length} service(s)` +
            (failures ? `, ${failures} unexpected failure(s).` : '.'),
        );
        return;
      }
      case 'serve': {
        if (settings.demoSeed) {
          seedDemoData(ctx.repo);
          console.log('[seed] Loaded deterministic demo data.');
        } else if (settings.seedOnStart) {
          ctx.syncServicesFromConfig();
        }
        const app = buildServer(ctx, { logger: true });
        await app.listen({ host: settings.host, port: settings.port });
        const shutdown = async (): Promise<void> => {
          await app.close();
          ctx.close();
          process.exit(0);
        };
        process.on('SIGINT', () => void shutdown());
        process.on('SIGTERM', () => void shutdown());
        return;
      }
      default: {
        const _exhaustive: never = command;
        throw new Error(`Unhandled command: ${String(_exhaustive)}`);
      }
    }
  } finally {
    // `serve` keeps the process alive; only close for one-shot commands.
    if (command !== 'serve') {
      ctx.close();
    }
  }
}

main().catch((error: unknown) => {
  if (error instanceof ConfigError) {
    console.error(`Configuration error: ${error.message}`);
  } else {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  }
  process.exitCode = 1;
});
