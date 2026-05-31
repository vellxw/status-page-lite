import type {
  ProbeOutcome,
  ServiceStatusSummary,
  StatusPageData,
  StatusState,
} from '../types.js';

/** Escape a string for safe interpolation into HTML text/attributes. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STATE_LABEL: Record<StatusState, string> = {
  operational: 'Operational',
  degraded: 'Degraded',
  outage: 'Outage',
  unknown: 'Unknown',
};

const OUTCOME_LABEL: Record<ProbeOutcome, string> = {
  success: 'Healthy response',
  slow: 'Slow response',
  http_error: 'HTTP error',
  timeout: 'Timed out',
  network_error: 'Network error',
};

/** Overall banner state: worst current state across services. */
export function overallState(services: readonly ServiceStatusSummary[]): StatusState {
  if (services.length === 0) return 'unknown';
  const states = services.map((s) => s.currentState);
  if (states.includes('outage')) return 'outage';
  if (states.includes('degraded')) return 'degraded';
  if (states.every((s) => s === 'unknown')) return 'unknown';
  return 'operational';
}

function overallMessage(state: StatusState, count: number): string {
  if (count === 0) return 'No services configured yet';
  switch (state) {
    case 'operational':
      return 'All systems operational';
    case 'degraded':
      return 'Some systems degraded';
    case 'outage':
      return 'Active outage';
    case 'unknown':
      return 'Awaiting first checks';
    default:
      return 'Status unknown';
  }
}

function formatRelative(iso: string | null, now: number): string {
  if (!iso) return 'never';
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return 'unknown';
  const diffMs = Math.max(0, now - then);
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}

function formatLatency(ms: number | null): string {
  return ms === null ? '—' : `${ms} ms`;
}

function formatUptime(pct: number | null): string {
  return pct === null ? '—' : `${pct.toFixed(2)}%`;
}

function sparkline(summary: ServiceStatusSummary): string {
  if (summary.history.length === 0) {
    return '<div class="spark spark-empty" aria-hidden="true"></div>';
  }
  // history is newest-first; render oldest-to-newest left-to-right.
  const bars = [...summary.history]
    .reverse()
    .map((check) => {
      const title = `${STATE_LABEL[check.state]} · ${formatLatency(check.latencyMs)} · ${escapeHtml(
        check.checkedAt,
      )}`;
      return `<span class="bar bar-${check.state}" title="${title}"></span>`;
    })
    .join('');
  return `<div class="spark" role="img" aria-label="Recent check history">${bars}</div>`;
}

function serviceCard(summary: ServiceStatusSummary, now: number): string {
  const { service } = summary;
  const state = summary.currentState;
  const detail = summary.outcome ? OUTCOME_LABEL[summary.outcome] : null;

  return `
    <article class="card card-${state}" data-service-id="${escapeHtml(service.id)}" data-state="${state}">
      <div class="card-head">
        <div class="card-title">
          <span class="dot dot-${state}" aria-hidden="true"></span>
          <h2>${escapeHtml(service.name)}</h2>
        </div>
        <span class="badge badge-${state}">${STATE_LABEL[state]}</span>
      </div>
      ${service.description ? `<p class="card-desc">${escapeHtml(service.description)}</p>` : ''}
      <dl class="metrics">
        <div><dt>Uptime</dt><dd>${formatUptime(summary.uptimePercent)}</dd></div>
        <div><dt>Latency</dt><dd>${formatLatency(summary.lastLatencyMs)}</dd></div>
        <div><dt>Avg latency</dt><dd>${formatLatency(summary.averageLatencyMs)}</dd></div>
        <div><dt>Checks</dt><dd>${summary.totalChecks}</dd></div>
      </dl>
      ${sparkline(summary)}
      <div class="card-foot">
        <span class="muted">${summary.totalChecks === 0 ? 'No checks yet' : escapeHtml(detail ?? '')}</span>
        <span class="muted">Last checked ${formatRelative(summary.lastCheckedAt, now)}</span>
      </div>
    </article>`;
}

function emptyState(): string {
  return `
    <div class="empty">
      <h2>No services configured</h2>
      <p>Add services to <code>services.json</code> and run a check to populate this page.</p>
      <pre class="code">[
  {
    "name": "My API",
    "url": "https://api.example.com/health"
  }
]</pre>
      <p class="muted">Then run <code>npm run check</code> followed by <code>npm run serve</code>.</p>
    </div>`;
}

/**
 * Render the full HTML page for the given status data.
 */
export function renderStatusPage(data: StatusPageData): string {
  const now = Date.parse(data.generatedAt) || Date.now();
  const state = overallState(data.services);
  const message = overallMessage(state, data.services.length);

  const body =
    data.services.length === 0
      ? emptyState()
      : `<section class="grid">${data.services.map((s) => serviceCard(s, now)).join('')}</section>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Status Page Lite</title>
<style>${PAGE_CSS}</style>
</head>
<body>
<main class="wrap">
  <header class="page-head banner-${state}">
    <div class="banner">
      <span class="dot dot-${state}" aria-hidden="true"></span>
      <h1>${escapeHtml(message)}</h1>
    </div>
    <p class="muted">Updated ${escapeHtml(new Date(now).toUTCString())}</p>
  </header>
  ${body}
  <footer class="page-foot muted">
    <span>Status Page Lite</span>
    <span>${data.services.length} service${data.services.length === 1 ? '' : 's'} monitored</span>
  </footer>
</main>
</body>
</html>`;
}

const PAGE_CSS = `
:root{color-scheme:light dark;--bg:#0b0e14;--card:#151a23;--text:#e6e9ef;--muted:#8b94a7;--line:#232b39;
--ok:#2ecc71;--degraded:#f1c40f;--outage:#e74c3c;--unknown:#7f8c9b;}
@media (prefers-color-scheme: light){:root{--bg:#f4f6fb;--card:#fff;--text:#1b2430;--muted:#5b6676;--line:#e2e7f0;}}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;
background:var(--bg);color:var(--text);line-height:1.5}
.wrap{max-width:920px;margin:0 auto;padding:2rem 1.25rem 3rem}
.page-head{padding:1.25rem 1.5rem;border-radius:14px;border:1px solid var(--line);background:var(--card);margin-bottom:1.5rem}
.banner{display:flex;align-items:center;gap:.75rem}
.banner h1{font-size:1.4rem;margin:0}
.banner-operational{border-left:5px solid var(--ok)}
.banner-degraded{border-left:5px solid var(--degraded)}
.banner-outage{border-left:5px solid var(--outage)}
.banner-unknown{border-left:5px solid var(--unknown)}
.muted{color:var(--muted);font-size:.85rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:1.1rem 1.2rem}
.card-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem}
.card-title{display:flex;align-items:center;gap:.55rem}
.card-title h2{font-size:1.05rem;margin:0}
.card-desc{margin:.5rem 0 0;color:var(--muted);font-size:.9rem}
.dot{width:11px;height:11px;border-radius:50%;display:inline-block;flex:0 0 auto}
.dot-operational{background:var(--ok)}.dot-degraded{background:var(--degraded)}
.dot-outage{background:var(--outage)}.dot-unknown{background:var(--unknown)}
.badge{font-size:.72rem;font-weight:600;padding:.2rem .55rem;border-radius:999px;text-transform:uppercase;letter-spacing:.03em}
.badge-operational{background:rgba(46,204,113,.15);color:var(--ok)}
.badge-degraded{background:rgba(241,196,15,.15);color:var(--degraded)}
.badge-outage{background:rgba(231,76,60,.15);color:var(--outage)}
.badge-unknown{background:rgba(127,140,155,.15);color:var(--unknown)}
.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem;margin:1rem 0 .75rem;padding:0}
.metrics div{display:flex;flex-direction:column}
.metrics dt{font-size:.68rem;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.metrics dd{margin:0;font-size:.95rem;font-weight:600}
.spark{display:flex;gap:2px;align-items:flex-end;height:26px;margin:.25rem 0 .75rem}
.spark .bar{flex:1 1 auto;min-width:2px;height:100%;border-radius:2px;opacity:.85}
.bar-operational{background:var(--ok)}.bar-degraded{background:var(--degraded)}
.bar-outage{background:var(--outage)}.bar-unknown{background:var(--unknown)}
.spark-empty{border:1px dashed var(--line);border-radius:6px}
.card-foot{display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:.6rem}
.empty{background:var(--card);border:1px dashed var(--line);border-radius:14px;padding:2rem;text-align:center}
.empty h2{margin-top:0}
.code,pre.code{text-align:left;background:rgba(127,140,155,.12);border-radius:8px;padding:.85rem 1rem;
overflow:auto;font-size:.82rem;display:inline-block;margin:.5rem auto}
code{background:rgba(127,140,155,.15);padding:.1rem .35rem;border-radius:5px;font-size:.85em}
.page-foot{display:flex;justify-content:space-between;margin-top:2rem;border-top:1px solid var(--line);padding-top:1rem}
`;
