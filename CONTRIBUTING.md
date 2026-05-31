# Contributing to Status Page Lite

Thanks for your interest in contributing. This project aims to stay small,
boring, and easy to self-host, so contributions that keep it focused are very
welcome.

## Getting started

Requires Node.js 20.10 or newer.

```bash
git clone https://github.com/vellxw/status-page-lite.git
cd status-page-lite
npm install
```

Useful commands:

```bash
npm run dev        # run the server with reload (tsx watch)
npm run serve      # start the status page
npm run check      # run one round of checks
npm test           # unit + integration tests (Vitest)
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm run build      # compile to dist/
```

For the browser smoke test:

```bash
npx playwright install chromium   # one-time
npm run test:e2e
```

## Project layout

```
src/
  checks/    URL probing, timeouts, result classification, scheduler
  storage/   SQLite schema and repository
  status/    uptime, latency, and summary calculations
  routes/    HTML rendering
  config/    service config parsing and runtime settings
  seed/      deterministic demo data
tests/       unit and integration tests (Vitest)
e2e/         Playwright smoke + screenshot tests
```

Keep monitoring logic (`checks/`, `storage/`, `status/`) independent of UI
rendering (`routes/`).

## Pull request checklist

Before opening a PR, please make sure:

- `npm run lint` passes.
- `npm run typecheck` passes.
- `npm test` passes.
- `npm run build` succeeds.
- New behavior in monitoring, persistence, or uptime math is covered by tests.
- The change stays scoped — one focused improvement per PR.

CI runs install, lint, typecheck, test, build, and the Playwright smoke test on
every pull request.

## Reporting bugs and requesting features

Open an issue using the provided templates. For bugs, include reproduction
steps, your Node version, and the relevant config (with secrets removed).

## Code style

- TypeScript, ESM, strict mode.
- Small files with clear responsibilities.
- Prefer the existing patterns over introducing new dependencies.

## License

By contributing, you agree that your contributions will be licensed under the
[MIT License](LICENSE).
