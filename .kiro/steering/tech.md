---
inclusion: always
---

# Technology Stack

Use this default stack unless a spec changes it:

- TypeScript.
- SvelteKit or Next.js for the web app.
- SQLite for local persistence.
- Vitest for unit tests.
- Playwright for browser smoke tests.
- A simple scheduled worker process or framework-native cron-compatible entry point.

Avoid external monitoring APIs in the MVP.
