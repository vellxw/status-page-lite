import Fastify, { type FastifyInstance } from 'fastify';
import type { AppContext } from './app.js';
import { buildStatusPageData } from './status/statusService.js';
import { runChecks, type RunnerDeps } from './checks/runner.js';
import { renderStatusPage } from './routes/render.js';

export interface ServerOptions {
  /** Enable Fastify request logging. Default false (quiet for CLI use). */
  logger?: boolean;
  /**
   * Optional probe dependencies for the check-trigger endpoint. Used in tests
   * to inject a fake fetch; defaults to real network probing in production.
   */
  probeDeps?: Omit<RunnerDeps, 'logger'>;
}

/**
 * Build a Fastify app bound to an {@link AppContext}. Routes only read derived
 * data from storage; probing is triggered explicitly via the check endpoint or
 * the CLI scheduler.
 */
export function buildServer(ctx: AppContext, options: ServerOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get('/api/health', async () => ({ status: 'ok', time: new Date().toISOString() }));

  app.get('/api/status', async () => buildStatusPageData(ctx.repo, ctx.settings.historyLimit));

  app.get('/', async (_request, reply) => {
    const data = buildStatusPageData(ctx.repo, ctx.settings.historyLimit);
    reply.header('content-type', 'text/html; charset=utf-8');
    return renderStatusPage(data);
  });

  // Trigger a check run on demand (e.g. from a cron job hitting this endpoint).
  app.post('/api/checks/run', async () => {
    const services = ctx.repo.listServices();
    const logger = {
      log: (msg: string) => app.log.info(msg),
      error: (msg: string) => app.log.error(msg),
    };
    const summary = await runChecks(ctx.repo, services, { ...options.probeDeps, logger });
    return {
      startedAt: summary.startedAt,
      finishedAt: summary.finishedAt,
      checked: summary.outcomes.length,
      outcomes: summary.outcomes.map((o) => ({
        serviceId: o.serviceId,
        state: o.result?.state ?? 'error',
        latencyMs: o.result?.latencyMs ?? null,
        failure: o.failure ?? null,
      })),
    };
  });

  return app;
}
