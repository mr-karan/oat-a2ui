/**
 * Complete A2UI v1.0 Basic Catalog (18 standard components + 14 standard functions)
 * rendered natively to Oat UI (oat.ink) semantic Light DOM.
 */

import {
  BASIC_CATALOG_ID,
  type Action,
  type ChildList,
  type ComponentNode,
  type DynamicBoolean,
  type DynamicNumber,
  type DynamicString,
  type DynamicStringList,
} from '../../core/types.js';
import {
  basicStandardFunctions,
  coerceDynamicBoolean,
  sanitizeUrl,
} from '../../core/functions.js';
import { createCatalog, type ComponentSchemaDescriptor, type ExtendedCatalog } from '../../core/catalog.js';
import { renderInlineMarkdown, renderMarkdown } from '../../dom/markdown.js';
import type { DomComponentRenderer, DomRenderContext } from '../../dom/types.js';
import { createIconElement } from './icons.js';

const JUSTIFY_MAP: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  spaceBetween: 'space-between',
  spaceAround: 'space-around',
  spaceEvenly: 'space-evenly',
  stretch: 'stretch',
};

const ALIGN_MAP: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
};

const FIT_MAP: Record<string, string> = {
  contain: 'contain',
  cover: 'cover',
  fill: 'fill',
  none: 'none',
  scaleDown: 'scale-down',
};

let uidSeq = 0;
function uid(prefix: string): string {
  return `${prefix}-${++uidSeq}`;
}

/* ============================================================================
 * Display & Media Components (Text, Image, Icon, Video, AudioPlayer)
 * ========================================================================== */

const renderText: DomComponentRenderer = (node, ctx) => {
  const variant = typeof node.variant === 'string' ? node.variant : 'body';
  const headingTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5']);

  let el: HTMLElement;
  if (headingTags.has(variant)) {
    el = ctx.doc.createElement(variant);
  } else if (variant === 'caption') {
    el = ctx.doc.createElement('small');
    el.className = 'text-light';
  } else {
    el = ctx.doc.createElement('div');
    el.className = 'ot-a2ui-text';
  }

  ctx.bindDynamic<string>(node.text as DynamicString, (val) => {
    const str = val === undefined || val === null ? '' : String(val);
    if (headingTags.has(variant) || variant === 'caption') {
      renderInlineMarkdown(ctx.doc, el, str);
    } else {
      renderMarkdown(ctx.doc, el, str);
    }
  });

  return el;
};

const renderImage: DomComponentRenderer = (node, ctx) => {
  const figure = ctx.doc.createElement('figure');
  figure.className = 'ot-a2ui-figure';

  const img = ctx.doc.createElement('img');
  img.className = 'ot-a2ui-image';
  img.loading = 'lazy';

  if (typeof node.variant === 'string') {
    img.dataset.variant = node.variant;
  }
  if (typeof node.fit === 'string' && FIT_MAP[node.fit]) {
    img.style.setProperty('--ot-a2ui-fit', FIT_MAP[node.fit]!);
  }

  ctx.bindDynamic<string>(node.url as DynamicString, (val) => {
    const safe = sanitizeUrl(val);
    if (safe) {
      img.src = safe;
      img.hidden = false;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
    }
  });

  ctx.bindDynamic<string>(node.description as DynamicString | undefined, (val) => {
    img.alt = val ? String(val) : '';
  });

  figure.appendChild(img);
  return figure;
};

const renderIcon: DomComponentRenderer = (node, ctx) => {
  const hostSpan = ctx.doc.createElement('span');
  hostSpan.className = 'ot-a2ui-icon-host';

  const nameProp = node.name;
  ctx.bindDynamic(nameProp as DynamicString, (val) => {
    hostSpan.textContent = '';
    const iconName =
      typeof val === 'string'
        ? val
        : val && typeof val === 'object' && 'path' in val
          ? String((val as { path: unknown }).path)
          : '';
    if (iconName) {
      hostSpan.appendChild(createIconElement(ctx.doc, iconName));
    }
  });

  return hostSpan;
};

const renderVideo: DomComponentRenderer = (node, ctx) => {
  const figure = ctx.doc.createElement('figure');
  figure.className = 'ot-a2ui-figure';

  const video = ctx.doc.createElement('video');
  video.className = 'ot-a2ui-media';
  video.controls = true;
  video.preload = 'metadata';

  ctx.bindDynamic<string>(node.url as DynamicString, (val) => {
    const safe = sanitizeUrl(val);
    if (safe) video.src = safe;
    else video.removeAttribute('src');
  });

  if (node.posterUrl !== undefined) {
    ctx.bindDynamic<string>(node.posterUrl as DynamicString, (val) => {
      const safe = sanitizeUrl(val);
      if (safe) video.poster = safe;
      else video.removeAttribute('poster');
    });
  }

  figure.appendChild(video);
  return figure;
};

const renderAudioPlayer: DomComponentRenderer = (node, ctx) => {
  const figure = ctx.doc.createElement('figure');
  figure.className = 'ot-a2ui-figure';

  const audio = ctx.doc.createElement('audio');
  audio.className = 'ot-a2ui-media';
  audio.controls = true;

  ctx.bindDynamic<string>(node.url as DynamicString, (val) => {
    const safe = sanitizeUrl(val);
    if (safe) audio.src = safe;
    else audio.removeAttribute('src');
  });

  figure.appendChild(audio);

  if (node.description !== undefined) {
    const cap = ctx.doc.createElement('figcaption');
    cap.className = 'text-light';
    ctx.bindDynamic<string>(node.description as DynamicString, (val) => {
      cap.textContent = val ? String(val) : '';
      cap.hidden = !val;
    });
    figure.appendChild(cap);
  }

  return figure;
};

/* ============================================================================
 * Layout & Container Components (Row, Column, List, Card, Tabs, Modal, Divider)
 * ========================================================================== */

const renderRow: DomComponentRenderer = (node, ctx) => {
  const el = ctx.doc.createElement('div');
  el.className = 'ot-a2ui-row';
  if (typeof node.justify === 'string' && JUSTIFY_MAP[node.justify]) {
    el.style.setProperty('--ot-a2ui-justify', JUSTIFY_MAP[node.justify]!);
  }
  if (typeof node.align === 'string' && ALIGN_MAP[node.align]) {
    el.style.setProperty('--ot-a2ui-align', ALIGN_MAP[node.align]!);
  }
  ctx.renderChildren(el, node.children as ChildList | undefined);
  return el;
};

const renderColumn: DomComponentRenderer = (node, ctx) => {
  const el = ctx.doc.createElement('div');
  el.className = 'ot-a2ui-column';
  if (typeof node.justify === 'string' && JUSTIFY_MAP[node.justify]) {
    el.style.setProperty('--ot-a2ui-justify', JUSTIFY_MAP[node.justify]!);
  }
  if (typeof node.align === 'string' && ALIGN_MAP[node.align]) {
    el.style.setProperty('--ot-a2ui-align', ALIGN_MAP[node.align]!);
  }
  ctx.renderChildren(el, node.children as ChildList | undefined);
  return el;
};

const renderList: DomComponentRenderer = (node, ctx) => {
  const ul = ctx.doc.createElement('ul');
  ul.className = 'ot-a2ui-list unstyled';
  if (node.direction === 'horizontal') {
    ul.dataset.direction = 'horizontal';
  }
  if (typeof node.align === 'string' && ALIGN_MAP[node.align]) {
    ul.style.setProperty('--ot-a2ui-align', ALIGN_MAP[node.align]!);
  }
  ctx.renderChildren(ul, node.children as ChildList | undefined);
  return ul;
};

const renderCard: DomComponentRenderer = (node, ctx) => {
  const article = ctx.doc.createElement('article');
  article.className = 'card';
  if (typeof node.child === 'string') {
    article.appendChild(ctx.renderChild(node.child));
  }
  return article;
};

interface TabDef {
  readonly title: DynamicString;
  readonly child: string;
}

/**
 * Renders Oat's native `<ot-tabs>` with full ARIA + roving keyboard navigation.
 * Builds all tab buttons & tabpanels synchronously BEFORE attaching to DOM so
 * Oat's `OtTabs.init()` picks them up cleanly, AND works even without Oat JS loaded.
 */
const renderTabs: DomComponentRenderer = (node, ctx) => {
  const tabsEl = ctx.doc.createElement('ot-tabs');
  const tablist = ctx.doc.createElement('div');
  tablist.setAttribute('role', 'tablist');

  const items = Array.isArray(node.tabs) ? (node.tabs as TabDef[]) : [];
  const buttons: HTMLButtonElement[] = [];
  const panels: HTMLDivElement[] = [];

  items.forEach((item, idx) => {
    const tabId = uid('ot-a2ui-tab');
    const panelId = uid('ot-a2ui-panel');

    const btn = ctx.doc.createElement('button');
    btn.type = 'button';
    btn.id = tabId;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', panelId);
    btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
    btn.tabIndex = idx === 0 ? 0 : -1;

    ctx.bindDynamic<string>(item.title, (val) => {
      btn.textContent = val ? String(val) : `Tab ${idx + 1}`;
    });

    const panel = ctx.doc.createElement('div');
    panel.id = panelId;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabId);
    panel.hidden = idx !== 0;
    panel.appendChild(ctx.renderChild(item.child));

    buttons.push(btn);
    panels.push(panel);
    tablist.appendChild(btn);
  });

  tabsEl.appendChild(tablist);
  for (const panel of panels) tabsEl.appendChild(panel);

  // Built-in accessible tab switching so <ot-tabs> works even in headless/test DOM without oat.js
  const activate = (nextIdx: number) => {
    buttons.forEach((b, i) => {
      const selected = i === nextIdx;
      b.setAttribute('aria-selected', String(selected));
      b.tabIndex = selected ? 0 : -1;
      if (panels[i]) panels[i]!.hidden = !selected;
    });
  };

  const onClick = (e: Event) => {
    const target = (e.target as HTMLElement | null)?.closest?.('[role="tab"]') as
      | HTMLButtonElement
      | null;
    if (!target) return;
    const idx = buttons.indexOf(target);
    if (idx >= 0) activate(idx);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const target = (e.target as HTMLElement | null)?.closest?.('[role="tab"]') as
      | HTMLButtonElement
      | null;
    if (!target) return;
    const idx = buttons.indexOf(target);
    if (idx < 0 || buttons.length === 0) return;
    // Oat's <ot-tabs> already handles arrow keys; handling them again would skip a tab.
    const oatTabs = tabsEl.ownerDocument.defaultView?.customElements?.get('ot-tabs');
    const arrowsHandledByOat = oatTabs !== undefined && tabsEl instanceof oatTabs;
    let next = -1;
    if (e.key === 'ArrowRight' && !arrowsHandledByOat) next = (idx + 1) % buttons.length;
    else if (e.key === 'ArrowLeft' && !arrowsHandledByOat) next = (idx - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    if (next >= 0) {
      e.preventDefault();
      activate(next);
      buttons[next]?.focus();
    }
  };

  tablist.addEventListener('click', onClick);
  tablist.addEventListener('keydown', onKeyDown);
  ctx.onDispose(() => {
    tablist.removeEventListener('click', onClick);
    tablist.removeEventListener('keydown', onKeyDown);
  });

  return tabsEl;
};

/**
 * Renders A2UI Modal using Oat's native `<dialog>` + `command="show-modal"` / `commandfor`.
 */
const renderModal: DomComponentRenderer = (node, ctx) => {
  const wrap = ctx.doc.createElement('div');
  wrap.className = 'ot-a2ui-modal-host';

  const dialogId = uid('ot-a2ui-dialog');
  const dialog = ctx.doc.createElement('dialog');
  dialog.id = dialogId;

  const body = ctx.doc.createElement('div');
  if (typeof node.content === 'string') {
    body.appendChild(ctx.renderChild(node.content));
  }
  dialog.appendChild(body);

  const footer = ctx.doc.createElement('footer');
  const closeBtn = ctx.doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.dataset.variant = 'secondary';
  closeBtn.setAttribute('commandfor', dialogId);
  closeBtn.setAttribute('command', 'close');
  closeBtn.textContent = 'Close';
  closeBtn.addEventListener('click', () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  });
  footer.appendChild(closeBtn);
  dialog.appendChild(footer);

  // Trigger slot — clicking opens the native <dialog>
  const triggerWrap = ctx.doc.createElement('span');
  triggerWrap.className = 'ot-a2ui-modal-trigger';
  if (typeof node.trigger === 'string') {
    triggerWrap.appendChild(ctx.renderChild(node.trigger));
  }
  const openDialog = () => {
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  };
  triggerWrap.addEventListener('click', openDialog);
  ctx.onDispose(() => triggerWrap.removeEventListener('click', openDialog));

  wrap.appendChild(triggerWrap);
  wrap.appendChild(dialog);
  return wrap;
};

const renderDivider: DomComponentRenderer = (node, ctx) => {
  if (node.axis === 'vertical') {
    const div = ctx.doc.createElement('div');
    div.className = 'ot-a2ui-divider-vertical';
    div.setAttribute('role', 'separator');
    div.setAttribute('aria-orientation', 'vertical');
    return div;
  }
  return ctx.doc.createElement('hr');
};

/* ============================================================================
 * Interactive & Input Components
 * (Button, TextField, CheckBox, ChoicePicker, Slider, DateTimeInput)
 * ========================================================================== */

const renderButton: DomComponentRenderer = (node, ctx) => {
  const btn = ctx.doc.createElement('button');
  btn.type = node.submit ? 'submit' : 'button';

  const variant = typeof node.variant === 'string' ? node.variant : 'default';
  if (variant === 'secondary') btn.dataset.variant = 'secondary';
  else if (variant === 'danger' || variant === 'destructive') btn.dataset.variant = 'danger';
  else if (variant === 'borderless' || variant === 'ghost') btn.classList.add('ghost');
  else if (variant === 'outline') btn.classList.add('outline');
  else if (variant === 'default') btn.dataset.variant = 'secondary';
  // 'primary' uses Oat's default primary <button> styling!

  if (typeof node.icon === 'string') {
    btn.appendChild(createIconElement(ctx.doc, node.icon));
  }

  if (typeof node.child === 'string') {
    btn.appendChild(ctx.renderChild(node.child));
  } else if (node.label !== undefined) {
    const span = ctx.doc.createElement('span');
    ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
      span.textContent = val ? String(val) : '';
    });
    btn.appendChild(span);
  }

  let isDisabledProp = false;
  let isLoadingProp = false;
  let checksValid = true;
  let inFlight = false;

  const syncDisabled = () => {
    btn.disabled = isDisabledProp || isLoadingProp || !checksValid || inFlight;
    if (isLoadingProp || inFlight) {
      btn.setAttribute('aria-busy', 'true');
      btn.dataset.spinner = 'small';
    } else {
      btn.removeAttribute('aria-busy');
      delete btn.dataset.spinner;
    }
  };

  if (node.disabled !== undefined) {
    ctx.bindDynamic<boolean>(node.disabled as DynamicBoolean, (val) => {
      isDisabledProp = coerceDynamicBoolean(val);
      syncDisabled();
    });
  }
  if (node.loading !== undefined) {
    ctx.bindDynamic<boolean>(node.loading as DynamicBoolean, (val) => {
      isLoadingProp = coerceDynamicBoolean(val);
      syncDisabled();
    });
  }
  if (node.checks && node.checks.length > 0) {
    const hiddenErr = ctx.doc.createElement('span');
    hiddenErr.hidden = true;
    const runChecks = ctx.bindChecks(btn, hiddenErr, node.checks);
    checksValid = runChecks().valid;
    syncDisabled();
    const unsub = ctx.surface.dataModel.subscribeAny(() => {
      checksValid = runChecks().valid;
      syncDisabled();
    });
    ctx.onDispose(unsub);
  }

  const onClick = async () => {
    if (btn.disabled) return;

    // Optional convenience href / copy attributes (A2UI 1.0 standard button ergonomics)
    if (node.href !== undefined) {
      const hrefVal = ctx.evalDynamic<string>(node.href as DynamicString);
      const safe = sanitizeUrl(hrefVal);
      if (safe && typeof globalThis.window !== 'undefined') {
        globalThis.window.open(safe, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    if (node.copy !== undefined) {
      const copyText = String(ctx.evalDynamic<string>(node.copy as DynamicString) ?? '');
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copyText).catch(() => {});
      }
      return;
    }

    const action = node.action as Action | undefined;
    if (!action) return;

    inFlight = true;
    syncDisabled();
    try {
      await ctx.executeAction(node.id, action);
      // An action button inside a Modal confirms it, so dismiss the dialog.
      const dialog = btn.closest('dialog');
      if (dialog?.open) dialog.close();
    } finally {
      inFlight = false;
      syncDisabled();
    }
  };

  btn.addEventListener('click', onClick);
  ctx.onDispose(() => btn.removeEventListener('click', onClick));
  return btn;
};

const renderTextField: DomComponentRenderer = (node, ctx) => {
  const field = ctx.doc.createElement('div');
  field.className = 'ot-a2ui-field';

  const inputId = uid('ot-a2ui-tf');
  const labelEl = ctx.doc.createElement('label');
  labelEl.htmlFor = inputId;
  ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
    labelEl.textContent = val ? String(val) : '';
  });

  const variant = typeof node.variant === 'string' ? node.variant : 'shortText';
  const inputEl =
    variant === 'longText'
      ? ctx.doc.createElement('textarea')
      : ctx.doc.createElement('input');
  inputEl.id = inputId;

  if (inputEl instanceof HTMLInputElement) {
    if (variant === 'number') inputEl.type = 'number';
    else if (variant === 'obscured') inputEl.type = 'password';
    else inputEl.type = 'text';
  }

  if (node.placeholder !== undefined) {
    ctx.bindDynamic<string>(node.placeholder as DynamicString, (val) => {
      inputEl.placeholder = val ? String(val) : '';
    });
  }

  // Surgical one-way -> DOM update: never overwrite if value is identical (preserves caret/focus!)
  ctx.bindDynamic<string>(node.value as DynamicString, (val) => {
    const next = val === undefined || val === null ? '' : String(val);
    if (inputEl.value !== next) {
      inputEl.value = next;
    }
  });

  const errEl = ctx.doc.createElement('small');
  errEl.className = 'ot-a2ui-field-error';
  errEl.setAttribute('role', 'alert');

  const runChecks = ctx.bindChecks(inputEl, errEl, node.checks);

  const onInput = () => {
    const raw = inputEl.value;
    const nextVal = variant === 'number' && raw !== '' ? Number(raw) : raw;
    ctx.writeData(node.value, nextVal);
    runChecks();
  };

  inputEl.addEventListener('input', onInput);
  ctx.onDispose(() => inputEl.removeEventListener('input', onInput));

  field.appendChild(labelEl);
  field.appendChild(inputEl);
  field.appendChild(errEl);
  return field;
};

const renderCheckBox: DomComponentRenderer = (node, ctx) => {
  const field = ctx.doc.createElement('div');
  field.className = 'ot-a2ui-field';

  const labelEl = ctx.doc.createElement('label');
  const input = ctx.doc.createElement('input');
  input.type = 'checkbox';

  const span = ctx.doc.createElement('span');
  ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
    span.textContent = val ? String(val) : '';
  });

  ctx.bindDynamic<boolean>(node.value as DynamicBoolean, (val) => {
    const checked = coerceDynamicBoolean(val);
    if (input.checked !== checked) input.checked = checked;
  });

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

interface ChoiceOption {
  readonly label: DynamicString;
  readonly value: string;
}

const renderChoicePicker: DomComponentRenderer = (node, ctx) => {
  const fieldset = ctx.doc.createElement('fieldset');
  fieldset.className = 'ot-a2ui-field';

  if (node.label !== undefined) {
    const legend = ctx.doc.createElement('legend');
    ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
      legend.textContent = val ? String(val) : '';
    });
    fieldset.appendChild(legend);
  }

  const options = Array.isArray(node.options) ? (node.options as ChoiceOption[]) : [];
  const isMultiple = node.variant === 'multipleSelection';
  const isChips = node.displayStyle === 'chips';
  const filterable = Boolean(node.filterable);

  let filterInput: HTMLInputElement | null = null;
  if (filterable) {
    filterInput = ctx.doc.createElement('input');
    filterInput.type = 'search';
    filterInput.placeholder = 'Filter options…';
    filterInput.setAttribute('aria-label', 'Filter options');
    fieldset.appendChild(filterInput);
  }

  const getCurrentValues = (): string[] => {
    const raw = ctx.evalDynamic<string[] | string>(node.value as DynamicStringList);
    if (Array.isArray(raw)) return raw.map(String);
    if (typeof raw === 'string' && raw.length > 0) return [raw];
    return [];
  };

  const toggleValue = (optVal: string) => {
    const current = getCurrentValues();
    let next: string[];
    if (isMultiple) {
      next = current.includes(optVal)
        ? current.filter((v) => v !== optVal)
        : [...current, optVal];
    } else {
      next = [optVal];
    }
    ctx.writeData(node.value, next);
  };

  const optionEls: Array<{ el: HTMLElement; getLabelText: () => string }> = [];

  if (isChips) {
    const chipsWrap = ctx.doc.createElement('div');
    chipsWrap.className = 'ot-a2ui-chips';
    const buttons: Array<{ btn: HTMLButtonElement; val: string }> = [];

    for (const opt of options) {
      const btn = ctx.doc.createElement('button');
      btn.type = 'button';
      btn.className = 'ot-a2ui-chip outline';
      ctx.bindDynamic<string>(opt.label, (text) => {
        btn.textContent = text ? String(text) : opt.value;
      });
      const onClick = () => toggleValue(opt.value);
      btn.addEventListener('click', onClick);
      ctx.onDispose(() => btn.removeEventListener('click', onClick));
      buttons.push({ btn, val: opt.value });
      optionEls.push({ el: btn, getLabelText: () => btn.textContent ?? '' });
      chipsWrap.appendChild(btn);
    }

    ctx.bindDynamic<string[]>(node.value as DynamicStringList, (val) => {
      const selected = new Set(Array.isArray(val) ? val.map(String) : val ? [String(val)] : []);
      for (const item of buttons) {
        item.btn.setAttribute('aria-pressed', String(selected.has(item.val)));
      }
    });

    fieldset.appendChild(chipsWrap);
  } else {
    const groupName = uid('ot-a2ui-choice');
    const listWrap = ctx.doc.createElement('div');
    listWrap.className = 'ot-a2ui-column';
    const inputs: Array<{ input: HTMLInputElement; val: string }> = [];

    for (const opt of options) {
      const label = ctx.doc.createElement('label');
      const input = ctx.doc.createElement('input');
      input.type = isMultiple ? 'checkbox' : 'radio';
      input.name = groupName;
      input.value = opt.value;

      const span = ctx.doc.createElement('span');
      ctx.bindDynamic<string>(opt.label, (text) => {
        span.textContent = text ? String(text) : opt.value;
      });

      const onChange = () => toggleValue(opt.value);
      input.addEventListener('change', onChange);
      ctx.onDispose(() => input.removeEventListener('change', onChange));

      label.appendChild(input);
      label.appendChild(span);
      inputs.push({ input, val: opt.value });
      optionEls.push({ el: label, getLabelText: () => span.textContent ?? '' });
      listWrap.appendChild(label);
    }

    ctx.bindDynamic<string[]>(node.value as DynamicStringList, (val) => {
      const selected = new Set(Array.isArray(val) ? val.map(String) : val ? [String(val)] : []);
      for (const item of inputs) {
        item.input.checked = selected.has(item.val);
      }
    });

    fieldset.appendChild(listWrap);
  }

  if (filterInput) {
    const onFilter = () => {
      const q = filterInput!.value.trim().toLowerCase();
      for (const item of optionEls) {
        item.el.hidden = q.length > 0 && !item.getLabelText().toLowerCase().includes(q);
      }
    };
    filterInput.addEventListener('input', onFilter);
    ctx.onDispose(() => filterInput!.removeEventListener('input', onFilter));
  }

  const errEl = ctx.doc.createElement('small');
  errEl.className = 'ot-a2ui-field-error';
  errEl.setAttribute('role', 'alert');
  ctx.bindChecks(fieldset, errEl, node.checks);
  fieldset.appendChild(errEl);

  return fieldset;
};

const renderSlider: DomComponentRenderer = (node, ctx) => {
  const field = ctx.doc.createElement('div');
  field.className = 'ot-a2ui-field';

  const inputId = uid('ot-a2ui-slider');
  const head = ctx.doc.createElement('div');
  head.className = 'ot-a2ui-slider-head';

  const labelEl = ctx.doc.createElement('label');
  labelEl.htmlFor = inputId;
  if (node.label !== undefined) {
    ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
      labelEl.textContent = val ? String(val) : '';
    });
  }

  const output = ctx.doc.createElement('output');
  output.className = 'ot-a2ui-slider-output';
  output.htmlFor = inputId;

  head.appendChild(labelEl);
  head.appendChild(output);

  const input = ctx.doc.createElement('input');
  input.id = inputId;
  input.type = 'range';
  const min = typeof node.min === 'number' ? node.min : 0;
  const max = typeof node.max === 'number' ? node.max : 100;
  input.min = String(min);
  input.max = String(max);
  if (typeof node.steps === 'number' && node.steps > 0) {
    input.step = String((max - min) / node.steps);
  } else if (typeof node.step === 'number' && node.step > 0) {
    input.step = String(node.step);
  }

  ctx.bindDynamic<number>(node.value as DynamicNumber, (val) => {
    const num = typeof val === 'number' && Number.isFinite(val) ? val : min;
    const str = String(num);
    if (input.value !== str) input.value = str;
    output.textContent = str;
  });

  const onInput = () => {
    const num = Number(input.value);
    output.textContent = input.value;
    ctx.writeData(node.value, num);
  };
  input.addEventListener('input', onInput);
  ctx.onDispose(() => input.removeEventListener('input', onInput));

  field.appendChild(head);
  field.appendChild(input);
  return field;
};

const renderDateTimeInput: DomComponentRenderer = (node, ctx) => {
  const field = ctx.doc.createElement('div');
  field.className = 'ot-a2ui-field';

  const inputId = uid('ot-a2ui-dt');
  if (node.label !== undefined) {
    const labelEl = ctx.doc.createElement('label');
    labelEl.htmlFor = inputId;
    ctx.bindDynamic<string>(node.label as DynamicString, (val) => {
      labelEl.textContent = val ? String(val) : '';
    });
    field.appendChild(labelEl);
  }

  const enableDate = node.enableDate !== false;
  const enableTime = Boolean(node.enableTime);
  const input = ctx.doc.createElement('input');
  input.id = inputId;
  input.type = enableDate && enableTime ? 'datetime-local' : enableTime ? 'time' : 'date';

  if (typeof node.min === 'string') input.min = node.min;
  if (typeof node.max === 'string') input.max = node.max;

  ctx.bindDynamic<string>(node.value as DynamicString, (val) => {
    const str = val ? String(val) : '';
    if (input.value !== str) input.value = str;
  });

  const errEl = ctx.doc.createElement('small');
  errEl.className = 'ot-a2ui-field-error';
  errEl.setAttribute('role', 'alert');
  const runChecks = ctx.bindChecks(input, errEl, node.checks);

  const onChange = () => {
    ctx.writeData(node.value, input.value);
    runChecks();
  };
  input.addEventListener('change', onChange);
  ctx.onDispose(() => input.removeEventListener('change', onChange));

  field.appendChild(input);
  field.appendChild(errEl);
  return field;
};

/* ============================================================================
 * Exported Basic Catalog + Schema Descriptors
 * ========================================================================== */

const basicSchemas: Record<string, ComponentSchemaDescriptor> = {
  Text: { description: 'Displays text or safe Markdown with heading/body/caption variants.', required: ['text'] },
  Image: { description: 'Displays a lazy-loaded image with fit and size variants.', required: ['url'] },
  Icon: { description: 'Displays a crisp inline SVG icon by semantic name.', required: ['name'] },
  Video: { description: 'Native HTML5 video player.', required: ['url'] },
  AudioPlayer: { description: 'Native HTML5 audio player with optional caption.', required: ['url'] },
  Row: { description: 'Horizontal flex layout supporting justify, align, and child weight.', required: ['children'] },
  Column: { description: 'Vertical flex layout supporting justify, align, and child weight.', required: ['children'] },
  List: { description: 'Static or data-template list container.', required: ['children'] },
  Card: { description: 'Oat semantic <article class="card"> container.', required: ['child'] },
  Tabs: { description: 'Oat accessible <ot-tabs> tabbed container.', required: ['tabs'] },
  Modal: { description: 'Oat native <dialog> modal with trigger and content.', required: ['trigger', 'content'] },
  Divider: { description: 'Horizontal <hr> or vertical separator line.' },
  Button: { description: 'Interactive Oat <button> dispatching A2UI actions or functions.', required: ['action'] },
  TextField: { description: 'Two-way bound text, number, password, or textarea input with CheckRule validation.', required: ['label', 'value'] },
  CheckBox: { description: 'Two-way bound boolean checkbox.', required: ['label', 'value'] },
  ChoicePicker: { description: 'Single or multi-select radio, checkbox, or filterable chip picker.', required: ['options', 'value'] },
  Slider: { description: 'Numeric range slider with live <output> readout.', required: ['max', 'value'] },
  DateTimeInput: { description: 'Native date, time, or datetime-local input.', required: ['value'] },
};

export const basicCatalog: ExtendedCatalog<DomComponentRenderer> = createCatalog({
  id: BASIC_CATALOG_ID,
  version: '1.0',
  description: 'A2UI v1.0 Basic Catalog rendered with Oat UI semantic Light DOM.',
  components: {
    Text: renderText,
    Image: renderImage,
    Icon: renderIcon,
    Video: renderVideo,
    AudioPlayer: renderAudioPlayer,
    Row: renderRow,
    Column: renderColumn,
    List: renderList,
    Card: renderCard,
    Tabs: renderTabs,
    Modal: renderModal,
    Divider: renderDivider,
    Button: renderButton,
    TextField: renderTextField,
    CheckBox: renderCheckBox,
    ChoicePicker: renderChoicePicker,
    Slider: renderSlider,
    DateTimeInput: renderDateTimeInput,
  },
  schemas: basicSchemas,
  functions: basicStandardFunctions,
});

export { registerIcon, createIconElement } from './icons.js';
