---
name: superpowers-workflow
description: Apply a rigorous Superpowers-style workflow for Kiro development: inspect context, clarify scope, create specs, implement with tests, debug systematically, and verify before claiming completion. Use before planning, coding, debugging, or finishing work in this repository.
---

# Superpowers Workflow

Use this workflow for every meaningful change.

## Before Coding

1. Inspect the current repository state.
2. Read `AGENTS.md`, `.kiro/steering/*.md`, and the relevant `.kiro/specs/*` files.
3. Confirm the work maps to a requirement and task.
4. If requirements are unclear, update the Kiro spec before writing code.

## Implementation Discipline

- Write or update tests before implementation when behavior changes.
- Keep edits scoped to the active task.
- Prefer small files with clear responsibilities.
- Follow the repo's steering files over generic preferences.
- Do not introduce services, databases, or dependencies that the spec does not need.

## Debugging

When something fails:

1. Reproduce the failure.
2. Identify the smallest failing path.
3. Form one hypothesis at a time.
4. Change only what the evidence supports.
5. Re-run the failing check.

## Completion

Before saying work is complete, run the relevant tests, lint, build, and browser smoke checks. Report exact commands and results.
