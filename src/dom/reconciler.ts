/**
 * Surgical Light-DOM reconciler for A2UI v1.0 surfaces.
 * - Zero VDOM: updates only bound properties/attributes/text nodes.
 * - Out-of-order streaming: unresolved ComponentIds render Oat `.skeleton` placeholders
 *   and upgrade in-place when their definitions arrive.
 * - Keyed template ChildList reconciliation preserves sibling input focus.
 */

import {
  isChildTemplate,
  isDataBinding,
  type AccessibilityAttributes,
  type Action,
  type CheckRule,
  type ChildList,
  type ComponentNode,
  type DynamicValue,
  type EvalScope,
  type ValidationResult,
} from '../core/types.js';
import {
  coerceDynamicBoolean,
  collectBindingPaths,
} from '../core/functions.js';
import { resolvePointerPath } from '../core/pointer.js';
import type { A2UIHost, SurfaceState } from '../core/surface.js';
import type { DomComponentRenderer, DomRenderContext } from './types.js';

export interface MountedSurface {
  readonly surface: SurfaceState;
  dispose(): void;
}

class DisposerGroup {
  private readonly fns: Array<() => void> = [];
  private disposed = false;

  add(fn: () => void): void {
    if (this.disposed) {
      fn();
      return;
    }
    this.fns.push(fn);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = this.fns.length - 1; i >= 0; i--) {
      try {
        this.fns[i]!();
      } catch {
        // Isolate cleanup failures
      }
    }
    this.fns.length = 0;
  }
}

let errorIdSeq = 0;

function createSkeletonPlaceholder(doc: Document, componentId: string): HTMLElement {
  const el = doc.createElement('div');
  el.className = 'skeleton line ot-a2ui-placeholder';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Loading component');
  el.dataset.a2uiPending = componentId;
  return el;
}

function createFallbackErrorBox(doc: Document, message: string): HTMLElement {
  const el = doc.createElement('div');
  el.setAttribute('role', 'alert');
  el.dataset.variant = 'warning';
  el.className = 'ot-a2ui-fallback';
  el.textContent = message;
  return el;
}

function renderComponentSlot(
  doc: Document,
  host: A2UIHost<DomComponentRenderer>,
  surface: SurfaceState,
  componentId: string,
  scope: EvalScope,
  ancestorIds: ReadonlySet<string>,
  parentDisposers: DisposerGroup,
): Node {
  // Cycle guard per rendered branch
  if (ancestorIds.has(componentId)) {
    host.emitError(
      'CYCLE_DETECTED',
      `Stopped rendering circular reference to component "${componentId}".`,
      surface.surfaceId,
    );
    return createFallbackErrorBox(doc, `Cycle detected at "${componentId}"`);
  }

  const slot = doc.createElement('div');
  slot.className = 'ot-a2ui-slot';
  slot.dataset.a2uiId = componentId;

  let currentDisposer: DisposerGroup | null = null;
  let lastSerialized = '';

  const mountNode = (node: ComponentNode | undefined) => {
    const nextSerialized = node ? JSON.stringify(node) : '';
    if (node && nextSerialized === lastSerialized && slot.firstChild) {
      return;
    }
    lastSerialized = nextSerialized;

    if (currentDisposer) {
      currentDisposer.dispose();
      currentDisposer = null;
    }
    slot.textContent = '';

    if (!node) {
      slot.appendChild(createSkeletonPlaceholder(doc, componentId));
      return;
    }

    const catalogId = node['@catalogId'] ?? surface.catalogId;
    const renderer = host.resolveComponentRenderer(node.component, catalogId);
    if (!renderer) {
      slot.appendChild(
        createFallbackErrorBox(doc, `Unregistered component "${node.component}"`),
      );
      return;
    }

    const childDisposer = new DisposerGroup();
    currentDisposer = childDisposer;
    const nextAncestors = new Set(ancestorIds);
    nextAncestors.add(componentId);

    const ctx = createRenderContext(
      doc,
      host,
      surface,
      scope,
      nextAncestors,
      childDisposer,
    );

    try {
      const rendered = renderer(node, ctx);
      rendered.dataset.a2uiComponent = node.component;
      rendered.dataset.a2uiId = node.id;
      ctx.bindAccessibility(rendered, node['@accessibility']);
      ctx.applyWeight(rendered, node);
      slot.appendChild(rendered);
    } catch (err) {
      host.emitError(
        'VALIDATION_FAILED',
        `Failed rendering "${node.component}" (${node.id}): ${(err as Error).message}`,
        surface.surfaceId,
      );
      slot.appendChild(createFallbackErrorBox(doc, (err as Error).message));
    }
  };

  mountNode(surface.getComponent(componentId));
  const unsub = surface.onComponent(componentId, (nextNode) => {
    mountNode(nextNode);
  });

  parentDisposers.add(() => {
    unsub();
    if (currentDisposer) {
      currentDisposer.dispose();
      currentDisposer = null;
    }
  });

  return slot;
}

function createRenderContext(
  doc: Document,
  host: A2UIHost<DomComponentRenderer>,
  surface: SurfaceState,
  scope: EvalScope,
  ancestorIds: ReadonlySet<string>,
  disposers: DisposerGroup,
): DomRenderContext {
  const fnCtx = host.createFunctionContext(surface, scope);

  const evalDynamic = <T = unknown>(value: DynamicValue<T> | undefined): T | undefined => {
    if (value === undefined) return undefined;
    try {
      return host.functions.evaluateSync(
        value,
        surface.dataModel,
        fnCtx,
        surface.catalogId,
      ) as T;
    } catch (err) {
      host.emitError(
        'FUNCTION_ERROR',
        (err as Error).message,
        surface.surfaceId,
      );
      return undefined;
    }
  };

  const bindDynamic = <T = unknown>(
    value: DynamicValue<T> | undefined,
    apply: (resolved: T | undefined) => void,
  ): void => {
    apply(evalDynamic(value));
    const paths = collectBindingPaths(value, scope);
    for (const path of paths) {
      const unsub = surface.dataModel.subscribe(path, () => {
        apply(evalDynamic(value));
      });
      disposers.add(unsub);
    }
  };

  const bindAccessibility = (
    el: HTMLElement,
    attrs: AccessibilityAttributes | undefined,
  ): void => {
    if (!attrs) return;
    if (attrs.label !== undefined) {
      bindDynamic(attrs.label, (val) => {
        if (val !== undefined && val !== null && String(val).length > 0) {
          el.setAttribute('aria-label', String(val));
        } else {
          el.removeAttribute('aria-label');
        }
      });
    }
    if (attrs.description !== undefined) {
      bindDynamic(attrs.description, (val) => {
        if (val !== undefined && val !== null && String(val).length > 0) {
          el.setAttribute('aria-description', String(val));
        } else {
          el.removeAttribute('aria-description');
        }
      });
    }
    if (attrs.live) {
      el.setAttribute('aria-live', attrs.live);
    }
    if (attrs.hidden !== undefined) {
      bindDynamic(attrs.hidden, (val) => {
        const isHidden = coerceDynamicBoolean(val);
        el.hidden = isHidden;
        if (isHidden) el.setAttribute('aria-hidden', 'true');
        else el.removeAttribute('aria-hidden');
      });
    }
  };

  const bindChecks = (
    inputEl: HTMLElement,
    errorEl: HTMLElement,
    checks: readonly CheckRule[] | undefined,
  ): (() => ValidationResult) => {
    if (!checks || checks.length === 0) {
      errorEl.hidden = true;
      return () => ({ valid: true });
    }

    // aria-invalid is not a valid state for buttons; they only get disabled.
    const marksInvalid = inputEl.tagName !== 'BUTTON';
    if (!errorEl.id) errorEl.id = `ot-a2ui-err-${++errorIdSeq}`;

    const show = (message: string | undefined): void => {
      if (message === undefined) {
        if (marksInvalid) {
          inputEl.removeAttribute('aria-invalid');
          inputEl.removeAttribute('aria-describedby');
        }
        errorEl.hidden = true;
        errorEl.textContent = '';
        return;
      }
      if (marksInvalid) {
        inputEl.setAttribute('aria-invalid', 'true');
        inputEl.setAttribute('aria-describedby', errorEl.id);
      }
      errorEl.hidden = false;
      errorEl.textContent = message;
    };

    const run = (): ValidationResult => {
      try {
        const res = host.functions.evaluateChecks(
          checks,
          surface.dataModel,
          fnCtx,
          surface.catalogId,
        );
        show(res.valid ? undefined : (res.message ?? 'Invalid value.'));
        return res;
      } catch (err) {
        const msg = (err as Error).message;
        show(msg);
        return { valid: false, message: msg };
      }
    };

    run();
    const paths = new Set<string>();
    for (const rule of checks) {
      collectBindingPaths(rule, scope, paths);
    }
    for (const path of paths) {
      disposers.add(surface.dataModel.subscribe(path, () => run()));
    }
    return run;
  };

  const renderChild = (
    componentId: string | undefined,
    overrideScope?: EvalScope,
  ): Node => {
    if (!componentId) return doc.createComment('a2ui:empty');
    return renderComponentSlot(
      doc,
      host,
      surface,
      componentId,
      overrideScope ?? scope,
      ancestorIds,
      disposers,
    );
  };

  const renderChildren = (
    container: HTMLElement,
    children: ChildList | undefined,
  ): void => {
    if (!children) return;
    if (Array.isArray(children)) {
      for (const id of children) {
        container.appendChild(renderChild(id));
      }
      return;
    }

    if (isChildTemplate(children)) {
      const listPath = resolvePointerPath(children.path, scope);
      interface KeyedEntry {
        node: Node;
        disposer: DisposerGroup;
      }
      const entries = new Map<string, KeyedEntry>();

      const reconcile = () => {
        const raw = surface.dataModel.get(listPath);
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
            entry.disposer.dispose();
            if (entry.node.parentNode === container) {
              container.removeChild(entry.node);
            }
            entries.delete(key);
          }
        }

        // Mount new items and preserve existing DOM nodes (keeps input focus!)
        for (let i = 0; i < items.length; i++) {
          const item = items[i]!;
          let entry = entries.get(item.key);
          if (!entry) {
            const itemDisposer = new DisposerGroup();
            const itemScope: EvalScope = {
              basePath: item.itemPath,
              index: item.index,
            };
            const node = renderComponentSlot(
              doc,
              host,
              surface,
              children.componentId,
              itemScope,
              ancestorIds,
              itemDisposer,
            );
            entry = { node, disposer: itemDisposer };
            entries.set(item.key, entry);
          }
          const currentAtPos = container.childNodes[i];
          if (currentAtPos !== entry.node) {
            container.insertBefore(entry.node, currentAtPos ?? null);
          }
        }
      };

      reconcile();
      const unsub = surface.dataModel.subscribe(listPath, () => reconcile());
      disposers.add(() => {
        unsub();
        for (const entry of entries.values()) entry.disposer.dispose();
        entries.clear();
      });
    }
  };

  const writeData = (bindingOrPath: unknown, value: unknown): void => {
    let targetPath: string | null = null;
    if (isDataBinding(bindingOrPath)) {
      targetPath = bindingOrPath['@path'];
    } else if (typeof bindingOrPath === 'string' && bindingOrPath.length > 0) {
      targetPath = bindingOrPath;
    }
    if (!targetPath) return;
    try {
      surface.dataModel.set(targetPath, value, scope);
    } catch (err) {
      host.emitError('VALIDATION_FAILED', (err as Error).message, surface.surfaceId, targetPath);
    }
  };

  const executeAction = (sourceComponentId: string, action: Action): Promise<unknown> =>
    host.executeAction(surface, sourceComponentId, action, scope);

  const applyWeight = (el: HTMLElement, node: ComponentNode): void => {
    if (typeof node.weight === 'number' && Number.isFinite(node.weight) && node.weight > 0) {
      el.style.setProperty('--ot-a2ui-weight', String(node.weight));
      el.dataset.a2uiWeighted = 'true';
    }
  };

  return {
    doc,
    host,
    surface,
    scope,
    ancestorIds,
    onDispose: (fn) => disposers.add(fn),
    evalDynamic,
    bindDynamic,
    bindAccessibility,
    bindChecks,
    renderChild,
    renderChildren,
    writeData,
    executeAction,
    applyWeight,
  };
}

/**
 * Mount a SurfaceState into a Light-DOM container element.
 * Returns a MountedSurface handle with `.dispose()`.
 */
export function mountSurface(
  surface: SurfaceState,
  host: A2UIHost<DomComponentRenderer>,
  container: HTMLElement,
): MountedSurface {
  const doc = container.ownerDocument;
  const disposers = new DisposerGroup();

  container.textContent = '';
  container.classList.add('ot-a2ui-surface-root');
  container.dataset.surfaceId = surface.surfaceId;

  const rootSlot = renderComponentSlot(
    doc,
    host,
    surface,
    'root',
    { basePath: '/' },
    new Set(),
    disposers,
  );
  container.appendChild(rootSlot);

  const unsubDelete = surface.onDelete(() => {
    disposers.dispose();
    container.textContent = '';
  });
  disposers.add(unsubDelete);

  return {
    surface,
    dispose() {
      disposers.dispose();
      container.textContent = '';
    },
  };
}
