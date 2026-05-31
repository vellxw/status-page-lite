# Agent Guide: Status Page Lite

Use Claude Opus 4.8 in Kiro for this repository.

## Project Intent

Build a small, self-hosted status page that makes uptime and latency visible without external monitoring services.

## Required Workflow

- Load `.kiro/skills/superpowers-workflow/SKILL.md` before implementation work.
- Load `.kiro/skills/status-monitoring-core/SKILL.md` when touching checks, scheduling, storage, incidents, or uptime calculations.
- Load `.kiro/skills/github-publish-readiness/SKILL.md` before preparing the public repository.
- Use `.kiro/specs/mvp/` as the first source of truth.

## Quality Bar

- Checks must have timeouts.
- Historical data must be durable.
- Public status must remain readable when checks fail.
- Verification must include tests for uptime math and failed probes.
