# Security Policy

## Supported versions

This project is in early development. Security fixes are applied to the latest
`main` branch.

## Reporting a vulnerability

Please do not open a public issue for security vulnerabilities.

Instead, report it privately using GitHub's
[private vulnerability reporting](https://github.com/vellxw/status-page-lite/security/advisories/new).
If that is unavailable, contact the maintainer directly through their GitHub
profile.

When reporting, please include:

- A description of the vulnerability and its impact.
- Steps to reproduce.
- Any relevant configuration (with secrets removed).

We will acknowledge your report and aim to provide a remediation plan.

## Deployment notes

Status Page Lite is meant to be self-hosted. Keep these in mind:

- The status page and the `POST /api/checks/run` endpoint are unauthenticated by
  design. If you expose the server publicly, restrict `/api/checks/run` at your
  reverse proxy so only your scheduler can trigger checks.
- The server binds to `127.0.0.1` by default. Set `HOST=0.0.0.0` only behind a
  trusted reverse proxy that terminates TLS.
- Do not commit your `services.json` or `.env` if they contain private URLs or
  secrets; both are git-ignored by default.
