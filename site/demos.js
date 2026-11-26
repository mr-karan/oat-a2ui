/**
 * Real A2UI v1.0 payloads for the Playground scenarios and all 28 individual Component showcases.
 */

export const SCENARIOS = {
  ops: {
    surfaceId: 'ops-triage',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'ops-triage',
          sendDataModel: true,
          dataModel: {
            service: 'payment-api',
            canaryPct: 100,
            reason: 'p99 latency spike after v2.14.3 deploy',
            notifyOncall: true,
          },
          components: [
            { id: 'root', component: 'Column', children: ['alert', 'tabs', 'footer'] },
            {
              id: 'alert',
              '@catalogId': 'oat.ink:extended',
              component: 'Alert',
              variant: 'danger',
              title: 'payment-api p99 = 4.8s (SLA 400ms)',
              message:
                'Agent detected elevated tail latency after v2.14.3. Configure rollback parameters below.',
            },
            {
              id: 'tabs',
              component: 'Tabs',
              tabs: [
                { title: 'Traffic Shift', child: 'shift-form' },
                { title: 'Release Diff', child: 'diff-panel' },
              ],
            },
            {
              id: 'shift-form',
              component: 'Column',
              children: ['pct-slider', 'reason-input', 'notify-switch'],
            },
            {
              id: 'pct-slider',
              component: 'Slider',
              label: 'Rollback traffic to v2.14.2 (%)',
              min: 10,
              max: 100,
              steps: 9,
              value: { '@path': '/canaryPct' },
            },
            {
              id: 'reason-input',
              component: 'TextField',
              label: 'Audit reason (min 5 chars)',
              placeholder: 'Explain why we are rolling back…',
              value: { '@path': '/reason' },
              checks: [
                { '@call': 'required', args: { value: { '@path': '/reason' } } },
                { '@call': 'length', args: { value: { '@path': '/reason' }, min: 5 } },
              ],
            },
            {
              id: 'notify-switch',
              '@catalogId': 'oat.ink:extended',
              component: 'Switch',
              label: 'Notify #oncall webhook after shift',
              value: { '@path': '/notifyOncall' },
            },
            {
              id: 'diff-panel',
              component: 'Card',
              child: 'diff-text',
            },
            {
              id: 'diff-text',
              component: 'Text',
              text:
                '#### v2.14.2 -> v2.14.3\n- Pooler timeout reduced from `500ms` to `50ms`\n- Switching tabs preserves your bound form values in `SurfaceStore`.',
            },
            {
              id: 'footer',
              component: 'Row',
              justify: 'spaceBetween',
              align: 'center',
              children: ['status-badge', 'confirm-modal'],
            },
            {
              id: 'status-badge',
              '@catalogId': 'oat.ink:extended',
              component: 'Badge',
              variant: 'warning',
              text: {
                '@call': 'formatString',
                args: { value: 'Target: ${/canaryPct}% -> v2.14.2' },
              },
            },
            {
              id: 'confirm-modal',
              component: 'Modal',
              trigger: 'open-modal-btn',
              content: 'modal-body',
            },
            {
              id: 'open-modal-btn',
              component: 'Button',
              variant: 'danger',
              label: 'Execute Rollback…',
              icon: 'alert',
              checks: [{ '@call': 'length', args: { value: { '@path': '/reason' }, min: 5 } }],
              action: {},
            },
            {
              id: 'modal-body',
              component: 'Column',
              children: ['modal-title', 'modal-desc', 'modal-confirm-btn'],
            },
            {
              id: 'modal-title',
              component: 'Text',
              variant: 'h4',
              text: 'Confirm Production Rollback',
            },
            {
              id: 'modal-desc',
              component: 'Text',
              text: {
                '@call': 'formatString',
                args: {
                  value:
                    'Shift **${/canaryPct}%** of `payment-api` traffic to `v2.14.2`? Reason: *${/reason}*',
                },
              },
            },
            {
              id: 'modal-confirm-btn',
              component: 'Button',
              variant: 'danger',
              label: 'Confirm & Emit A2UI Action',
              icon: 'bolt',
              action: {
                event: {
                  name: 'execute_rollback',
                  context: {
                    service: { '@path': '/service' },
                    canaryPct: { '@path': '/canaryPct' },
                    reason: { '@path': '/reason' },
                    notifyOncall: { '@path': '/notifyOncall' },
                  },
                },
              },
            },
          ],
        },
      },
    ],
  },

  flight: {
    surfaceId: 'trip-picker',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'trip-picker',
          dataModel: {
            selected: ['ana-830'],
            departDate: '2026-12-08',
            seatNote: 'Window seat near wing',
            flights: [
              { id: 'ana-830', label: 'ANA 830 · BLR → HND · Nonstop', price: 642 },
              { id: 'jal-754', label: 'JAL 754 · BLR → NRT · Nonstop', price: 718 },
            ],
          },
          components: [
            { id: 'root', component: 'Column', children: ['hdr', 'flight-list', 'picker', 'row-inputs', 'hold-btn'] },
            { id: 'hdr', component: 'Text', variant: 'h4', text: 'BLR → Tokyo Flights (Surgical Patch Demo)' },
            {
              id: 'flight-list',
              component: 'List',
              children: { componentId: 'flight-row', path: '/flights' },
            },
            { id: 'flight-row', component: 'Card', child: 'flight-row-inner' },
            {
              id: 'flight-row-inner',
              component: 'Row',
              justify: 'spaceBetween',
              align: 'center',
              children: ['flt-name', 'flt-price'],
            },
            { id: 'flt-name', component: 'Text', text: { '@path': 'label' } },
            {
              id: 'flt-price',
              '@catalogId': 'oat.ink:extended',
              component: 'Badge',
              variant: 'success',
              text: {
                '@call': 'formatCurrency',
                args: { value: { '@path': 'price' }, currency: 'USD' },
              },
            },
            {
              id: 'picker',
              component: 'ChoicePicker',
              label: 'Select itinerary',
              variant: 'mutuallyExclusive',
              displayStyle: 'chips',
              value: { '@path': '/selected' },
              options: [
                { label: 'ANA 830 (Haneda)', value: 'ana-830' },
                { label: 'JAL 754 (Narita)', value: 'jal-754' },
              ],
            },
            {
              id: 'row-inputs',
              component: 'Row',
              children: ['note-field', 'date-field'],
            },
            {
              id: 'note-field',
              component: 'TextField',
              label: 'Seat preference (focus stays intact during price patch!)',
              value: { '@path': '/seatNote' },
              weight: 2,
            },
            {
              id: 'date-field',
              component: 'DateTimeInput',
              label: 'Departure date',
              enableDate: true,
              value: { '@path': '/departDate' },
              weight: 1,
            },
            {
              id: 'hold-btn',
              component: 'Button',
              variant: 'primary',
              label: 'Hold Selected Seat',
              icon: 'flight',
              action: {
                event: {
                  name: 'hold_flight',
                  context: {
                    selected: { '@path': '/selected' },
                    departDate: { '@path': '/departDate' },
                    seatNote: { '@path': '/seatNote' },
                  },
                },
              },
            },
          ],
        },
      },
    ],
  },

  stream: {
    surfaceId: 'expense-stream',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'expense-stream',
          components: [{ id: 'root', component: 'Card', child: 'layout' }],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'expense-stream',
          components: [
            {
              id: 'layout',
              component: 'Column',
              children: ['title', 'meta-row', 'divider', 'approve-row'],
            },
          ],
        },
      },
      {
        version: '1.0',
        updateComponents: {
          surfaceId: 'expense-stream',
          components: [
            { id: 'title', component: 'Text', variant: 'h4', text: { '@path': '/title' } },
            { id: 'meta-row', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['merchant', 'amount'] },
            { id: 'merchant', component: 'Text', variant: 'caption', text: { '@path': '/merchant' } },
            {
              id: 'amount',
              '@catalogId': 'oat.ink:extended',
              component: 'Badge',
              variant: 'success',
              text: { '@call': 'formatCurrency', args: { value: { '@path': '/amount' }, currency: 'USD' } },
            },
            { id: 'divider', component: 'Divider' },
            { id: 'approve-row', component: 'Row', justify: 'end', children: ['approve-btn'] },
            {
              id: 'approve-btn',
              component: 'Button',
              variant: 'primary',
              label: 'Approve Expense',
              icon: 'check',
              action: {
                event: {
                  name: 'approve_expense',
                  context: {
                    title: { '@path': '/title' },
                    amount: { '@path': '/amount' },
                  },
                },
              },
            },
          ],
        },
      },
      {
        version: '1.0',
        updateDataModel: {
          surfaceId: 'expense-stream',
          path: '/',
          value: {
            title: 'KubeCon Flight Receipt #4092',
            merchant: 'ANA Airlines · Tokyo',
            amount: 842.5,
          },
        },
      },
    ],
  },

  dashboard: {
    surfaceId: 'homelab-dash',
    messages: [
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'homelab-dash',
          dataModel: {
            cpuLoad: 0.42,
            backupPct: 78,
            autoHeal: true,
            nodes: [
              { host: 'nuc-01', role: 'nomad-server', cpu: '38%', status: 'healthy' },
              { host: 'nuc-02', role: 'clickhouse', cpu: '64%', status: 'healthy' },
              { host: 'pi-edge', role: 'caddy-proxy', cpu: '19%', status: 'healthy' },
            ],
          },
          components: [
            { id: 'root', component: 'Column', children: ['top-row', 'grid', 'tbl', 'acc'] },
            {
              id: 'top-row',
              component: 'Row',
              justify: 'spaceBetween',
              align: 'center',
              children: ['h', 'menu'],
            },
            { id: 'h', component: 'Text', variant: 'h4', text: 'Homelab Cluster Overview' },
            {
              id: 'menu',
              '@catalogId': 'oat.ink:extended',
              component: 'Dropdown',
              label: 'Cluster Actions ▾',
              items: [
                { label: 'Drain nuc-02', action: { event: { name: 'drain_node', context: { host: 'nuc-02' } } } },
                { label: 'Run Snapshot', action: { event: { name: 'run_snapshot', context: {} } } },
              ],
            },
            {
              id: 'grid',
              '@catalogId': 'oat.ink:extended',
              component: 'Grid',
              spans: [6, 6],
              children: ['cpu-card', 'backup-card'],
            },
            { id: 'cpu-card', component: 'Card', child: 'cpu-meter' },
            {
              id: 'cpu-meter',
              '@catalogId': 'oat.ink:extended',
              component: 'Meter',
              label: 'Cluster CPU Utilization',
              min: 0,
              max: 1,
              low: 0.4,
              high: 0.8,
              optimum: 0.2,
              value: { '@path': '/cpuLoad' },
            },
            { id: 'backup-card', component: 'Card', child: 'backup-prog' },
            {
              id: 'backup-prog',
              '@catalogId': 'oat.ink:extended',
              component: 'Progress',
              label: 'Nightly Restic Backup (78%)',
              max: 100,
              value: { '@path': '/backupPct' },
            },
            {
              id: 'tbl',
              '@catalogId': 'oat.ink:extended',
              component: 'Table',
              caption: 'Active Nomad Nodes',
              columns: [
                { key: 'host', label: 'Host' },
                { key: 'role', label: 'Role' },
                { key: 'cpu', label: 'CPU' },
                { key: 'status', label: 'Status' },
              ],
              rows: { '@path': '/nodes' },
            },
            {
              id: 'acc',
              '@catalogId': 'oat.ink:extended',
              component: 'Accordion',
              items: [
                { title: 'Automation Policies', child: 'heal-switch', open: true },
              ],
            },
            {
              id: 'heal-switch',
              '@catalogId': 'oat.ink:extended',
              component: 'Switch',
              label: 'Auto-restart unhealthy allocations',
              value: { '@path': '/autoHeal' },
            },
          ],
        },
      },
    ],
  },
};

export const COMPONENT_CATEGORIES = [
  'Layout',
  'Navigation & Overlay',
  'Content & Media',
  'Inputs',
  'Data Display',
  'Feedback',
];

/** All 28 individual components with dedicated live demos & prop documentation. */
export const COMPONENT_DOCS = [
  /* ==================== LAYOUT (6) ==================== */
  {
    name: 'Row',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<div class="ot-a2ui-row">',
    desc: 'Horizontal flex container supporting justify, align, and proportional child weight.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Static array of IDs or data-model template.' },
      { name: 'justify', type: 'start | center | end | spaceBetween | spaceAround | spaceEvenly', required: false, desc: 'Main-axis distribution.' },
      { name: 'align', type: 'start | center | end | stretch', required: false, desc: 'Cross-axis alignment.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-row',
        components: [
          { id: 'root', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['c1', 'c2', 'c3'] },
          { id: 'c1', component: 'Card', child: 't1', weight: 1 },
          { id: 'c2', component: 'Card', child: 't2', weight: 2 },
          { id: 'c3', component: 'Card', child: 't3', weight: 1 },
          { id: 't1', component: 'Text', text: '**weight: 1**' },
          { id: 't2', component: 'Text', text: '**weight: 2** (grows proportionally)' },
          { id: 't3', component: 'Text', text: '**weight: 1**' },
        ],
      },
    },
  },
  {
    name: 'Column',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<div class="ot-a2ui-column">',
    desc: 'Vertical flex stack for composing forms, sections, and card interiors.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Ordered child component IDs or template.' },
      { name: 'justify', type: 'start | center | end | spaceBetween', required: false, desc: 'Vertical distribution.' },
      { name: 'align', type: 'start | center | end | stretch', required: false, desc: 'Horizontal alignment.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-column',
        components: [
          { id: 'root', component: 'Column', children: ['h', 'p', 'b'] },
          { id: 'h', component: 'Text', variant: 'h4', text: 'Vertical Stack' },
          { id: 'p', component: 'Text', text: 'Children stack cleanly using Oat spacing tokens (`--space-3`).' },
          { id: 'b', component: 'Button', variant: 'secondary', label: 'Continue', action: { event: { name: 'continue' } } },
        ],
      },
    },
  },
  {
    name: 'Grid',
    category: 'Layout',
    catalog: 'oat',
    htmlTag: '<div class="row"><div class="col-*">',
    desc: 'Responsive 12-column Oat grid that automatically stacks cleanly on small viewports.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Static IDs or template items placed into grid cells.' },
      { name: 'columns', type: 'number', required: false, desc: 'Equal column count (1–12) when spans are omitted.' },
      { name: 'spans', type: 'number[]', required: false, desc: 'Per-child 12-column span array, e.g. [4, 8].' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-grid',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Grid', spans: [4, 8], children: ['left', 'right'] },
          { id: 'left', component: 'Card', child: 'lt' },
          { id: 'right', component: 'Card', child: 'rt' },
          { id: 'lt', component: 'Text', text: '**.col-4**\nSidebar metrics' },
          { id: 'rt', component: 'Text', text: '**.col-8**\nPrimary content pane — collapses cleanly on mobile.' },
        ],
      },
    },
  },
  {
    name: 'Card',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<article class="card">',
    desc: 'Semantic Oat card surface inheriting --card, --border, --radius-medium, and --shadow-small.',
    props: [
      { name: 'child', type: 'ComponentId', required: true, desc: 'Single root child rendered inside the card.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-card',
        components: [
          { id: 'root', component: 'Card', child: 'body' },
          { id: 'body', component: 'Column', children: ['h', 't'] },
          { id: 'h', component: 'Text', variant: 'h4', text: 'Deployment Summary' },
          { id: 't', component: 'Text', text: 'All 12 allocations passed health checks in `ap-south-1`.' },
        ],
      },
    },
  },
  {
    name: 'List',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<ul class="ot-a2ui-list unstyled">',
    desc: 'Static or data-template list with keyed reconciliation and scoped relative JSON Pointers.',
    props: [
      { name: 'children', type: 'ChildList', required: true, desc: 'Array of IDs or `{ componentId, path }` template.' },
      { name: 'direction', type: 'vertical | horizontal', required: false, desc: 'Scroll axis.' },
      { name: 'align', type: 'start | center | end | stretch', required: false, desc: 'Cross-axis item alignment.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-list',
        dataModel: {
          tasks: [
            { id: '1', title: 'Rotate TLS certificates', owner: 'edge-bot' },
            { id: '2', title: 'Compact ClickHouse partitions', owner: 'db-agent' },
            { id: '3', title: 'Verify offsite Restic snapshot', owner: 'backup-agent' },
          ],
        },
        components: [
          { id: 'root', component: 'List', children: { componentId: 'row', path: '/tasks' } },
          { id: 'row', component: 'Card', child: 'inner' },
          { id: 'inner', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['title', 'owner'] },
          { id: 'title', component: 'Text', text: { '@path': 'title' } },
          { id: 'owner', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'secondary', text: { '@path': 'owner' } },
        ],
      },
    },
  },
  {
    name: 'Divider',
    category: 'Layout',
    catalog: 'basic',
    htmlTag: '<hr> / role="separator"',
    desc: 'Horizontal native <hr> or vertical ARIA separator line.',
    props: [
      { name: 'axis', type: 'horizontal | vertical', required: false, desc: 'Separator orientation (default horizontal).' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-divider',
        components: [
          { id: 'root', component: 'Column', children: ['top', 'hr', 'bottom'] },
          { id: 'top', component: 'Text', text: 'Section A — Primary metrics' },
          { id: 'hr', component: 'Divider', axis: 'horizontal' },
          { id: 'bottom', component: 'Text', variant: 'caption', text: 'Section B — Audit footer' },
        ],
      },
    },
  },

  /* ==================== NAVIGATION & OVERLAY (3) ==================== */
  {
    name: 'Tabs',
    category: 'Navigation & Overlay',
    catalog: 'basic',
    htmlTag: '<ot-tabs>',
    desc: 'Oat native <ot-tabs> with ARIA tablist/tabpanel wiring and roving arrow-key navigation.',
    props: [
      { name: 'tabs', type: 'Array<{ title: DynamicString, child: ComponentId }>', required: true, desc: 'Ordered tab definitions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-tabs',
        components: [
          {
            id: 'root',
            component: 'Tabs',
            tabs: [
              { title: 'Logs', child: 't1' },
              { title: 'Latency', child: 't2' },
              { title: 'Config', child: 't3' },
            ],
          },
          { id: 't1', component: 'Text', text: '`12:04:01Z` `200 OK` GET `/v1/health` (1.9ms)' },
          { id: 't2', component: 'Text', text: 'p50: **1.8ms** · p95: **4.2ms** · p99: **9.1ms**' },
          { id: 't3', component: 'Text', text: 'Max connections: `256` · Keep-alive: `60s`' },
        ],
      },
    },
  },
  {
    name: 'Modal',
    category: 'Navigation & Overlay',
    catalog: 'basic',
    htmlTag: '<dialog>',
    desc: 'Native HTML <dialog> modal with Oat @starting-style transitions and Esc/backdrop dismissal.',
    props: [
      { name: 'trigger', type: 'ComponentId', required: true, desc: 'Component that opens the dialog on click.' },
      { name: 'content', type: 'ComponentId', required: true, desc: 'Component tree rendered inside <dialog>.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-modal',
        components: [
          { id: 'root', component: 'Modal', trigger: 'trig', content: 'body' },
          { id: 'trig', component: 'Button', variant: 'primary', label: 'Open Native <dialog>', action: {} },
          { id: 'body', component: 'Column', children: ['mh', 'mp'] },
          { id: 'mh', component: 'Text', variant: 'h4', text: 'Native HTML Dialog' },
          { id: 'mp', component: 'Text', text: 'Styled purely by Oat `dialog.css` — zero JS modal dependencies. Press **Esc** or click Close.' },
        ],
      },
    },
  },
  {
    name: 'Dropdown',
    category: 'Navigation & Overlay',
    catalog: 'oat',
    htmlTag: '<ot-dropdown> + <menu popover>',
    desc: 'Oat <ot-dropdown> popover menu with auto-flip positioning, keyboard navigation, and A2UI action dispatch.',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Trigger button text.' },
      { name: 'items', type: 'Array<{ label: DynamicString, action: Action }>', required: true, desc: 'Menu items executing A2UI actions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-dropdown',
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Dropdown',
            label: 'Cluster Actions ▾',
            items: [
              { label: 'Export JSON Snapshot', action: { event: { name: 'export_snapshot' } } },
              { label: 'Purge Edge Cache', action: { event: { name: 'purge_cache' } } },
              { label: 'Rotate API Token', action: { event: { name: 'rotate_token' } } },
            ],
          },
        ],
      },
    },
  },

  /* ==================== CONTENT & MEDIA (5) ==================== */
  {
    name: 'Text',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<h1>..<h5> / <p> / <small>',
    desc: 'Displays headings, body prose, captions, and safe zero-innerHTML Markdown.',
    props: [
      { name: 'text', type: 'DynamicString', required: true, desc: 'Text or Markdown string (bound via literal, @path, or @call).' },
      { name: 'variant', type: 'h1..h5 | body | caption', required: false, desc: 'Semantic HTML tag variant.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-text',
        components: [
          { id: 'root', component: 'Column', children: ['h', 'b', 'c'] },
          { id: 'h', component: 'Text', variant: 'h3', text: 'Safe Zero-innerHTML Markdown' },
          { id: 'b', component: 'Text', text: 'Supports **bold**, *italic*, `inline code`, lists, and sanitized [links](https://a2ui.org).' },
          { id: 'c', component: 'Text', variant: 'caption', text: 'Caption variant renders semantic <small class="text-light">.' },
        ],
      },
    },
  },
  {
    name: 'Image',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<figure><img loading="lazy">',
    desc: 'Lazy-loaded image with protocol sanitization, object-fit mapping, and avatar/feature size variants.',
    props: [
      { name: 'url', type: 'DynamicString', required: true, desc: 'Image URL (blocks javascript: and unsafe schemes).' },
      { name: 'description', type: 'DynamicString', required: false, desc: 'Accessible alt text.' },
      { name: 'fit', type: 'contain | cover | fill | none | scaleDown', required: false, desc: 'CSS object-fit.' },
      { name: 'variant', type: 'icon | avatar | smallFeature | mediumFeature | largeFeature | header', required: false, desc: 'Preset dimensions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-image',
        components: [
          { id: 'root', component: 'Row', align: 'center', children: ['img', 'txt'] },
          {
            id: 'img',
            component: 'Image',
            url: './assets/oat-mark.svg',
            description: 'Oat UI mark',
            variant: 'avatar',
            fit: 'contain',
          },
          { id: 'txt', component: 'Text', text: '**Avatar variant** with `sanitizeUrl` protocol allowlisting.' },
        ],
      },
    },
  },
  {
    name: 'Icon',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<span class="ot-a2ui-icon"><svg>',
    desc: 'Crisp inline SVG icons constructed via createElementNS (zero innerHTML, extensible via registerIcon).',
    props: [
      { name: 'name', type: 'DynamicString', required: true, desc: 'Icon name (check, alert, info, bolt, shield, flight, copy, search, settings, etc.).' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-icon',
        components: [
          { id: 'root', component: 'Row', align: 'center', children: ['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7'] },
          { id: 'i1', component: 'Icon', name: 'check' },
          { id: 'i2', component: 'Icon', name: 'bolt' },
          { id: 'i3', component: 'Icon', name: 'shield' },
          { id: 'i4', component: 'Icon', name: 'flight' },
          { id: 'i5', component: 'Icon', name: 'search' },
          { id: 'i6', component: 'Icon', name: 'settings' },
          { id: 'i7', component: 'Icon', name: 'mail' },
        ],
      },
    },
  },
  {
    name: 'Video',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<figure><video controls>',
    desc: 'Native HTML5 video player with sanitized media & poster URLs.',
    props: [
      { name: 'url', type: 'DynamicString', required: true, desc: 'Sanitized video source URL.' },
      { name: 'posterUrl', type: 'DynamicString', required: false, desc: 'Optional poster frame URL.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-video',
        components: [
          { id: 'root', component: 'Column', children: ['v', 'cap'] },
          { id: 'v', component: 'Video', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
          { id: 'cap', component: 'Text', variant: 'caption', text: 'Native <video controls preload="metadata"> element.' },
        ],
      },
    },
  },
  {
    name: 'AudioPlayer',
    category: 'Content & Media',
    catalog: 'basic',
    htmlTag: '<figure><audio controls>',
    desc: 'Native HTML5 audio player with accessible <figcaption> description.',
    props: [
      { name: 'url', type: 'DynamicString', required: true, desc: 'Sanitized audio source URL.' },
      { name: 'description', type: 'DynamicString', required: false, desc: 'Track title or caption.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-audio',
        components: [
          {
            id: 'root',
            component: 'AudioPlayer',
            url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3',
            description: 'Sample CC0 audio clip rendered with native browser controls.',
          },
        ],
      },
    },
  },

  /* ==================== INPUTS (7) ==================== */
  {
    name: 'Button',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<button>',
    desc: 'Oat button supporting variants, icons, CheckRule disabling, href/copy shortcuts, and async A2UI actions.',
    props: [
      { name: 'action', type: 'Action', required: true, desc: 'Dispatches `action.event` or `action.functionCall`.' },
      { name: 'label / child', type: 'DynamicString | ComponentId', required: false, desc: 'Button text or child component.' },
      { name: 'variant', type: 'primary | secondary | danger | outline | borderless', required: false, desc: 'Maps to Oat button styles.' },
      { name: 'icon / copy / href', type: 'string', required: false, desc: 'Optional icon, clipboard copy, or sanitized external link.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-button',
        components: [
          { id: 'root', component: 'Row', children: ['b1', 'b2', 'b3', 'b4'] },
          { id: 'b1', component: 'Button', variant: 'primary', label: 'Deploy', icon: 'bolt', action: { event: { name: 'deploy' } } },
          { id: 'b2', component: 'Button', variant: 'secondary', label: 'Copy SHA', icon: 'copy', copy: '8f4745b', action: {} },
          { id: 'b3', component: 'Button', variant: 'outline', label: 'Docs', icon: 'externalLink', href: 'https://a2ui.org', action: {} },
          { id: 'b4', component: 'Button', variant: 'danger', label: 'Rollback', icon: 'trash', action: { event: { name: 'rollback' } } },
        ],
      },
    },
  },
  {
    name: 'TextField',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<label> + <input> / <textarea>',
    desc: 'Two-way JSON-Pointer bound input with live CheckRule validation driving Oat aria-invalid styling.',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Accessible field label.' },
      { name: 'value', type: 'DynamicString', required: true, desc: 'Two-way bound `@path`.' },
      { name: 'variant', type: 'shortText | longText | number | obscured', required: false, desc: 'Input control type.' },
      { name: 'checks', type: 'CheckRule[]', required: false, desc: 'Live validation rules (`required`, `email`, `length`, `regex`, `numeric`).' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-textfield',
        dataModel: { email: 'not-an-email' },
        components: [
          {
            id: 'root',
            component: 'TextField',
            label: 'Work email (type a valid email to clear the error)',
            placeholder: 'you@company.com',
            value: { '@path': '/email' },
            checks: [
              { '@call': 'required', args: { value: { '@path': '/email' } } },
              { '@call': 'email', args: { value: { '@path': '/email' } } },
            ],
          },
        ],
      },
    },
  },
  {
    name: 'CheckBox',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<label><input type="checkbox">',
    desc: 'Two-way boolean checkbox styled automatically by Oat label:has(input[type=checkbox]).',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Checkbox label.' },
      { name: 'value', type: 'DynamicBoolean', required: true, desc: 'Two-way bound boolean `@path`.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-checkbox',
        dataModel: { rolling: true },
        components: [
          { id: 'root', component: 'CheckBox', label: 'Enable zero-downtime rolling deploys', value: { '@path': '/rolling' } },
        ],
      },
    },
  },
  {
    name: 'Switch',
    category: 'Inputs',
    catalog: 'oat',
    htmlTag: '<input type="checkbox" role="switch">',
    desc: 'Native Oat toggle switch with two-way boolean binding and CheckRule validation.',
    props: [
      { name: 'label', type: 'DynamicString', required: true, desc: 'Toggle label.' },
      { name: 'value', type: 'DynamicBoolean', required: true, desc: 'Two-way bound boolean `@path`.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-switch',
        dataModel: { autoHeal: true },
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Switch', label: 'Auto-restart unhealthy allocations', value: { '@path': '/autoHeal' } },
        ],
      },
    },
  },
  {
    name: 'ChoicePicker',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<fieldset> radios / checkboxes / chips',
    desc: 'Single or multi-select picker supporting radio groups, checkboxes, toggleable chips, and live filtering.',
    props: [
      { name: 'options', type: 'Array<{ label: DynamicString, value: string }>', required: true, desc: 'Selectable options.' },
      { name: 'value', type: 'DynamicStringList', required: true, desc: 'Two-way bound string[] `@path`.' },
      { name: 'variant', type: 'mutuallyExclusive | multipleSelection', required: false, desc: 'Single vs multi selection.' },
      { name: 'displayStyle / filterable', type: 'checkbox | chips / boolean', required: false, desc: 'Visual mode and search filter.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-choicepicker',
        dataModel: { regions: ['ap-south-1'] },
        components: [
          {
            id: 'root',
            component: 'ChoicePicker',
            label: 'Target deployment regions',
            variant: 'multipleSelection',
            displayStyle: 'chips',
            filterable: true,
            value: { '@path': '/regions' },
            options: [
              { label: 'ap-south-1 (Mumbai)', value: 'ap-south-1' },
              { label: 'us-east-1 (Virginia)', value: 'us-east-1' },
              { label: 'eu-central-1 (Frankfurt)', value: 'eu-central-1' },
              { label: 'ap-northeast-1 (Tokyo)', value: 'ap-northeast-1' },
            ],
          },
        ],
      },
    },
  },
  {
    name: 'Slider',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<input type="range"> + <output>',
    desc: 'Numeric range slider synced with a live monospace <output> readout.',
    props: [
      { name: 'value', type: 'DynamicNumber', required: true, desc: 'Two-way bound numeric `@path`.' },
      { name: 'min / max / steps', type: 'number', required: false, desc: 'Range bounds and step count.' },
      { name: 'label', type: 'DynamicString', required: false, desc: 'Slider label.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-slider',
        dataModel: { replicas: 6 },
        components: [
          { id: 'root', component: 'Slider', label: 'Worker Replicas', min: 1, max: 16, steps: 15, value: { '@path': '/replicas' } },
        ],
      },
    },
  },
  {
    name: 'DateTimeInput',
    category: 'Inputs',
    catalog: 'basic',
    htmlTag: '<input type="date|time|datetime-local">',
    desc: 'Native browser date, time, or datetime-local picker bound to an ISO string.',
    props: [
      { name: 'value', type: 'DynamicString', required: true, desc: 'Two-way bound date/time string `@path`.' },
      { name: 'enableDate / enableTime', type: 'boolean', required: false, desc: 'Chooses date, time, or datetime-local.' },
      { name: 'min / max', type: 'string', required: false, desc: 'Optional ISO bounds.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-datetime',
        dataModel: { window: '2026-12-01' },
        components: [
          { id: 'root', component: 'DateTimeInput', label: 'Maintenance window date', enableDate: true, value: { '@path': '/window' } },
        ],
      },
    },
  },

  /* ==================== DATA DISPLAY (4) ==================== */
  {
    name: 'Table',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<div class="table"><table>',
    desc: 'Semantic Oat data table reactively bound to an array path in the surface data model.',
    props: [
      { name: 'columns', type: 'Array<{ key: string, label: DynamicString }>', required: true, desc: 'Column headers and row object keys.' },
      { name: 'rows', type: 'DynamicValue<Record[]>', required: true, desc: 'Bound array of row records.' },
      { name: 'caption', type: 'DynamicString', required: false, desc: 'Optional accessible table caption.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-table',
        dataModel: {
          services: [
            { name: 'api-gateway', region: 'ap-south-1', p99: '12ms', status: 'healthy' },
            { name: 'worker-pool', region: 'ap-south-1', p99: '44ms', status: 'healthy' },
            { name: 'clickhouse', region: 'eu-central-1', p99: '81ms', status: 'healthy' },
          ],
        },
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Table',
            caption: 'Production Services',
            columns: [
              { key: 'name', label: 'Service' },
              { key: 'region', label: 'Region' },
              { key: 'p99', label: 'p99 Latency' },
              { key: 'status', label: 'Status' },
            ],
            rows: { '@path': '/services' },
          },
        ],
      },
    },
  },
  {
    name: 'Badge',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<span class="badge">',
    desc: 'Compact Oat status pill supporting primary, secondary, success, warning, danger, and outline variants.',
    props: [
      { name: 'text', type: 'DynamicString', required: true, desc: 'Pill text.' },
      { name: 'variant', type: 'primary | secondary | success | warning | danger', required: false, desc: 'Semantic color.' },
      { name: 'outline', type: 'boolean', required: false, desc: 'Bordered transparent variant.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-badge',
        components: [
          { id: 'root', component: 'Row', children: ['b1', 'b2', 'b3', 'b4', 'b5'] },
          { id: 'b1', '@catalogId': 'oat.ink:extended', component: 'Badge', text: 'Default' },
          { id: 'b2', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'secondary', text: 'Secondary' },
          { id: 'b3', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: 'Healthy' },
          { id: 'b4', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'warning', text: 'Degraded' },
          { id: 'b5', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'danger', text: 'Critical' },
        ],
      },
    },
  },
  {
    name: 'Progress',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<progress>',
    desc: 'Native HTML <progress> bar styled by Oat progress.css (indeterminate when value is omitted).',
    props: [
      { name: 'value', type: 'DynamicNumber', required: false, desc: 'Current value; omit for indeterminate.' },
      { name: 'max', type: 'number', required: false, desc: 'Maximum value (default 100).' },
      { name: 'label', type: 'DynamicString', required: false, desc: 'Optional descriptive label.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-progress',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Progress', label: 'Nightly Restic Backup (74%)', value: 74, max: 100 },
        ],
      },
    },
  },
  {
    name: 'Meter',
    category: 'Data Display',
    catalog: 'oat',
    htmlTag: '<meter>',
    desc: 'Native HTML <meter> automatically shifting green/amber/red via optimum, low, and high thresholds.',
    props: [
      { name: 'value', type: 'DynamicNumber', required: true, desc: 'Measured value.' },
      { name: 'min / max / low / high / optimum', type: 'number', required: false, desc: 'Semantic threshold bounds.' },
      { name: 'label', type: 'DynamicString', required: false, desc: 'Optional descriptive label.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-meter',
        components: [
          { id: 'root', component: 'Column', children: ['m1', 'm2'] },
          { id: 'm1', '@catalogId': 'oat.ink:extended', component: 'Meter', label: 'CPU Headroom (Optimal — 32%)', value: 0.32, min: 0, max: 1, low: 0.5, high: 0.8, optimum: 0.2 },
          { id: 'm2', '@catalogId': 'oat.ink:extended', component: 'Meter', label: 'Disk Pressure (Warning — 72%)', value: 0.72, min: 0, max: 1, low: 0.5, high: 0.85, optimum: 0.2 },
        ],
      },
    },
  },

  /* ==================== FEEDBACK (3) ==================== */
  {
    name: 'Alert',
    category: 'Feedback',
    catalog: 'oat',
    htmlTag: '<div role="alert" data-variant>',
    desc: 'Oat semantic callout banner with left accent bar for info, success, warning, and danger notices.',
    props: [
      { name: 'message', type: 'DynamicString', required: true, desc: 'Alert body text.' },
      { name: 'title', type: 'DynamicString', required: false, desc: 'Optional bold heading.' },
      { name: 'variant', type: 'info | success | warning | danger', required: false, desc: 'Visual severity.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-alert',
        components: [
          { id: 'root', component: 'Column', children: ['a1', 'a2', 'a3'] },
          { id: 'a1', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'success', title: 'Backup complete', message: '4.2 GB synced to S3 in 11s.' },
          { id: 'a2', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'warning', title: 'High memory watermark', message: 'Redis node-02 reached 82% RAM.' },
          { id: 'a3', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'danger', title: 'Deployment paused', message: 'Canary error rate exceeded 2% threshold.' },
        ],
      },
    },
  },
  {
    name: 'Accordion',
    category: 'Feedback',
    catalog: 'oat',
    htmlTag: '<details><summary>',
    desc: 'Zero-JS native HTML <details>/<summary> accordion animated smoothly by Oat accordion.css.',
    props: [
      { name: 'items', type: 'Array<{ title: DynamicString, child: ComponentId, open?: boolean }>', required: true, desc: 'Collapsible panels.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-accordion',
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Accordion',
            items: [
              { title: 'Why Light DOM instead of Shadow DOM?', child: 'a1', open: true },
              { title: 'Does it work without a build step?', child: 'a2' },
            ],
          },
          { id: 'a1', component: 'Text', text: 'Oat styles semantic tags globally via CSS `@layer` rules. Light DOM inherits your app theme and `data-theme="dark"` automatically.' },
          { id: 'a2', component: 'Text', text: 'Yes — load `oat.min.css`, `oat-a2ui.min.css`, and `oat-a2ui.min.js` directly via `<script type="module">`.' },
        ],
      },
    },
  },
  {
    name: 'Skeleton',
    category: 'Feedback',
    catalog: 'oat',
    htmlTag: '<div role="status" class="skeleton">',
    desc: 'Smooth Oat CSS shimmer placeholder used standalone or automatically for pending streaming slots.',
    props: [
      { name: 'lines', type: 'number', required: false, desc: 'Number of stacked shimmer bars (default 1).' },
      { name: 'width / height', type: 'string', required: false, desc: 'Optional CSS dimensions.' },
    ],
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'doc-skeleton',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Skeleton', lines: 3, height: '16px' },
        ],
      },
    },
  },
];

export const START_SNIPPETS = {
  agent: {
    title: 'setup-oat-a2ui.md (Copy into Claude Code, Codex, Antigravity, or Cursor)',
    code: `Add generative UI to this app with A2UI 1.0 and oat-a2ui, so my agent answers with interactive, zero-bloat semantic HTML styled by Oat UI (oat.ink).

1. Install Oat UI and oat-a2ui (zero runtime dependencies):
   npm install @knadh/oat oat-a2ui

2. Include Oat CSS/JS and the thin oat-a2ui stylesheet in the page:
   <link rel="stylesheet" href="node_modules/@knadh/oat/oat.min.css" />
   <link rel="stylesheet" href="node_modules/oat-a2ui/src/styles/oat-a2ui.css" />
   <script src="node_modules/@knadh/oat/oat.min.js" defer></script>

3. Register the Web Components once at startup:
   import { defineOatA2UI, createActionPoster } from 'oat-a2ui';
   defineOatA2UI(); // registers <ot-a2ui-surface> and <ot-a2ui-inspector>

4. Mount a surface where the agent responds and wire actions back to your agent endpoint:
   <ot-a2ui-surface id="agent-ui" src="/api/agent/stream"></ot-a2ui-surface>
   createActionPoster(document.querySelector('#agent-ui').host, '/api/agent/action');

5. To expose custom app components safely, compose a catalog with createCatalog({ id, extends: [basicCatalog, oatCatalog], components, overrides }) and export its A2UI 1.0 schema with exportA2UICatalog(catalog) for your agent prompt or SkillGenerator.

Reference catalog (live A2UI 1.0 JSON Schema):
https://mr-karan.github.io/oat-a2ui/catalog.json`,
  },
  html: {
    title: 'index.html (Zero build step)',
    code: `<!doctype html>
<html lang="en">
<head>
  <link rel="stylesheet" href="https://unpkg.com/@knadh/oat/oat.min.css" />
  <link rel="stylesheet" href="https://mr-karan.github.io/oat-a2ui/assets/oat-a2ui.min.css" />
  <script src="https://unpkg.com/@knadh/oat/oat.min.js" defer></script>
</head>
<body>
  <main class="container">
    <ot-a2ui-surface id="ui" src="/api/agent/stream"></ot-a2ui-surface>
  </main>

  <script type="module">
    import { defineOatA2UI } from 'https://mr-karan.github.io/oat-a2ui/assets/oat-a2ui.min.js';
    defineOatA2UI();

    document.querySelector('#ui').addEventListener('a2ui-action', (e) => {
      console.log('User action:', e.detail);
    });
  </script>
</body>
</html>`,
  },
  ts: {
    title: 'agent-ui.ts (Programmatic Host + Custom Catalog + SSE/WS)',
    code: `import {
  createOatA2UIHost,
  createCatalog,
  basicCatalog,
  oatCatalog,
  exportA2UICatalog,
  connectSSE,
  createActionPoster,
} from 'oat-a2ui';

// Compose Basic + Oat Extended + your own domain components
const appCatalog = createCatalog({
  id: 'myapp.dev:genui@1',
  extends: [basicCatalog, oatCatalog],
  components: {
    // Register custom Light-DOM Oat components here
  },
});

const host = createOatA2UIHost({
  target: document.querySelector('#agent-root')!,
  catalogs: [appCatalog],
});

// Stream agent_to_renderer messages & POST renderer_to_agent actions back
const sse = connectSSE(host, '/api/agent/stream');
const stopPosting = createActionPoster(host, '/api/agent/action');

// Export A2UI v1.0 catalog.json for LLM system prompts / SkillGenerator
const catalogJson = exportA2UICatalog(appCatalog);`,
  },
};
