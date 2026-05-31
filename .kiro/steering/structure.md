---
inclusion: always
---

# Project Structure

Expected implementation structure:

- `src/checks/`: URL probing, timeouts, result classification.
- `src/storage/`: SQLite schema, migrations, and repository helpers.
- `src/status/`: uptime, latency, and incident calculations.
- `src/routes/` or `src/app/`: web routes and UI.
- `tests/`: unit and integration tests.
- `e2e/`: Playwright smoke tests.

Keep monitoring logic independent from UI rendering.
