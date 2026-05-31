---
name: status-monitoring-core
description: Build and review uptime monitoring behavior. Use when implementing URL checks, scheduling, timeouts, retries, SQLite history, uptime calculations, latency summaries, incident states, or public status rendering.
---

# Status Monitoring Core

Use this skill for monitoring, storage, and status calculations.

## Product Constraints

- Every probe needs a timeout.
- Store enough history to calculate recent uptime and latency.
- Treat DNS errors, timeouts, non-2xx responses, and network errors explicitly.
- Keep public status usable even when the latest probe fails.

## Implementation Guidance

- Model services, checks, and check results separately.
- Store timestamps in UTC.
- Keep uptime calculations deterministic and unit tested.
- Avoid background job complexity until the MVP works with one scheduler path.
- Prefer clear status states: operational, degraded, outage, unknown.

## Testing Guidance

- Unit test success, timeout, HTTP error, and network error classifications.
- Unit test uptime percentage over a known fixture.
- Integration test SQLite writes and reads.
- Browser-test the public status page with seeded data.
