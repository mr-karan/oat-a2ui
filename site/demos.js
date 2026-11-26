/**
 * Real A2UI v1.0 payloads for the Playground scenarios and Component Gallery.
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

export const GALLERY_ITEMS = [
  {
    name: 'Text',
    group: 'basic',
    desc: 'Headings, body, captions, and safe zero-innerHTML Markdown.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-text',
        components: [
          { id: 'root', component: 'Text', text: '#### Semantic Markdown\nRenders **bold**, *italic*, and `inline code` with zero `innerHTML`.' },
        ],
      },
    },
  },
  {
    name: 'Button',
    group: 'basic',
    desc: 'Primary, secondary, danger, outline, icon, copy, and action dispatch.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-button',
        components: [
          { id: 'root', component: 'Row', children: ['b1', 'b2', 'b3'] },
          { id: 'b1', component: 'Button', variant: 'primary', label: 'Deploy', icon: 'bolt', action: { event: { name: 'deploy' } } },
          { id: 'b2', component: 'Button', variant: 'secondary', label: 'Copy ID', icon: 'copy', copy: 'deploy-42', action: {} },
          { id: 'b3', component: 'Button', variant: 'danger', label: 'Delete', icon: 'trash', action: { event: { name: 'delete' } } },
        ],
      },
    },
  },
  {
    name: 'TextField',
    group: 'basic',
    desc: 'Two-way JSON-Pointer binding with live CheckRule -> aria-invalid.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-tf',
        dataModel: { email: 'not-an-email' },
        components: [
          {
            id: 'root',
            component: 'TextField',
            label: 'Work email (try fixing it!)',
            value: { '@path': '/email' },
            checks: [{ '@call': 'email', args: { value: { '@path': '/email' } } }],
          },
        ],
      },
    },
  },
  {
    name: 'CheckBox',
    group: 'basic',
    desc: 'Oat semantic <label><input type="checkbox"> bound to boolean path.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-cb',
        dataModel: { agree: true },
        components: [
          { id: 'root', component: 'CheckBox', label: 'Enable zero-downtime rolling deploys', value: { '@path': '/agree' } },
        ],
      },
    },
  },
  {
    name: 'ChoicePicker',
    group: 'basic',
    desc: 'Radio, checkbox, or filterable chip selections.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-cp',
        dataModel: { regions: ['ap-south-1'] },
        components: [
          {
            id: 'root',
            component: 'ChoicePicker',
            label: 'Regions',
            variant: 'multipleSelection',
            displayStyle: 'chips',
            filterable: true,
            value: { '@path': '/regions' },
            options: [
              { label: 'ap-south-1 (Mumbai)', value: 'ap-south-1' },
              { label: 'us-east-1 (Virginia)', value: 'us-east-1' },
              { label: 'eu-central-1 (Frankfurt)', value: 'eu-central-1' },
            ],
          },
        ],
      },
    },
  },
  {
    name: 'Slider',
    group: 'basic',
    desc: 'Native range slider paired with a live <output> readout.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-slider',
        dataModel: { replicas: 4 },
        components: [
          { id: 'root', component: 'Slider', label: 'Worker Replicas', min: 1, max: 16, steps: 15, value: { '@path': '/replicas' } },
        ],
      },
    },
  },
  {
    name: 'DateTimeInput',
    group: 'basic',
    desc: 'Native date, time, or datetime-local input.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-dt',
        dataModel: { window: '2026-12-01' },
        components: [
          { id: 'root', component: 'DateTimeInput', label: 'Maintenance date', enableDate: true, value: { '@path': '/window' } },
        ],
      },
    },
  },
  {
    name: 'Tabs',
    group: 'basic',
    desc: 'Oat <ot-tabs> with ARIA roles and arrow-key navigation.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-tabs',
        components: [
          { id: 'root', component: 'Tabs', tabs: [{ title: 'Logs', child: 't1' }, { title: 'Metrics', child: 't2' }] },
          { id: 't1', component: 'Text', text: '`200 OK` GET /v1/health (2.1ms)' },
          { id: 't2', component: 'Text', text: 'p50: **1.8ms** · p99: **9.4ms**' },
        ],
      },
    },
  },
  {
    name: 'Modal',
    group: 'basic',
    desc: 'Native <dialog> modal with Oat @starting-style animation.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-modal',
        components: [
          { id: 'root', component: 'Modal', trigger: 'trig', content: 'body' },
          { id: 'trig', component: 'Button', variant: 'secondary', label: 'Open Oat <dialog>', action: {} },
          { id: 'body', component: 'Text', text: '#### Native HTML Dialog\nZero JavaScript modal libraries required — press **Esc** or Close.' },
        ],
      },
    },
  },
  {
    name: 'Card + Row + Column + Divider',
    group: 'basic',
    desc: 'Composable flex layouts with child weight and <hr> dividers.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-layout',
        components: [
          { id: 'root', component: 'Card', child: 'col' },
          { id: 'col', component: 'Column', children: ['r1', 'div', 'cap'] },
          { id: 'r1', component: 'Row', justify: 'spaceBetween', align: 'center', children: ['ic', 'txt'] },
          { id: 'ic', component: 'Icon', name: 'shield' },
          { id: 'txt', component: 'Text', text: '**TLS Certificate Valid**', weight: 1 },
          { id: 'div', component: 'Divider' },
          { id: 'cap', component: 'Text', variant: 'caption', text: 'Expires in 84 days · Let’s Encrypt' },
        ],
      },
    },
  },
  {
    name: 'List (Data Template)',
    group: 'basic',
    desc: 'Keyed ChildList template bound to an array path with relative bindings.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-list',
        dataModel: { items: [{ id: '1', name: 'Redis cache warmed' }, { id: '2', name: 'Postgres WAL archived' }] },
        components: [
          { id: 'root', component: 'List', children: { componentId: 'item-txt', path: '/items' } },
          { id: 'item-txt', component: 'Text', text: { '@call': 'formatString', args: { value: '• ${name}' } } },
        ],
      },
    },
  },
  {
    name: 'Image / Video / AudioPlayer / Icon',
    group: 'basic',
    desc: 'Protocol-sanitized media elements + built-in crisp SVG icons.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-media',
        components: [
          { id: 'root', component: 'Row', align: 'center', children: ['i1', 'i2', 'i3', 'i4', 'lbl'] },
          { id: 'i1', component: 'Icon', name: 'check' },
          { id: 'i2', component: 'Icon', name: 'flight' },
          { id: 'i3', component: 'Icon', name: 'bolt' },
          { id: 'i4', component: 'Icon', name: 'shield' },
          { id: 'lbl', component: 'Text', variant: 'caption', text: 'Inline SVG icons + sanitized media tags' },
        ],
      },
    },
  },
  {
    name: 'Alert',
    group: 'oat',
    desc: 'Oat [role="alert"][data-variant] callout banner.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-alert',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Alert', variant: 'success', title: 'Backup complete', message: '4.2 GB synced to S3 in 11s.' },
        ],
      },
    },
  },
  {
    name: 'Accordion',
    group: 'oat',
    desc: 'Zero-JS native <details><summary> accordion styled by Oat.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-acc',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Accordion', items: [{ title: 'Why Light DOM?', child: 'a1', open: true }, { title: 'Bundle size?', child: 'a2' }] },
          { id: 'a1', component: 'Text', text: 'Oat styles semantic elements globally via CSS layers — Light DOM inherits everything automatically.' },
          { id: 'a2', component: 'Text', text: 'Under 12 KB gzipped with zero runtime dependencies.' },
        ],
      },
    },
  },
  {
    name: 'Badge & Switch',
    group: 'oat',
    desc: 'Oat status pills (.badge) and native role="switch" toggles.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-badge-sw',
        dataModel: { dark: true },
        components: [
          { id: 'root', component: 'Column', children: ['badges', 'sw'] },
          { id: 'badges', component: 'Row', children: ['b1', 'b2', 'b3'] },
          { id: 'b1', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'success', text: 'Healthy' },
          { id: 'b2', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'warning', text: 'Degraded' },
          { id: 'b3', '@catalogId': 'oat.ink:extended', component: 'Badge', variant: 'danger', text: 'Offline' },
          { id: 'sw', '@catalogId': 'oat.ink:extended', component: 'Switch', label: 'Enable canary alerts', value: { '@path': '/dark' } },
        ],
      },
    },
  },
  {
    name: 'Progress & Meter',
    group: 'oat',
    desc: 'Native <progress> and semantic optimum/warning/danger <meter>.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-pm',
        components: [
          { id: 'root', component: 'Column', children: ['p', 'm'] },
          { id: 'p', '@catalogId': 'oat.ink:extended', component: 'Progress', label: 'Index rebuild (68%)', value: 68, max: 100 },
          { id: 'm', '@catalogId': 'oat.ink:extended', component: 'Meter', label: 'Disk pressure', value: 0.72, min: 0, max: 1, low: 0.5, high: 0.85, optimum: 0.2 },
        ],
      },
    },
  },
  {
    name: 'Table',
    group: 'oat',
    desc: 'Semantic Oat <table> bound directly to a dataModel array path.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-table',
        dataModel: {
          rows: [
            { pkg: 'oat-a2ui', gz: '~10 KB', deps: 0 },
            { pkg: '@knadh/oat', gz: '~8 KB', deps: 0 },
          ],
        },
        components: [
          {
            id: 'root',
            '@catalogId': 'oat.ink:extended',
            component: 'Table',
            columns: [
              { key: 'pkg', label: 'Package' },
              { key: 'gz', label: 'Size (gzip)' },
              { key: 'deps', label: 'Deps' },
            ],
            rows: { '@path': '/rows' },
          },
        ],
      },
    },
  },
  {
    name: 'Grid, Dropdown & Skeleton',
    group: 'oat',
    desc: 'Oat 12-col .row/.col-* grid, <ot-dropdown> popover menu, and .skeleton.',
    payload: {
      version: '1.0',
      createSurface: {
        surfaceId: 'gal-gds',
        components: [
          { id: 'root', '@catalogId': 'oat.ink:extended', component: 'Grid', spans: [6, 6], children: ['dd', 'sk'] },
          {
            id: 'dd',
            '@catalogId': 'oat.ink:extended',
            component: 'Dropdown',
            label: 'Actions ▾',
            items: [
              { label: 'Export JSON', action: { event: { name: 'export' } } },
              { label: 'Purge Cache', action: { event: { name: 'purge' } } },
            ],
          },
          { id: 'sk', '@catalogId': 'oat.ink:extended', component: 'Skeleton', lines: 2, height: '14px' },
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
