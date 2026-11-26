import {
  defineOatA2UI,
  createOatA2UIHost,
  basicStandardFunctions,
} from './assets/oat-a2ui.min.js';
import {
  SCENARIOS,
  buildAgentReply,
  COMPONENT_CATEGORIES,
  COMPONENT_DOCS,
  START_SNIPPETS,
} from './demos.js';

defineOatA2UI();

const surfaceEl = document.getElementById('live-surface');
const inspectorEl = document.getElementById('live-inspector');
const editorEl = document.getElementById('json-editor');
const editorErr = document.getElementById('editor-error');
const surfaceIdBadge = document.getElementById('active-surface-id');
const streamBadge = document.getElementById('stream-badge');
const patchBtn = document.getElementById('btn-patch-demo');
const promptBar = document.getElementById('studio-prompt-bar');
const promptTextEl = document.getElementById('active-prompt-text');
const studioActionCount = document.getElementById('studio-action-count');
const editorControls = document.getElementById('editor-controls');
const panelEditor = document.getElementById('studio-panel-editor');
const panelInspector = document.getElementById('studio-panel-inspector');

let currentScenario = 'coffee';
// Payload opened from the Components page; Reset restores it instead of a scenario.
let customPayload = null;
let streamAbort = null;
let gateChanged = false;
let activeComponentKey = 'overview';
let sidebarQuery = '';
let studioActionTotal = 0;

function setStudioRightTab(tab) {
  const isEditor = tab === 'editor';
  panelEditor.hidden = !isEditor;
  panelInspector.hidden = isEditor;
  editorControls.hidden = !isEditor;
  document.querySelectorAll('#studio-right-tabs [data-studio-tab]').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.studioTab === tab));
  });
}

document.getElementById('studio-right-tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-studio-tab]');
  if (!btn) return;
  setStudioRightTab(btn.dataset.studioTab);
});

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
  studioActionTotal = 0;
  if (studioActionCount) studioActionCount.textContent = '0';
  const host = createOatA2UIHost({
    onRendererMessage(msg) {
      studioActionTotal++;
      if (studioActionCount) studioActionCount.textContent = String(studioActionTotal);
      if ('action' in msg) {
        const reply = buildAgentReply(msg.action);
        if (reply) {
          void streamAgentReply(host, reply);
        } else {
          notifyToast(
            `Emitted "${msg.action.name}" (${JSON.stringify(msg.action.context)})`,
            'A2UI Action -> Agent',
            'success',
          );
        }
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

async function streamAgentReply(host, replyMessages) {
  const stepMs = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 220;
  streamBadge.textContent = 'agent replying…';
  streamBadge.dataset.variant = 'warning';
  for (const frame of replyMessages) {
    if (stepMs > 0) await new Promise((r) => setTimeout(r, stepMs));
    if (surfaceEl.host !== host) return;
    host.processMessage(frame);
    const formatted = JSON.stringify(frame, null, 2);
    editorEl.value = editorEl.value ? `${editorEl.value}\n\n${formatted}` : formatted;
    editorEl.scrollTop = editorEl.scrollHeight;
  }
  if (surfaceEl.host === host) {
    streamBadge.textContent = 'live';
    streamBadge.dataset.variant = 'success';
  }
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

function loadScenario(key) {
  if (streamAbort) {
    streamAbort.abort();
    streamAbort = null;
  }
  currentScenario = key;
  customPayload = null;
  gateChanged = false;
  const spec = SCENARIOS[key];
  surfaceIdBadge.textContent = spec.surfaceId;
  patchBtn.hidden = key !== 'flight';
  promptBar.hidden = !spec.prompt;
  if (spec.prompt) promptTextEl.textContent = `“${spec.prompt}”`;
  editorErr.hidden = true;

  document.querySelectorAll('#scenario-buttons [data-scenario]').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.dataset.scenario === key));
  });

  // Stream every example progressively so visitors watch A2UI chunks arrive live.
  void replayMessages(spec.messages);
}

function loadCustomPayloadInPlayground(payload, { navigate = true } = {}) {
  if (streamAbort) {
    streamAbort.abort();
    streamAbort = null;
  }
  customPayload = payload;
  const cloned = structuredClone(payload);
  const sid = cloned?.createSurface?.surfaceId || 'custom-surface';
  document.querySelectorAll('#scenario-buttons [data-scenario]').forEach((btn) => {
    btn.setAttribute('aria-selected', 'false');
  });
  surfaceIdBadge.textContent = sid;
  patchBtn.hidden = true;
  promptBar.hidden = true;
  editorEl.value = JSON.stringify(cloned, null, 2);
  editorErr.hidden = true;
  const host = freshHost();
  host.processMessage(cloned);
  streamBadge.textContent = 'live';
  streamBadge.dataset.variant = 'success';
  if (!navigate) return;
  history.replaceState(null, '', '#playground');
  switchView('playground');
  // Land on the rendered surface, not the hero above it.
  document.querySelector('.playground-shell').scrollIntoView({ behavior: 'smooth' });
}

async function replayMessages(messages) {
  if (streamAbort) streamAbort.abort();
  const ctrl = new AbortController();
  streamAbort = ctrl;

  const host = freshHost();
  const stepMs = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 280;
  editorEl.value = '';
  streamBadge.textContent = `streaming 0/${messages.length}`;
  streamBadge.dataset.variant = 'warning';

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      for (let i = 0; i < messages.length; i++) {
        if (ctrl.signal.aborted) {
          controller.close();
          return;
        }
        const frame = messages[i];
        streamBadge.textContent = `streaming ${i + 1}/${messages.length}`;
        const formatted = JSON.stringify(frame, null, 2);
        editorEl.value = editorEl.value ? `${editorEl.value}\n\n${formatted}` : formatted;
        editorEl.scrollTop = editorEl.scrollHeight;
        controller.enqueue(enc.encode(JSON.stringify(frame) + '\n'));
        if (stepMs > 0 && i < messages.length - 1) {
          await new Promise((r) => setTimeout(r, stepMs));
        }
      }
      controller.close();
    },
  });

  await host.consumeStream(stream);
  if (!ctrl.signal.aborted) {
    streamBadge.textContent = 'live';
    streamBadge.dataset.variant = 'success';
  }
}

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
  if (customPayload) loadCustomPayloadInPlayground(customPayload, { navigate: false });
  else loadScenario(currentScenario);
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
  gateChanged = !gateChanged;
  const nextGate = gateChanged ? 'G98' : 'G92';
  const nextStatus = gateChanged ? 'Boarding Now' : 'On Time';
  surfaceEl.feed([
    {
      version: '1.0',
      updateDataModel: {
        surfaceId: 'flight-status',
        path: '/gate',
        value: nextGate,
      },
    },
    {
      version: '1.0',
      updateDataModel: {
        surfaceId: 'flight-status',
        path: '/status',
        value: nextStatus,
      },
    },
  ]);
  notifyToast(`Patched /gate -> ${nextGate} & /status -> ${nextStatus} (zero focus loss)`, 'updateDataModel', 'info');
});

document.getElementById('btn-toast-demo').addEventListener('click', () => {
  const sid = surfaceIdBadge.textContent;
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

/* ==================== COMPONENTS SIDEBAR & DETAIL VIEW ==================== */

const navEl = document.getElementById('components-nav');
const detailEl = document.getElementById('component-detail');
const searchEl = document.getElementById('component-search');

function renderSidebar() {
  const q = sidebarQuery.trim().toLowerCase();
  navEl.textContent = '';

  // Top Overview + Functions links
  if (!q) {
    const topGroup = document.createElement('div');
    topGroup.className = 'nav-group';

    const overviewBtn = document.createElement('button');
    overviewBtn.type = 'button';
    overviewBtn.className = 'nav-item';
    overviewBtn.dataset.comp = 'overview';
    if (activeComponentKey === 'overview') overviewBtn.setAttribute('aria-current', 'page');
    overviewBtn.textContent = 'Overview';
    topGroup.appendChild(overviewBtn);

    const fnBtn = document.createElement('button');
    fnBtn.type = 'button';
    fnBtn.className = 'nav-item';
    fnBtn.dataset.comp = 'functions';
    if (activeComponentKey === 'functions') fnBtn.setAttribute('aria-current', 'page');
    const fnLabel = document.createElement('span');
    fnLabel.textContent = 'Functions';
    const fnCount = document.createElement('span');
    fnCount.className = 'nav-group-count';
    fnCount.textContent = '15';
    fnBtn.append(fnLabel, fnCount);
    topGroup.appendChild(fnBtn);

    navEl.appendChild(topGroup);
  }

  for (const cat of COMPONENT_CATEGORIES) {
    const items = COMPONENT_DOCS.filter(
      (c) =>
        c.category === cat &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.desc.toLowerCase().includes(q) ||
          c.catalog.toLowerCase().includes(q)),
    );
    if (items.length === 0) continue;

    const group = document.createElement('div');
    group.className = 'nav-group';

    const label = document.createElement('div');
    label.className = 'nav-group-label';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = cat;
    const countSpan = document.createElement('span');
    countSpan.className = 'nav-group-count';
    countSpan.textContent = String(items.length);
    label.append(titleSpan, countSpan);
    group.appendChild(label);

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item';
      btn.dataset.comp = item.name;
      if (activeComponentKey === item.name) btn.setAttribute('aria-current', 'page');

      const nameSpan = document.createElement('span');
      nameSpan.textContent = item.name;
      const dot = document.createElement('span');
      dot.className = `nav-item-dot ${item.catalog === 'oat' ? 'oat' : ''}`;
      dot.title = item.catalog === 'oat' ? 'oat.ink:extended' : 'A2UI v1.0 basic';
      dot.setAttribute('aria-hidden', 'true');

      btn.append(nameSpan, dot);
      group.appendChild(btn);
    }

    navEl.appendChild(group);
  }

  if (navEl.children.length === 0) {
    const empty = document.createElement('small');
    empty.className = 'text-light';
    empty.textContent = `No components match "${sidebarQuery}".`;
    navEl.appendChild(empty);
  }
}

function selectComponent(key, { updateHash = true } = {}) {
  activeComponentKey = key;
  if (updateHash) {
    const hash = key === 'overview' ? '#components' : `#components/${key}`;
    history.replaceState(null, '', hash);
  }
  renderSidebar();
  renderComponentDetail();
  revealActiveNavItem();
}

// Keep the active entry visible inside the sticky sidebar without scrolling the page.
function revealActiveNavItem() {
  // Desktop scrolls the sticky sidebar; mobile scrolls the capped nav list.
  const box = [navEl, navEl.closest('.sidebar-sticky')].find(
    (el) => el && el.scrollHeight > el.clientHeight,
  );
  const item = navEl.querySelector('[aria-current="page"]');
  if (!box || !item) return;
  const boxRect = box.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  if (itemRect.top < boxRect.top) box.scrollTop -= boxRect.top - itemRect.top + 8;
  else if (itemRect.bottom > boxRect.bottom) box.scrollTop += itemRect.bottom - boxRect.bottom + 8;
}

/** Fill `el` with text, rendering `backtick` spans as <code> (no innerHTML). */
function setInlineCode(el, text) {
  el.textContent = '';
  String(text)
    .split(/`([^`]+)`/)
    .forEach((part, i) => {
      if (!part) return;
      if (i % 2 === 1) {
        const code = document.createElement('code');
        code.textContent = part;
        el.appendChild(code);
      } else {
        el.appendChild(document.createTextNode(part));
      }
    });
}

function renderComponentDetail() {
  detailEl.textContent = '';

  if (activeComponentKey === 'overview') {
    renderOverviewPage();
    return;
  }

  if (activeComponentKey === 'functions') {
    renderFunctionsPage();
    return;
  }

  const idx = COMPONENT_DOCS.findIndex((c) => c.name === activeComponentKey);
  const doc = COMPONENT_DOCS[idx];
  if (!doc) {
    renderOverviewPage();
    return;
  }

  // Header
  const header = document.createElement('header');
  header.className = 'detail-header';

  const row = document.createElement('div');
  row.className = 'detail-header-row';

  const left = document.createElement('div');
  left.className = 'hstack gap-2';
  const h2 = document.createElement('h2');
  h2.textContent = doc.name;
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.dataset.variant = doc.catalog === 'oat' ? 'success' : 'secondary';
  badge.textContent = doc.catalog === 'oat' ? 'oat.ink:extended' : 'A2UI v1.0 basic';
  const tag = document.createElement('code');
  tag.textContent = doc.htmlTag;
  left.append(h2, badge, tag);

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'outline';
  openBtn.textContent = 'Open in Playground ↗';
  openBtn.addEventListener('click', () => loadCustomPayloadInPlayground(doc.payload));

  row.append(left, openBtn);

  const desc = document.createElement('p');
  desc.className = 'detail-desc';
  setInlineCode(desc, doc.desc);

  header.append(row, desc);
  detailEl.appendChild(header);

  // Live Interactive Preview
  const previewCard = document.createElement('article');
  previewCard.className = 'card detail-preview-card';
  const prevTitle = document.createElement('strong');
  prevTitle.textContent = 'Live Preview';
  const stage = document.createElement('div');
  stage.className = 'detail-preview-stage';
  const surface = document.createElement('ot-a2ui-surface');
  surface.addEventListener('a2ui-action', (e) => {
    notifyToast(`Emitted "${e.detail.name}" from ${doc.name}`, 'A2UI Action', 'success');
  });
  stage.appendChild(surface);
  previewCard.append(prevTitle, stage);
  detailEl.appendChild(previewCard);
  surface.feed(structuredClone(doc.payload));

  // Props Table
  const propsCard = document.createElement('article');
  propsCard.className = 'card';
  const propsTitle = document.createElement('h4');
  propsTitle.style.marginTop = '0';
  propsTitle.textContent = 'Properties';
  const tableWrap = document.createElement('div');
  tableWrap.className = 'table';
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const trHead = document.createElement('tr');
  for (const col of ['Property', 'Type', 'Required', 'Description']) {
    const th = document.createElement('th');
    th.textContent = col;
    trHead.appendChild(th);
  }
  thead.appendChild(trHead);
  const tbody = document.createElement('tbody');
  for (const p of doc.props) {
    const tr = document.createElement('tr');
    const tdName = document.createElement('td');
    const codeName = document.createElement('code');
    codeName.textContent = p.name;
    tdName.appendChild(codeName);

    const tdType = document.createElement('td');
    const codeType = document.createElement('code');
    codeType.textContent = p.type;
    tdType.appendChild(codeType);

    const tdReq = document.createElement('td');
    tdReq.textContent = p.required ? 'Yes' : 'Optional';

    const tdDesc = document.createElement('td');
    setInlineCode(tdDesc, p.desc);

    tr.append(tdName, tdType, tdReq, tdDesc);
    tbody.appendChild(tr);
  }
  table.append(thead, tbody);
  tableWrap.appendChild(table);
  propsCard.append(propsTitle, tableWrap);
  detailEl.appendChild(propsCard);

  // JSON Example
  const jsonCard = document.createElement('article');
  jsonCard.className = 'card';
  const jsonHead = document.createElement('header');
  jsonHead.className = 'hstack justify-between surface-card-head';
  const jsonTitle = document.createElement('strong');
  jsonTitle.textContent = 'A2UI v1.0 JSON';
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'outline';
  copyBtn.textContent = 'Copy JSON';
  const jsonStr = JSON.stringify(doc.payload, null, 2);
  copyBtn.addEventListener('click', async () => {
    await navigator.clipboard?.writeText(jsonStr).catch(() => {});
    notifyToast(`Copied ${doc.name} JSON`, 'Copied', 'success');
  });
  jsonHead.append(jsonTitle, copyBtn);

  const pre = document.createElement('pre');
  pre.className = 'detail-json-pre';
  const code = document.createElement('code');
  code.textContent = jsonStr;
  pre.appendChild(code);
  jsonCard.append(jsonHead, pre);
  detailEl.appendChild(jsonCard);

  // Prev / Next pager
  const pager = document.createElement('div');
  pager.className = 'detail-pager';
  const prev = COMPONENT_DOCS[idx - 1];
  const next = COMPONENT_DOCS[idx + 1];

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'outline';
  if (prev) {
    prevBtn.textContent = `← ${prev.name}`;
    prevBtn.addEventListener('click', () => {
      selectComponent(prev.name);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  } else {
    prevBtn.textContent = '← Overview';
    prevBtn.addEventListener('click', () => {
      selectComponent('overview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'outline';
  if (next) {
    nextBtn.textContent = `${next.name} →`;
    nextBtn.addEventListener('click', () => {
      selectComponent(next.name);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  } else {
    nextBtn.textContent = 'Functions (15) →';
    nextBtn.addEventListener('click', () => {
      selectComponent('functions');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  pager.append(prevBtn, nextBtn);
  detailEl.appendChild(pager);
}

function renderOverviewPage() {
  const header = document.createElement('header');
  header.className = 'detail-header';
  const h2 = document.createElement('h2');
  h2.textContent = 'Component Catalog';
  const p = document.createElement('p');
  p.className = 'detail-desc';
  p.textContent =
    '28 semantic Light-DOM components (18 A2UI v1.0 Basic Catalog + 10 oat.ink:extended) and 15 built-in functions. Pick any component to inspect its live preview, props, and JSON.';
  header.append(h2, p);
  detailEl.appendChild(header);

  for (const cat of COMPONENT_CATEGORIES) {
    const items = COMPONENT_DOCS.filter((c) => c.category === cat);
    const section = document.createElement('section');
    section.className = 'overview-group';

    const h3 = document.createElement('h3');
    h3.textContent = cat;
    const count = document.createElement('span');
    count.className = 'badge outline';
    count.textContent = String(items.length);
    h3.appendChild(count);

    const grid = document.createElement('div');
    grid.className = 'overview-cards';

    for (const item of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'overview-card';

      const top = document.createElement('div');
      top.className = 'overview-card-top';
      const name = document.createElement('strong');
      name.textContent = item.name;
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.dataset.variant = item.catalog === 'oat' ? 'success' : 'secondary';
      badge.textContent = item.catalog === 'oat' ? 'oat' : 'basic';
      top.append(name, badge);

      const desc = document.createElement('small');
      desc.textContent = item.desc;

      card.append(top, desc);
      card.addEventListener('click', () => {
        selectComponent(item.name);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      grid.appendChild(card);
    }

    section.append(h3, grid);
    detailEl.appendChild(section);
  }
}

function renderFunctionsPage() {
  const header = document.createElement('header');
  header.className = 'detail-header';
  const h2 = document.createElement('h2');
  h2.textContent = 'Built-in Functions (15)';
  const p = document.createElement('p');
  p.className = 'detail-desc';
  p.textContent =
    'Zero-dependency standard evaluators for @call bindings, CheckRule validation, Intl formatting, and imperative renderer calls.';
  header.append(h2, p);
  detailEl.appendChild(header);

  const fnGroups = [
    {
      title: 'Validation (returns { valid, message })',
      fns: [
        ['required', 'Ensures string/array/value is non-empty.'],
        ['regex', 'Tests string against pattern and optional flags.'],
        ['length', 'Validates string or array min / max length.'],
        ['numeric', 'Validates finite number and optional min / max bounds.'],
        ['email', 'Validates email format.'],
      ],
    },
    {
      title: 'Formatting (native Intl)',
      fns: [
        ['formatString', 'Interpolates ${/pointer} and {key} placeholders.'],
        ['formatNumber', 'Formats numbers via Intl.NumberFormat.'],
        ['formatCurrency', 'Formats currency via Intl.NumberFormat.'],
        ['formatDate', 'Formats dates via Intl.DateTimeFormat (short/medium/long/iso/datetime/time).'],
        ['pluralize', 'Locale-aware pluralization via Intl.PluralRules.'],
      ],
    },
    {
      title: 'Logic & Imperative Renderer Functions',
      fns: [
        ['and / or / not', 'Boolean combinators coercing ValidationResult.valid cleanly.'],
        ['openUrl', 'Opens protocol-sanitized http/https/mailto URLs safely.'],
        ['oat:toast', 'Pops a native Oat window.ot.toast() notification via callRendererFunction.'],
      ],
    },
  ];

  for (const grp of fnGroups) {
    const card = document.createElement('article');
    card.className = 'card';
    const h4 = document.createElement('h4');
    h4.style.marginTop = '0';
    h4.textContent = grp.title;
    const tblWrap = document.createElement('div');
    tblWrap.className = 'table';
    const tbl = document.createElement('table');
    const tbody = document.createElement('tbody');
    for (const [name, desc] of grp.fns) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      const c = document.createElement('code');
      c.textContent = name;
      td1.appendChild(c);
      const td2 = document.createElement('td');
      td2.textContent = desc;
      tr.append(td1, td2);
      tbody.appendChild(tr);
    }
    tbl.appendChild(tbody);
    tblWrap.appendChild(tbl);
    card.append(h4, tblWrap);
    detailEl.appendChild(card);
  }

  // Keep reference to basicStandardFunctions so bundlers retain export sanity
  void basicStandardFunctions;
}

navEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-comp]');
  if (!btn) return;
  selectComponent(btn.dataset.comp);
});

searchEl.addEventListener('input', () => {
  sidebarQuery = searchEl.value;
  renderSidebar();
});

/* ==================== GET STARTED TABS ==================== */
function renderStartMode(mode) {
  const spec = START_SNIPPETS[mode] || START_SNIPPETS.agent;
  document.getElementById('start-code-title').textContent = spec.title;
  document.getElementById('start-code-block').textContent = spec.code;
  // The agent prompt is prose, so wrap it; code snippets keep horizontal scroll.
  document.querySelector('.start-pre').dataset.wrap = String(mode === 'agent');
  document.querySelectorAll('#start-mode-tabs [data-start-mode]').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.startMode === mode));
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
function parseHash() {
  const raw = location.hash.replace(/^#/, '');
  if (raw.startsWith('components/')) {
    return { view: 'components', comp: decodeURIComponent(raw.slice('components/'.length)) };
  }
  if (raw === 'components') return { view: 'components', comp: 'overview' };
  if (raw === 'start') return { view: 'start', comp: null };
  return { view: 'playground', comp: null };
}

function switchView(viewName, compKey = null) {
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
  if (valid === 'components') {
    selectComponent(compKey || activeComponentKey || 'overview', { updateHash: false });
  }
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-nav]');
  if (!link) return;
  e.preventDefault();
  const target = link.dataset.nav;
  if (target === 'components') {
    activeComponentKey = 'overview';
    history.replaceState(null, '', '#components');
    switchView('components', 'overview');
  } else {
    history.replaceState(null, '', `#${target}`);
    switchView(target);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
});

window.addEventListener('hashchange', () => {
  const { view, comp } = parseHash();
  switchView(view, comp);
});

const THEME_KEY = 'oat-a2ui-theme';
const themeBtn = document.getElementById('theme-toggle');
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function readStoredTheme() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function currentTheme() {
  return readStoredTheme() ?? (darkQuery.matches ? 'dark' : 'light');
}

// Only an explicit click is persisted; otherwise the page follows the OS setting.
function renderTheme() {
  const theme = currentTheme();
  document.documentElement.dataset.theme = theme;
  const next = theme === 'dark' ? 'light' : 'dark';
  themeBtn.textContent = theme === 'dark' ? '☀ Light' : '☾ Dark';
  themeBtn.setAttribute('aria-label', `Switch to ${next} theme`);
  themeBtn.title = `Switch to ${next} theme`;
}

themeBtn.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* storage unavailable: theme applies for this page view only */
  }
  document.documentElement.dataset.theme = next;
  renderTheme();
});
darkQuery.addEventListener('change', renderTheme);
renderTheme();

// Boot!
renderStartMode('agent');
loadScenario('coffee');
const initial = parseHash();
switchView(initial.view, initial.comp);
