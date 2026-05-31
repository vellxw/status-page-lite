# MVP Requirements

## User Story

As an indie developer running a few services, I want a self-hosted status page so that users can see current service health and recent uptime without relying on a paid monitoring platform.

## Acceptance Criteria

1. WHEN the app starts with configured services, THE SYSTEM SHALL persist service definitions in SQLite or load them from configuration.
2. WHEN a scheduled check runs, THE SYSTEM SHALL probe each service URL with a timeout and store status code, latency, timestamp, and result state.
3. WHEN a URL times out or errors, THE SYSTEM SHALL record a failed result without crashing the scheduler.
4. WHEN the public page loads, THE SYSTEM SHALL display current state, last checked time, recent latency, and uptime percentage for each service.
5. WHEN no checks exist yet, THE SYSTEM SHALL show an unknown state instead of fake uptime.
6. WHEN verification runs, THE SYSTEM SHALL include tests for check classification, uptime calculations, and persistence.
