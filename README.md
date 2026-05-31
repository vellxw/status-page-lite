# Status Page Lite

A self-hosted status page for small projects, personal services, and indie products.

## MVP

Build a small app that checks configured URLs on a schedule, stores uptime and latency in SQLite, and displays a clean public status page.

## Current Status

This repository is intentionally empty of application code. It is prepared for Kiro with:

- Kiro steering files in `.kiro/steering/`
- Agent skills in `.kiro/skills/`
- A project builder agent in `.kiro/agents/`
- An MVP spec in `.kiro/specs/mvp/`

## Recommended Stack

- SvelteKit or Next.js
- TypeScript
- SQLite
- Vitest
- Playwright

## First Kiro Prompt

Use the `status-page-builder` agent and the `superpowers-workflow` skill to implement the MVP spec. Prefer a boring, self-hostable architecture with a simple SQLite data model.
