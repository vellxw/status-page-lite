# Status Page Lite

[![CI](https://github.com/vellxw/status-page-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/vellxw/status-page-lite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20.10-brightgreen.svg)](https://nodejs.org/)

A tiny self-hosted status page with SQLite uptime history. It probes the URLs
you configure on a schedule, stores every result durably, and renders a clean
public page showing current state, recent latency, and uptime — without relying
on a paid monitoring platform.

![Status Page Lite screenshot](docs/screenshot.png)

## Verification evidence

This is a personal portfolio project. [CI run 26727320490](https://github.com/vellxw/status-page-lite/actions/runs/26727320490) passed lint, type checking, unit/integration tests, build, and a browser smoke test against the compiled app at commit [`2bdd249`](https://github.com/vellxw/status-page-lite/commit/2bdd249e1fbc0123006679a8ab87d52b99e57d30).

The commands below match the repository scripts. The documentation review on 2026-09-08 did not rerun the application or tests. The screenshot is an existing demo asset, not evidence of a client deployment. Checks run once per CLI invocation; recurring monitoring requires the scheduler described below.

## Why

If you run a few services, you want a simple answer to four questions:

- Is each service up right now?
- How fast is it responding?
- What has uptime looked like recently?
- When was the last check?

Status Page Lite answers those with a small, boring, self-hostable stack. No
external monitoring APIs, no accounts, no background queue infrastructure.

## Features

- URL probing with a per-service timeout.
- Result states: `operational`, `degraded`, `outage`, and `unknown`.
- Durable, append-only check history in SQLite.
- Deterministic uptime percentage and latency averages (unit tested).
- Public status page with an explicit empty state and per-service history.
- A failed probe is recorded as data — it never crashes the scheduler.
- JSON API (`/api/status`) alongside the HTML page.
- Run checks via a CLI command or an HTTP endpoint (cron-friendly).

## Stack

- TypeScript on Node.js 20+.
- [Fastify](https://fastify.dev/) for the HTTP server with server-rendered HTML.
- [`node-sqlite3-wasm`](https://github.com/tndrle/node-sqlite3-wasm) for
  persistence — a pure-WASM SQLite build that needs no native compiler, avoiding
  a native SQLite compilation step during installation.
- [Vitest](https://vitest.dev/) for unit and integration tests.
- [Playwright](https://playwright.dev/) for the browser smoke test.

> **Note on the stack:** the project steering suggested SvelteKit or Next.js.
> This MVP uses Fastify with server-rendered HTML instead, following the
> "prefer boring, stable stacks" guardrail. The status page is read-only and
> needs no client-side framework, and keeping monitoring logic free of a UI
> build keeps install, test, and deploy simple. Monitoring logic lives in
> `src/checks`, `src/storage`, and `src/status`, fully independent of rendering
> in `src/routes`.

## Install

Requires Node.js 20.10 or newer.

```bash
git clone https://github.com/vellxw/status-page-lite.git
cd status-page-lite
npm ci
```

## Configure

Create a `services.json` file in the project root (copy the example):

```bash
cp services.example.json services.json
```

```json
{
  "services": [
    {
      "name": "My API",
      "url": "https://api.example.com/health",
      "description": "Primary API",
      "timeoutMs": 5000,
      "degradedThresholdMs": 1000
    }
  ]
}
```

Field reference:

| Field                 | Required | Default | Description                                                        |
| --------------------- | -------- | ------- | ------------------------------------------------------------------ |
| `name`                | yes      | —       | Display name. An `id` slug is derived from it when not provided.   |
| `url`                 | yes      | —       | `http`/`https` URL to probe.                                       |
| `id`                  | no       | slug    | Stable identifier (lowercase letters, numbers, dashes).            |
| `description`         | no       | —       | Shown on the card.                                                 |
| `timeoutMs`           | no       | `5000`  | Probe timeout in milliseconds.                                     |
| `degradedThresholdMs` | no       | `1000`  | Latency at/above which a healthy response is marked `degraded`.    |

Runtime options come from environment variables (see `.env.example`):

| Variable        | Default                | Description                                   |
| --------------- | ---------------------- | --------------------------------------------- |
| `HOST`          | `127.0.0.1`            | Bind host.                                    |
| `PORT`          | `4321`                 | Bind port.                                    |
| `DATABASE_PATH` | `./data/status.sqlite` | SQLite file (created automatically).          |
| `CONFIG_PATH`   | `./services.json`      | Path to the services file.                    |
| `HISTORY_LIMIT` | `50`                   | Checks per service used in summaries.         |
| `SEED_ON_START` | `0`                    | Sync services from config when serving.       |
| `DEMO_SEED`     | `0`                    | Seed deterministic demo data (for demos/e2e). |

## Run

Run a single round of checks (probes every configured service and stores the
results), then start the server:

```bash
npm run check     # probe all services once and persist results
npm run serve     # start the status page at http://127.0.0.1:4321
```

Other commands:

```bash
npm run seed      # load services from config without probing
npm run cli help  # show CLI usage
```

### Scheduling checks

`npm run check` is a one-shot command — pair it with your scheduler of choice:

- **cron**: `*/5 * * * * cd /srv/status-page-lite && npm run check`
- **systemd timer**: a `OnUnitActiveSec=5min` timer running `npm run check`.
- **HTTP trigger**: while the server runs, `POST /api/checks/run` probes all
  services and returns the outcome as JSON. Protect this endpoint with your
  reverse proxy if it is reachable publicly.

### Try the demo

See every state without configuring real services:

```bash
# macOS/Linux
DEMO_SEED=1 npm run serve
# Windows PowerShell
$env:DEMO_SEED=1; npm run serve
```

## Test

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # Vitest unit + integration (SQLite) tests
npm run build       # compile to dist/

npx playwright install chromium   # one-time, for the smoke test
npm run test:e2e                  # Playwright smoke test against seeded data
```

## Deploy

Status Page Lite is a single Node process plus a SQLite file. A typical
self-hosted deployment:

1. Clone the repo on your server and run `npm ci`.
2. Add your `services.json`.
3. Build with `npm run build`.
4. Start the server as a service (systemd, pm2, Docker, etc.):
   ```bash
   PORT=8080 HOST=0.0.0.0 npm run start
   ```
5. Schedule `npm run check` (compiled: `node dist/cli.js check`) every few
   minutes so history stays current.
6. Put a reverse proxy (Caddy, nginx) in front for TLS.

The database lives at `DATABASE_PATH`. Back up that single file to retain
history. The server binds to `127.0.0.1` by default; set `HOST=0.0.0.0` only
behind a proxy.

> **Security note:** the status page and the `POST /api/checks/run` endpoint are
> unauthenticated by design — the page is meant to be public. If you expose the
> server directly, restrict `/api/checks/run` at your proxy so only your
> scheduler can trigger checks.

## Project structure

```
src/
  checks/    URL probing, timeouts, result classification, scheduler
  storage/   SQLite schema and repository
  status/    uptime, latency, and summary calculations
  routes/    HTML rendering
  config/    service config parsing and runtime settings
  seed/      deterministic demo data
  server.ts  Fastify app and routes
  cli.ts     serve / check / seed commands
tests/       unit and integration tests (Vitest)
e2e/         Playwright smoke + screenshot tests
```

## Roadmap

Realistic next steps after the MVP:

- Incident timeline and per-service detail pages.
- Configurable check intervals and retries per service.
- Optional auth for the check-trigger endpoint.
- Email/webhook notifications on state changes.
- Data retention/pruning policy for old checks.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and
the PR checklist, and please follow the
[Code of Conduct](CODE_OF_CONDUCT.md). Security issues should be reported
privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © vellxw
