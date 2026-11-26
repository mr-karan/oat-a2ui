import {
  defineOatA2UI,
  createOatA2UIHost,
  basicStandardFunctions,
} from './assets/oat-a2ui.min.js';
import { SCENARIOS, GALLERY_ITEMS, START_SNIPPETS } from './demos.js';

defineOatA2UI();

const surfaceEl = document.getElementById('live-surface');
const inspectorEl = document.getElementById('live-inspector');
const editorEl = document.getElementById('json-editor');
const editorErr = document.getElementById('editor-error');
const surfaceIdBadge = document.getElementById('active-surface-id');
const streamBadge = document.getElementById('stream-badge');
const patchBtn = document.getElementById('btn-patch-demo');

let currentScenario = 'ops';
let streamAbort = null;
let priceDropped = false;

function notifyToast(message, title = 'oat-a2ui', variant = 'success') {
  if (window.ot && typeof window.ot.toast === 'function') {
    window.ot.toast(message, title, { variant });
  }
}

window.addEventListener('oat-a2ui-toast', (e) => {
  const d = e.detail || {};
  notifyToast(d.message || 'Notification', d.title || 'Agent Toast', d.variant || 'info');
});

function freshHost() {
  const host = createOatA2UIHost({
    onRendererMessage(msg) {
      if ('action' in msg) {
        notifyToast(
          `Emitted "${msg.action.name}" (${JSON.stringify(msg.action.context)})`,
          'A2UI Action -> Agent',
          'success',
        );
      } else if ('error' in msg) {
        notifyToast(msg.error.message, `A2UI ${msg.error.code}`, 'danger');
      }
    },
  });
  surfaceEl.attachHost(host);
  inspectorEl.clearLogs();
  inspectorEl.attach(host);
  return host;
}

function serializeMessages(messages) {
  return messages.map((m) => JSON.stringify(m, null, 2)).join('\n\n');
}

function parseEditorInput(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    // Parse multiple top-level JSON objects (pretty-printed or JSONL)
    const out = [];
    let depth = 0;
    let inStr = false;
    let esc = false;
    let start = -1;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === '{') {
        if (depth === 0) start = i;
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0 && start !== -1) {
          out.push(JSON.parse(trimmed.slice(start, i + 1)));
          start = -1;
        }
      }
    }
    if (out.length === 0) throw new Error('Invalid JSON payload');
    return out;
  }
}

function loadScenario(key, { replay = false } = {}) {
  if (streamAbort) {
    streamAbort.abort();
    streamAbort = null;
  }
  currentScenario = key;
  priceDropped = false;
  const spec = SCENARIOS[key];
  surfaceIdBadge.textContent = spec.surfaceId;
  patchBtn.hidden = key !== 'flight';
  editorEl.value = serializeMessages(spec.messages);
  editorErr.hidden = true;

  document.querySelectorAll('#scenario-buttons [data-scenario]').forEach((btn) => {
    const active = btn.dataset.scenario === key;
    btn.setAttribute('aria-selected', String(active));
    if (active) btn.removeAttribute('data-variant');
    else btn.dataset.variant = 'secondary';
  });

  if (replay || key === 'stream') {
    void replayMessages(spec.messages);
  } else {
    const host = freshHost();
    host.processMessages(spec.messages);
    streamBadge.textContent = 'live';
    streamBadge.dataset.variant = 'success';
  }
}

async function replayMessages(messages) {
  if (streamAbort) streamAbort.abort();
  const ctrl = new AbortController();
  streamAbort = ctrl;

  const host = freshHost();
  streamBadge.textContent = `streaming 0/${messages.length}`;
  streamBadge.dataset.variant = 'warning';

  // Feed through a real Web ReadableStream to exercise oat-a2ui's incremental parser!
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      for (let i = 0; i < messages.length; i++) {
        if (ctrl.signal.aborted) {
          controller.close();
          return;
        }
        streamBadge.textContent = `streaming ${i + 1}/${messages.length}`;
        controller.enqueue(enc.encode(JSON.stringify(messages[i]) + '\n'));
        await new Promise((r) => setTimeout(r, 650));
      }
      controller.close();
    },
  });

  await host.consumeStream(stream);
  if (!ctrl.signal.aborted) {
    streamBadge.textContent = 'complete';
    streamBadge.dataset.variant = 'success';
  }
}

// Scenario buttons
document.getElementById('scenario-buttons').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-scenario]');
  if (!btn) return;
  loadScenario(btn.dataset.scenario);
});

document.getElementById('btn-apply-json').addEventListener('click', () => {
  try {
    const msgs = parseEditorInput(editorEl.value);
    editorErr.hidden = true;
    const host = freshHost();
    host.processMessages(msgs);
    streamBadge.textContent = 'applied';
    streamBadge.dataset.variant = 'success';
  } catch (err) {
    editorErr.textContent = `JSON parse error: ${err.message}`;
    editorErr.hidden = false;
  }
});

document.getElementById('btn-reset-json').addEventListener('click', () => {
  loadScenario(currentScenario);
});

document.getElementById('btn-replay-stream').addEventListener('click', () => {
  try {
    const msgs = parseEditorInput(editorEl.value);
    editorErr.hidden = true;
    void replayMessages(msgs);
  } catch (err) {
    editorErr.textContent = `JSON parse error: ${err.message}`;
    editorErr.hidden = false;
  }
});

patchBtn.addEventListener('click', () => {
  priceDropped = !priceDropped;
  const nextPrice = priceDropped ? 589 : 642;
  surfaceEl.feed({
    version: '1.0',
    updateDataModel: {
      surfaceId: 'trip-picker',
      path: '/flights/0/price',
      value: nextPrice,
    },
  });
  notifyToast(`Patched /flights/0/price -> $${nextPrice} (zero focus loss)`, 'updateDataModel', 'info');
});

document.getElementById('btn-toast-demo').addEventListener('click', () => {
  const sid = SCENARIOS[currentScenario].surfaceId;
  surfaceEl.feed({
    version: '1.0',
    callRendererFunction: {
      surfaceId: sid,
      functionCallId: `demo-${Date.now()}`,
      callFunction: {
        '@call': 'oat:toast',
        args: {
          title: 'callRendererFunction',
          message: 'Agent triggered native Oat ot.toast() via A2UI v1.0!',
          variant: 'success',
        },
      },
    },
  });
});

/* ==================== COMPONENT GALLERY ==================== */
let galleryBuilt = false;
function buildGallery(filter = 'all') {
  const container = document.getElementById('component-gallery');
  container.textContent = '';

  for (const item of GALLERY_ITEMS) {
    if (filter !== 'all' && item.group !== filter) continue;

    const card = document.createElement('article');
    card.className = 'card gallery-card';

    const head = document.createElement('div');
    head.className = 'gallery-card-head';
    const title = document.createElement('strong');
    title.textContent = item.name;
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.dataset.variant = item.group === 'oat' ? 'success' : 'secondary';
    badge.textContent = item.group === 'oat' ? 'oat.ink:extended' : 'basic v1.0';
    head.append(title, badge);

    const desc = document.createElement('small');
    desc.className = 'text-light';
    desc.textContent = item.desc;

    const demoBox = document.createElement('div');
    demoBox.className = 'gallery-demo-box';
    const surface = document.createElement('ot-a2ui-surface');
    demoBox.appendChild(surface);

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'View A2UI v1.0 JSON';
    const pre = document.createElement('pre');
    pre.className = 'gallery-json';
    const code = document.createElement('code');
    code.textContent = JSON.stringify(item.payload, null, 2);
    pre.appendChild(code);
    details.append(summary, pre);

    card.append(head, desc, demoBox, details);
    container.appendChild(card);

    // Mount live surface!
    surface.feed(item.payload);
  }

  if (!galleryBuilt) {
    const fnList = document.getElementById('functions-list');
    const allFns = [...Object.keys(basicStandardFunctions), 'oat:toast'];
    for (const fn of allFns) {
      const b = document.createElement('span');
      b.className = 'badge outline';
      b.textContent = fn;
      fnList.appendChild(b);
    }
    galleryBuilt = true;
  }
}

document.getElementById('catalog-filters').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  document.querySelectorAll('#catalog-filters [data-filter]').forEach((b) => {
    if (b === btn) b.removeAttribute('data-variant');
    else b.dataset.variant = 'secondary';
  });
  buildGallery(btn.dataset.filter);
});

/* ==================== GET STARTED TABS ==================== */
function renderStartMode(mode) {
  const spec = START_SNIPPETS[mode] || START_SNIPPETS.agent;
  document.getElementById('start-code-title').textContent = spec.title;
  document.getElementById('start-code-block').textContent = spec.code;
  document.querySelectorAll('#start-mode-tabs [data-start-mode]').forEach((b) => {
    if (b.dataset.startMode === mode) b.removeAttribute('data-variant');
    else b.dataset.variant = 'secondary';
  });
}

document.getElementById('start-mode-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-start-mode]');
  if (!btn) return;
  renderStartMode(btn.dataset.startMode);
});

document.getElementById('btn-copy-start').addEventListener('click', async () => {
  const text = document.getElementById('start-code-block').textContent || '';
  await navigator.clipboard?.writeText(text).catch(() => {});
  notifyToast('Copied snippet to clipboard!', 'Copied', 'success');
});

/* ==================== VIEW ROUTING & THEME ==================== */
function switchView(viewName) {
  const valid = ['playground', 'components', 'start'].includes(viewName)
    ? viewName
    : 'playground';
  document.querySelectorAll('.site-view').forEach((sec) => {
    sec.hidden = sec.id !== `view-${valid}`;
  });
  document.querySelectorAll('.nav-links a[data-nav]').forEach((a) => {
    if (a.dataset.nav === valid) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (valid === 'components' && !galleryBuilt) {
    buildGallery('all');
  }
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-nav]');
  if (!link) return;
  e.preventDefault();
  const target = link.dataset.nav;
  history.replaceState(null, '', `#${target}`);
  switchView(target);
  window.scrollTo({ top: 0, behavior: 'instant' });
});

window.addEventListener('hashchange', () => {
  switchView(location.hash.replace('#', '') || 'playground');
});

// Oat native dark/light theme toggle
const themeBtn = document.getElementById('theme-toggle');
const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
let theme = localStorage.getItem('oat-a2ui-theme') || (prefersDark ? 'dark' : 'light');
function applyTheme(next) {
  theme = next;
  document.body.dataset.theme = next;
  localStorage.setItem('oat-a2ui-theme', next);
  themeBtn.textContent = next === 'dark' ? '☀ Light' : '☾ Dark';
}
applyTheme(theme);
themeBtn.addEventListener('click', () => applyTheme(theme === 'dark' ? 'light' : 'dark'));

// Boot!
renderStartMode('agent');
loadScenario('ops');
switchView(location.hash.replace('#', '') || 'playground');
