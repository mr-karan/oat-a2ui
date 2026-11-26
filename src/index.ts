/**
 * oat-a2ui — Zero-dependency, Light-DOM A2UI v1.0 renderer for Oat UI (oat.ink).
 */

export * from './core/index.js';
export * from './dom/index.js';
export { basicCatalog, registerIcon, createIconElement } from './catalogs/basic/index.js';
export { oatCatalog } from './catalogs/oat/index.js';
export { normalizeV09ToV1 } from './compat/v09.js';
export { connectSSE, connectWebSocket, createActionPoster } from './transports/index.js';

import { A2UIHost, type A2UIHostOptions } from './core/surface.js';
import {
  configureA2UIDefaults,
  defineA2UISurfaceElement,
  defineA2UIInspectorElement,
  mountSurface,
  type DomCatalog,
  type DomComponentRenderer,
  type MountedSurface,
} from './dom/index.js';
import { basicCatalog } from './catalogs/basic/index.js';
import { oatCatalog } from './catalogs/oat/index.js';
import { normalizeV09ToV1 } from './compat/v09.js';

export interface CreateOatA2UIHostOptions
  extends Omit<A2UIHostOptions<DomComponentRenderer>, 'catalogs'> {
  readonly catalogs?: readonly DomCatalog[];
  /** Include the opt-in `oat.ink:extended` catalog alongside the A2UI v1.0 Basic Catalog. Default: true. */
  readonly includeOatCatalog?: boolean;
  /** Automatically upgrade A2UI v0.9 / v0.9.1 payloads to v1.0. Default: true. */
  readonly compatV09?: boolean;
  /** Optional Light-DOM container to automatically mount newly created surfaces into. */
  readonly target?: HTMLElement;
}

/**
 * Create a pre-configured A2UIHost wired with Oat UI catalogs (Basic + Oat Extended).
 */
export function createOatA2UIHost(
  options: CreateOatA2UIHostOptions = {},
): A2UIHost<DomComponentRenderer> {
  const catalogs: DomCatalog[] = options.catalogs
    ? [...options.catalogs]
    : options.includeOatCatalog === false
      ? [basicCatalog]
      : [basicCatalog, oatCatalog];

  const host = new A2UIHost<DomComponentRenderer>({
    ...options,
    catalogs,
    ...(options.normalizeMessage
      ? { normalizeMessage: options.normalizeMessage }
      : options.compatV09 !== false
        ? { normalizeMessage: normalizeV09ToV1 }
        : {}),
  });

  if (options.target) {
    const mounted = new Map<string, { el: HTMLElement; handle: MountedSurface }>();
    host.onSurfaceCreate((surface) => {
      const wrap = options.target!.ownerDocument.createElement('div');
      wrap.className = 'ot-a2ui-surface-container';
      options.target!.appendChild(wrap);
      const handle = mountSurface(surface, host, wrap);
      mounted.set(surface.surfaceId, { el: wrap, handle });
    });
    host.onSurfaceDelete((surfaceId) => {
      const entry = mounted.get(surfaceId);
      if (entry) {
        entry.handle.dispose();
        entry.el.remove();
        mounted.delete(surfaceId);
      }
    });
  }

  return host;
}

/**
 * Register `<ot-a2ui-surface>` and `<ot-a2ui-inspector>` custom elements with
 * Oat's Basic + Extended catalogs enabled by default.
 */
export function defineOatA2UI(options?: {
  catalogs?: DomCatalog[];
  compatV09?: boolean;
}): void {
  configureA2UIDefaults({
    catalogs: options?.catalogs ?? [basicCatalog, oatCatalog],
    ...(options?.compatV09 !== false ? { normalizeMessage: normalizeV09ToV1 } : {}),
  });
  defineA2UISurfaceElement();
  defineA2UIInspectorElement();
}
