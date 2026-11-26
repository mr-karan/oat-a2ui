/**
 * Oat UI (oat.ink) Extended A2UI v1.0 Catalog (`oat.ink:extended`).
 * Provides 10 native Oat UI semantic components + `toast` (`oat:toast`) renderer function.
 * Zero `innerHTML`: uses `document.createElement` and `textContent` strictly.
 */

import {
  OAT_CATALOG_ID,
  isChildTemplate,
  type Action,
  type ChildList,
  type DynamicBoolean,
  type DynamicNumber,
  type DynamicString,
  type DynamicValue,
  type EvalScope,
  type FunctionHandler,
} from '../../core/types.js';
import { coerceDynamicBoolean } from '../../core/functions.js';
import { resolvePointerPath } from '../../core/pointer.js';
import {
  createCatalog,
  type ComponentSchemaDescriptor,
  type ExtendedCatalog,
} from '../../core/catalog.js';
import type { DomComponentRenderer } from '../../dom/types.js';

let uidSeq = 0;
function uid(prefix: string): string {
  return `${prefix}-${++uidSeq}`;
}

/* ============================================================================
 * 1. Alert -> <div role="alert" data-variant="...">
 * ========================================================================== */

const renderAlert: DomComponentRenderer = (node, ctx) => {
  const el = ctx.doc.createElement('div');
  el.setAttribute('role', 'alert');

  if (node.variant !== undefined) {
    ctx.bindDynamic<string>(node.variant as DynamicString, (val) => {
      el.dataset.variant = typeof val === 'string' && val.length > 0 ? val : 'info';
    });
  } else {
    el.dataset.variant = 'info';
  }

  const content = ctx.doc.createElement('div');
  content.className = 'ot-a2ui-alert-content';

  if (node.title !== undefined) {
    const titleEl = ctx.doc.createElement('strong');
    ctx.bindDynamic<string>(node.title as DynamicString, (val) => {
      const text = val !== undefined && val !== null ? String(val) : '';
      titleEl.textContent = text;
      titleEl.hidden = text.length === 0;
    });
    content.appendChild(titleEl);
  }

  const msgEl = ctx.doc.createElement('div');
  ctx.bindDynamic<string>(node.message as DynamicString, (val) => {
    msgEl.textContent = val !== undefined && val !== null ? String(val) : '';
  });
  content.appendChild(msgEl);

  el.appendChild(content);
  return el;
};

/* ============================================================================
 * 2. Accordion -> native Oat <details><summary>...</summary>...</details>
 * ========================================================================== */

interface AccordionItemDef {
  readonly title: DynamicString;
  readonly child: string;
  readonly open?: DynamicBoolean | boolean;
}

const renderAccordion: DomComponentRenderer = (node, ctx) => {
  const container = ctx.doc.createElement('div');
  container.className = 'ot-a2ui-accordion';

  const items = Array.isArray(node.items) ? (node.items as AccordionItemDef[]) : [];

  for (const item of items) {
    const details = ctx.doc.createElement('details');

    if (item.open !== undefined) {
      ctx.bindDynamic<boolean>(item.open as DynamicBoolean, (val) => {
        details.open = coerceDynamicBoolean(val);
      });
    }

    const summary = ctx.doc.createElement('summary');
    ctx.bindDynamic<string>(item.title, (val) => {
      summary.textContent = val !== undefined && val !== null ? String(val) : '';
    });

    const body = ctx.doc.createElement('div');
    if (typeof item.child === 'string') {
      body.appendChild(ctx.renderChild(item.child));
    }

    details.appendChild(summary);
    details.appendChild(body);
    container.appendChild(details);
  }

  return container;
};

/* ============================================================================
 * 3. Badge -> <span class="badge">
 * ========================================================================== */

const renderBadge: DomComponentRenderer = (node, ctx) => {
  const span = ctx.doc.createElement('span');
  span.className = 'badge';

  ctx.bindDynamic<string>(node.text as DynamicString, (val) => {
    span.textContent = val !== undefined && val !== null ? String(val) : '';
  });

  if (node.variant !== undefined) {
    ctx.bindDynamic<string>(node.variant as DynamicString, (val) => {
      if (typeof val === 'string' && val.length > 0) {
        span.dataset.variant = val;
      } else {
        delete span.dataset.variant;
      }
    });
  }

  if (node.outline !== undefined) {
    ctx.bindDynamic<boolean>(node.outline as DynamicBoolean, (val) => {
      span.classList.toggle('outline', coerceDynamicBoolean(val));
    });
  }

  return span;
};

/* ============================================================================
 * 4. Switch -> <label><input type="checkbox" role="switch"><span>...</span></label>
 * ========================================================================== */

const renderSwitch: DomComponentRenderer = (node, ctx) => {
  const field = ctx.doc.createElement('div');
  field.className = 'ot-a2ui-field';

  const labelEl = ctx.doc.createElement('label');
  const input = ctx.doc.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');

  const span = ctx.doc.createElement('span');
  ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
    span.textContent = val !== undefined && val !== null ? String(val) : '';
  });

  ctx.bindDynamic<boolean>(node.value as DynamicBoolean, (val) => {
    const checked = coerceDynamicBoolean(val);
    if (input.checked !== checked) input.checked = checked;
  });

  if (node.disabled !== undefined) {
    ctx.bindDynamic<boolean>(node.disabled as DynamicBoolean, (val) => {
      input.disabled = coerceDynamicBoolean(val);
    });
  }

  const errEl = ctx.doc.createElement('small');
  errEl.className = 'ot-a2ui-field-error';
  errEl.setAttribute('role', 'alert');
  const runChecks = ctx.bindChecks(input, errEl, node.checks);

  const onChange = () => {
    ctx.writeData(node.value, input.checked);
    runChecks();
  };
  input.addEventListener('change', onChange);
  ctx.onDispose(() => input.removeEventListener('change', onChange));

  labelEl.appendChild(input);
  labelEl.appendChild(span);
  field.appendChild(labelEl);
  field.appendChild(errEl);
  return field;
};

/* ============================================================================
 * 5. Progress -> native <progress>
 * ========================================================================== */

const renderProgress: DomComponentRenderer = (node, ctx) => {
  const progress = ctx.doc.createElement('progress');
  const max =
    typeof node.max === 'number' && Number.isFinite(node.max) && node.max > 0 ? node.max : 100;
  progress.max = max;

  if (node.value !== undefined) {
    ctx.bindDynamic<number>(node.value as DynamicNumber, (val) => {
      if (typeof val === 'number' && Number.isFinite(val)) {
        progress.value = Math.max(0, Math.min(max, val));
      } else {
        progress.removeAttribute('value');
      }
    });
  }

  if (node.label !== undefined) {
    const field = ctx.doc.createElement('div');
    field.className = 'ot-a2ui-field';
    const progressId = uid('ot-a2ui-progress');
    progress.id = progressId;

    const labelEl = ctx.doc.createElement('label');
    labelEl.htmlFor = progressId;
    ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
      labelEl.textContent = val !== undefined && val !== null ? String(val) : '';
    });

    field.appendChild(labelEl);
    field.appendChild(progress);
    return field;
  }

  return progress;
};

/* ============================================================================
 * 6. Meter -> native <meter>
 * ========================================================================== */

const renderMeter: DomComponentRenderer = (node, ctx) => {
  const meter = ctx.doc.createElement('meter');
  const min = typeof node.min === 'number' && Number.isFinite(node.min) ? node.min : 0;
  const max = typeof node.max === 'number' && Number.isFinite(node.max) ? node.max : 100;
  meter.min = min;
  meter.max = max;

  if (typeof node.low === 'number' && Number.isFinite(node.low)) {
    meter.low = node.low;
  }
  if (typeof node.high === 'number' && Number.isFinite(node.high)) {
    meter.high = node.high;
  }
  if (typeof node.optimum === 'number' && Number.isFinite(node.optimum)) {
    meter.optimum = node.optimum;
  }

  ctx.bindDynamic<number>(node.value as DynamicNumber, (val) => {
    const num = typeof val === 'number' && Number.isFinite(val) ? val : min;
    meter.value = Math.max(min, Math.min(max, num));
  });

  if (node.label !== undefined) {
    const field = ctx.doc.createElement('div');
    field.className = 'ot-a2ui-field';
    const meterId = uid('ot-a2ui-meter');
    meter.id = meterId;

    const labelEl = ctx.doc.createElement('label');
    labelEl.htmlFor = meterId;
    ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
      labelEl.textContent = val !== undefined && val !== null ? String(val) : '';
    });

    field.appendChild(labelEl);
    field.appendChild(meter);
    return field;
  }

  return meter;
};

/* ============================================================================
 * 7. Table -> semantic Oat <table><thead><tbody> with reactive rows
 * ========================================================================== */

interface TableColumnDef {
  readonly key: string;
  readonly label: DynamicString;
}

function formatCellValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const renderTable: DomComponentRenderer = (node, ctx) => {
  const wrap = ctx.doc.createElement('div');
  wrap.className = 'table';

  const table = ctx.doc.createElement('table');

  if (node.caption !== undefined) {
    const caption = ctx.doc.createElement('caption');
    ctx.bindDynamic<string>(node.caption as DynamicString, (val) => {
      caption.textContent = val !== undefined && val !== null ? String(val) : '';
    });
    table.appendChild(caption);
  }

  const columns = Array.isArray(node.columns) ? (node.columns as TableColumnDef[]) : [];

  const thead = ctx.doc.createElement('thead');
  const headRow = ctx.doc.createElement('tr');
  for (const col of columns) {
    const th = ctx.doc.createElement('th');
    th.scope = 'col';
    ctx.bindDynamic<string>(col.label, (val) => {
      th.textContent = val !== undefined && val !== null ? String(val) : col.key;
    });
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = ctx.doc.createElement('tbody');
  table.appendChild(tbody);

  ctx.bindDynamic<Array<Record<string, unknown>>>(
    node.rows as DynamicValue<Array<Record<string, unknown>>>,
    (rowsVal) => {
      tbody.textContent = '';
      const rows = Array.isArray(rowsVal) ? rowsVal : [];
      for (const rowData of rows) {
        const tr = ctx.doc.createElement('tr');
        const record =
          rowData && typeof rowData === 'object' ? (rowData as Record<string, unknown>) : null;
        for (const col of columns) {
          const td = ctx.doc.createElement('td');
          const cellVal =
            record && Object.prototype.hasOwnProperty.call(record, col.key)
              ? record[col.key]
              : undefined;
          td.textContent = formatCellValue(cellVal);
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
    },
  );

  wrap.appendChild(table);
  return wrap;
};

/* ============================================================================
 * 8. Grid -> Oat .row with .col-* wrappers
 * ========================================================================== */

const renderGrid: DomComponentRenderer = (node, ctx) => {
  const row = ctx.doc.createElement('div');
  row.className = 'row';

  const cols =
    typeof node.columns === 'number' && Number.isFinite(node.columns) && node.columns > 0
      ? Math.floor(node.columns)
      : undefined;

  const spans = Array.isArray(node.spans)
    ? (node.spans as unknown[]).map((s) =>
        typeof s === 'number' && Number.isFinite(s) && s > 0 ? Math.floor(s) : undefined,
      )
    : undefined;

  let defaultSpan = 12;
  if (cols !== undefined) {
    if (spans !== undefined) {
      if (cols !== 12) {
        row.style.setProperty('--grid-cols', String(cols));
      }
    } else if (12 % cols === 0) {
      defaultSpan = 12 / cols;
    } else {
      row.style.setProperty('--grid-cols', String(cols));
      defaultSpan = 1;
    }
  }

  const applyColClass = (colEl: HTMLElement, idx: number) => {
    const span = spans?.[idx] ?? defaultSpan;
    if (span >= 1 && span <= 12) {
      colEl.className = `col-${span}`;
      colEl.style.removeProperty('--span');
    } else {
      colEl.className = 'col';
      colEl.style.setProperty('--span', String(span));
    }
  };

  const children = node.children as ChildList | undefined;
  if (Array.isArray(children)) {
    for (let i = 0; i < children.length; i++) {
      const col = ctx.doc.createElement('div');
      applyColClass(col, i);
      col.appendChild(ctx.renderChild(children[i]));
      row.appendChild(col);
    }
  } else if (isChildTemplate(children)) {
    const listPath = resolvePointerPath(children.path, ctx.scope);
    interface GridTemplateEntry {
      readonly wrapper: HTMLDivElement;
    }
    const entries = new Map<string, GridTemplateEntry>();

    const reconcile = () => {
      const raw = ctx.surface.dataModel.get(listPath);
      const items: Array<{ key: string; itemPath: string; index: number }> = [];

      if (Array.isArray(raw)) {
        for (let i = 0; i < raw.length; i++) {
          const item = raw[i];
          const stableKey =
            item && typeof item === 'object' && 'id' in item && item.id != null
              ? `id:${String((item as { id: unknown }).id)}`
              : `idx:${i}`;
          const itemPath = listPath === '/' ? `/${i}` : `${listPath}/${i}`;
          items.push({ key: stableKey, itemPath, index: i });
        }
      } else if (raw && typeof raw === 'object') {
        let i = 0;
        for (const k of Object.keys(raw as Record<string, unknown>)) {
          const itemPath = listPath === '/' ? `/${k}` : `${listPath}/${k}`;
          items.push({ key: `k:${k}`, itemPath, index: i++ });
        }
      }

      const nextKeys = new Set(items.map((it) => it.key));
      for (const [key, entry] of entries) {
        if (!nextKeys.has(key)) {
          if (entry.wrapper.parentNode === row) {
            row.removeChild(entry.wrapper);
          }
          entries.delete(key);
        }
      }

      for (let i = 0; i < items.length; i++) {
        const item = items[i]!;
        let entry = entries.get(item.key);
        if (!entry) {
          const wrapper = ctx.doc.createElement('div');
          const itemScope: EvalScope = {
            basePath: item.itemPath,
            index: item.index,
          };
          wrapper.appendChild(ctx.renderChild(children.componentId, itemScope));
          entry = { wrapper };
          entries.set(item.key, entry);
        }
        applyColClass(entry.wrapper, i);
        const currentAtPos = row.childNodes[i];
        if (currentAtPos !== entry.wrapper) {
          row.insertBefore(entry.wrapper, currentAtPos ?? null);
        }
      }
    };

    reconcile();
    const unsub = ctx.surface.dataModel.subscribe(listPath, () => reconcile());
    ctx.onDispose(() => {
      unsub();
      entries.clear();
    });
  }

  return row;
};

/* ============================================================================
 * 9. Dropdown -> Oat <ot-dropdown> with popovertarget + <menu popover>
 * ========================================================================== */

interface DropdownItemDef {
  readonly label: DynamicString;
  readonly action: Action;
}

const renderDropdown: DomComponentRenderer = (node, ctx) => {
  const dropdown = ctx.doc.createElement('ot-dropdown');
  const menuId = uid('ot-a2ui-menu');

  const trigger = ctx.doc.createElement('button');
  trigger.type = 'button';
  trigger.setAttribute('popovertarget', menuId);
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');

  ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
    trigger.textContent = val !== undefined && val !== null ? String(val) : '';
  });

  const menu = ctx.doc.createElement('menu');
  menu.id = menuId;
  menu.setAttribute('popover', '');

  const items = Array.isArray(node.items) ? (node.items as DropdownItemDef[]) : [];
  for (const item of items) {
    const itemBtn = ctx.doc.createElement('button');
    itemBtn.type = 'button';
    itemBtn.className = 'ghost';
    itemBtn.setAttribute('role', 'menuitem');

    ctx.bindDynamic<string>(item.label, (val) => {
      itemBtn.textContent = val !== undefined && val !== null ? String(val) : '';
    });

    const onClick = () => {
      const popoverMenu = menu as HTMLElement & { hidePopover?: () => void };
      if (typeof popoverMenu.hidePopover === 'function') {
        try {
          popoverMenu.hidePopover();
        } catch {
          // Ignore if popover is not open or unsupported in headless DOM
        }
      }
      if (item.action) {
        void ctx.executeAction(node.id, item.action);
      }
    };

    itemBtn.addEventListener('click', onClick);
    ctx.onDispose(() => itemBtn.removeEventListener('click', onClick));
    menu.appendChild(itemBtn);
  }

  dropdown.appendChild(trigger);
  dropdown.appendChild(menu);
  return dropdown;
};

/* ============================================================================
 * 10. Skeleton -> Oat <div class="skeleton">
 * ========================================================================== */

const renderSkeleton: DomComponentRenderer = (node, ctx) => {
  const lines =
    typeof node.lines === 'number' && Number.isFinite(node.lines) && node.lines > 1
      ? Math.floor(node.lines)
      : 1;

  const createSkeletonBar = (): HTMLDivElement => {
    const el = ctx.doc.createElement('div');
    el.className = typeof node.height === 'string' ? 'skeleton' : 'skeleton line';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', 'Loading');
    if (typeof node.width === 'string' && node.width.length > 0) {
      el.style.width = node.width;
    }
    if (typeof node.height === 'string' && node.height.length > 0) {
      el.style.height = node.height;
    }
    return el;
  };

  if (lines === 1) {
    return createSkeletonBar();
  }

  const group = ctx.doc.createElement('div');
  group.className = 'ot-a2ui-skeleton-group';
  for (let i = 0; i < lines; i++) {
    group.appendChild(createSkeletonBar());
  }
  return group;
};

/* ============================================================================
 * Oat Renderer Function: toast / oat:toast
 * ========================================================================== */

interface OatToastOptions {
  variant?: string;
  duration?: number;
  placement?: string;
}

interface OatWindowGlobal {
  ot?: {
    toast?: (message: string, title?: string, options?: OatToastOptions) => unknown;
  };
}

const toastFn: FunctionHandler = (args) => {
  const message =
    args.message !== undefined && args.message !== null ? String(args.message) : '';
  const title =
    typeof args.title === 'string' && args.title.length > 0 ? args.title : undefined;
  const variant = typeof args.variant === 'string' ? args.variant : 'info';
  const duration =
    typeof args.duration === 'number' && Number.isFinite(args.duration)
      ? args.duration
      : undefined;
  const placement = typeof args.placement === 'string' ? args.placement : undefined;

  const options: OatToastOptions = {
    variant,
    ...(duration !== undefined ? { duration } : {}),
    ...(placement !== undefined ? { placement } : {}),
  };

  const win =
    typeof globalThis.window !== 'undefined'
      ? (globalThis.window as Window & OatWindowGlobal)
      : undefined;

  if (win?.ot?.toast) {
    return win.ot.toast(message, title, options);
  }

  const detail = {
    message,
    ...(title !== undefined ? { title } : {}),
    variant,
    ...(duration !== undefined ? { duration } : {}),
    ...(placement !== undefined ? { placement } : {}),
  };

  if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    win.dispatchEvent(new CustomEvent('oat-a2ui-toast', { detail }));
  }

  return detail;
};

/* ============================================================================
 * Exported Oat Extended Catalog + Schema Descriptors
 * ========================================================================== */

const oatSchemas: Record<string, ComponentSchemaDescriptor> = {
  Alert: {
    description: 'Oat semantic alert banner (<div role="alert" data-variant="...">) with optional title and message.',
    properties: {
      title: { description: 'Optional alert heading text (DynamicString).' },
      message: { description: 'Alert body message text (DynamicString).' },
      variant: {
        type: 'string',
        enum: ['info', 'success', 'warning', 'danger', 'error'],
        description: 'Visual severity variant.',
      },
    },
    required: ['message'],
  },
  Accordion: {
    description: 'Oat native <details>/<summary> accordion group.',
    properties: {
      items: {
        type: 'array',
        description: 'Accordion sections with title, child ComponentId, and optional open flag.',
        items: {
          type: 'object',
          properties: {
            title: { description: 'Summary heading text (DynamicString).' },
            child: { type: 'string', description: 'Child ComponentId for the section body.' },
            open: { type: 'boolean', description: 'Whether the section starts expanded.' },
          },
          required: ['title', 'child'],
        },
      },
    },
    required: ['items'],
  },
  Badge: {
    description: 'Oat pill badge (<span class="badge">) with semantic variants and outline mode.',
    properties: {
      text: { description: 'Badge label text (DynamicString).' },
      variant: {
        type: 'string',
        enum: ['primary', 'secondary', 'success', 'warning', 'danger'],
        description: 'Badge color variant.',
      },
      outline: { type: 'boolean', description: 'Render with outline border style.' },
    },
    required: ['text'],
  },
  Switch: {
    description: 'Two-way bound Oat toggle switch (<label><input type="checkbox" role="switch"><span>...</span></label>) with CheckRule validation.',
    properties: {
      label: { description: 'Switch label text (DynamicString).' },
      value: { description: 'Two-way bound boolean value (DynamicBoolean).' },
    },
    required: ['label', 'value'],
  },
  Progress: {
    description: 'Native Oat-styled <progress> bar supporting determinate and indeterminate states.',
    properties: {
      value: { description: 'Current progress value (DynamicNumber). Omit for indeterminate.' },
      max: { type: 'number', description: 'Maximum progress value (defaults to 100).' },
      label: { description: 'Optional accessible label above the progress bar (DynamicString).' },
    },
  },
  Meter: {
    description: 'Native Oat-styled <meter> gauge with min, max, low, high, and optimum thresholds.',
    properties: {
      value: { description: 'Current gauge value (DynamicNumber).' },
      min: { type: 'number', description: 'Minimum range bound (defaults to 0).' },
      max: { type: 'number', description: 'Maximum range bound (defaults to 100).' },
      low: { type: 'number', description: 'Low threshold for sub-optimum styling.' },
      high: { type: 'number', description: 'High threshold for sub-optimum styling.' },
      optimum: { type: 'number', description: 'Optimum value inside [min, max].' },
      label: { description: 'Optional accessible label above the meter (DynamicString).' },
    },
    required: ['value'],
  },
  Table: {
    description: 'Semantic Oat <table> with <thead>, reactive <tbody>, and optional <caption>.',
    properties: {
      columns: {
        type: 'array',
        description: 'Column definitions mapping row keys to header labels.',
        items: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'Property key on each row object.' },
            label: { description: 'Column header text (DynamicString).' },
          },
          required: ['key', 'label'],
        },
      },
      rows: { description: 'Array of row objects or @path binding to row records.' },
      caption: { description: 'Optional table caption (DynamicString).' },
    },
    required: ['columns', 'rows'],
  },
  Grid: {
    description: 'Oat CSS Grid .row layout wrapping children in responsive .col-* containers.',
    properties: {
      children: { description: 'Static list of ComponentIds or a template ChildList.' },
      columns: { type: 'number', description: 'Number of grid columns (defaults to 12).' },
      spans: {
        type: 'array',
        items: { type: 'number' },
        description: 'Per-child column spans matching children indices.',
      },
    },
    required: ['children'],
  },
  Dropdown: {
    description: 'Oat <ot-dropdown> menu triggered via popovertarget button with action menu items.',
    properties: {
      label: { description: 'Trigger button text (DynamicString).' },
      items: {
        type: 'array',
        description: 'Menu items with label and A2UI Action.',
        items: {
          type: 'object',
          properties: {
            label: { description: 'Menu item label (DynamicString).' },
            action: { type: 'object', description: 'A2UI Action executed on click.' },
          },
          required: ['label', 'action'],
        },
      },
    },
    required: ['label', 'items'],
  },
  Skeleton: {
    description: 'Oat animated loading placeholder (<div class="skeleton">).',
    properties: {
      width: { type: 'string', description: 'Optional CSS width (e.g. "100%", "12rem").' },
      height: { type: 'string', description: 'Optional CSS height (e.g. "1rem", "4rem").' },
      lines: { type: 'number', description: 'Number of skeleton bars to stack.' },
    },
  },
};

export const oatCatalog: ExtendedCatalog<DomComponentRenderer> = createCatalog({
  id: OAT_CATALOG_ID,
  version: '1.0',
  description: 'Extended Oat UI (oat.ink) semantic Light-DOM components and toast function for A2UI v1.0.',
  components: {
    Alert: renderAlert,
    Accordion: renderAccordion,
    Badge: renderBadge,
    Switch: renderSwitch,
    Progress: renderProgress,
    Meter: renderMeter,
    Table: renderTable,
    Grid: renderGrid,
    Dropdown: renderDropdown,
    Skeleton: renderSkeleton,
  },
  schemas: oatSchemas,
  functions: {
    toast: toastFn,
    'oat:toast': toastFn,
  },
});
