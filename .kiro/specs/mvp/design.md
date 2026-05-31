# MVP Design

## Architecture

Build a TypeScript web app with a small monitoring core and SQLite persistence. The scheduler triggers URL checks and stores immutable check results. The public status page reads precomputed or query-derived summaries from storage.

## Components

- `ServiceConfig`: validates configured service names and URLs.
- `ProbeRunner`: fetches URLs with timeout and classifies results.
- `CheckRepository`: writes and reads services and check results.
- `StatusCalculator`: computes current state, recent latency, and uptime.
- `StatusPage`: renders public status cards and history summaries.

## Data Flow

Service definitions feed the scheduler. Each run produces check results. Results are stored in SQLite. The UI reads summaries and renders current state without running probes during page render.

## Error Handling

Probe failures are normal data. Scheduler errors should be logged and isolated per service. Empty history displays unknown state.

## Testing

Unit test result classification and uptime calculations. Integration test SQLite persistence. Browser-test seeded status page rendering.
