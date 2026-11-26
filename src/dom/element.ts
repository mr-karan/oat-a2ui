/**
 * <ot-a2ui-surface> Light-DOM Web Component.
 * Drop into any HTML page with Oat CSS — zero framework or bundler required.
 */

import type { AgentToRendererMessage, RendererToAgentMessage } from '../core/types.js';
import { A2UIHost, type A2UIHostOptions, type SurfaceState } from '../core/surface.js';
import { mountSurface, type MountedSurface } from './reconciler.js';
import type { DomCatalog, DomComponentRenderer } from './types.js';

let defaultCatalogs: DomCatalog[] = [];
let defaultNormalizer: A2UIHostOptions<DomComponentRenderer>['normalizeMessage'];

export function configureA2UIDefaults(options: {
  catalogs?: DomCatalog[];
  normalizeMessage?: A2UIHostOptions<DomComponentRenderer>['normalizeMessage'];
}): void {
  if (options.catalogs) defaultCatalogs = [...options.catalogs];
  if (options.normalizeMessage) defaultNormalizer = options.normalizeMessage;
}

const BaseHTMLElement = (
  typeof HTMLElement !== 'undefined' ? HTMLElement : class {}
) as typeof HTMLElement;

export class OtA2UISurfaceElement extends BaseHTMLElement {
  static get observedAttributes(): string[] {
    return ['surface-id', 'src'];
  }

  private _host: A2UIHost<DomComponentRenderer> | null = null;
  private mounted = new Map<string, { el: HTMLElement; handle: MountedSurface }>();
  private hostUnsubs: Array<() => void> = [];
  private abortController: AbortController | null = null;

  get host(): A2UIHost<DomComponentRenderer> {
    if (!this._host) {
      this.attachHost(
        new A2UIHost<DomComponentRenderer>({
          catalogs: defaultCatalogs,
          ...(defaultNormalizer ? { normalizeMessage: defaultNormalizer } : {}),
        }),
      );
    }
    return this._host!;
  }

  set host(nextHost: A2UIHost<DomComponentRenderer>) {
    this.attachHost(nextHost);
  }

  get surfaceIdFilter(): string | null {
    return this.getAttribute('surface-id');
  }

  connectedCallback(): void {
    // Ensure host is wired up
    void this.host;
    const src = this.getAttribute('src');
    if (src) {
      void this.connect(src);
    }
  }

  disconnectedCallback(): void {
    this.disconnect();
    this.clearMounted();
  }

  attributeChangedCallback(name: string, oldVal: string | null, newVal: string | null): void {
    if (oldVal === newVal) return;
    if (name === 'src' && this.isConnected) {
      this.disconnect();
      if (newVal) void this.connect(newVal);
    } else if (name === 'surface-id' && this._host) {
      this.remountExisting();
    }
  }

  attachHost(host: A2UIHost<DomComponentRenderer>): void {
    for (const fn of this.hostUnsubs) fn();
    this.hostUnsubs = [];
    this.clearMounted();

    this._host = host;

    this.hostUnsubs.push(
      host.onSurfaceCreate((surface) => this.handleSurfaceCreate(surface)),
      host.onSurfaceDelete((surfaceId) => this.handleSurfaceDelete(surfaceId)),
      host.onOutbound((msg) => this.handleOutbound(msg)),
    );

    this.remountExisting();
  }

  /** Feed a single message object, array of messages, or raw JSONL/SSE chunk string. */
  feed(input: AgentToRendererMessage | AgentToRendererMessage[] | string | unknown): void {
    if (typeof input === 'string') {
      this.host.feedChunk(input);
    } else if (Array.isArray(input)) {
      this.host.processMessages(input);
    } else {
      this.host.processMessage(input);
    }
  }

  /** Consume a Web ReadableStream (SSE or NDJSON). */
  async consumeStream(stream: ReadableStream<Uint8Array | string>): Promise<void> {
    await this.host.consumeStream(stream);
  }

  /** Connect to an HTTP SSE / JSONL stream endpoint. */
  async connect(url: string, init?: RequestInit): Promise<void> {
    this.disconnect();
    this.abortController = new AbortController();
    const res = await fetch(url, {
      ...init,
      signal: this.abortController.signal,
      headers: {
        Accept: 'text/event-stream, application/x-ndjson, application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      this.host.emitError('INVALID_MESSAGE', `Stream request failed with HTTP ${res.status}`);
      return;
    }
    if (res.body) {
      await this.host.consumeStream(res.body);
    } else {
      this.host.feedChunk(await res.text());
      this.host.flushStream();
    }
  }

  disconnect(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  getSurface(surfaceId?: string): SurfaceState | undefined {
    const id = surfaceId ?? this.surfaceIdFilter ?? this.host.listSurfaces()[0]?.surfaceId;
    return id ? this.host.getSurface(id) : undefined;
  }

  private remountExisting(): void {
    this.clearMounted();
    if (!this._host) return;
    for (const surface of this._host.listSurfaces()) {
      this.handleSurfaceCreate(surface);
    }
  }

  private handleSurfaceCreate(surface: SurfaceState): void {
    const filter = this.surfaceIdFilter;
    if (filter && surface.surfaceId !== filter) return;
    if (this.mounted.has(surface.surfaceId)) return;

    const wrapper = this.ownerDocument.createElement('div');
    wrapper.className = 'ot-a2ui-surface-container';
    this.appendChild(wrapper);

    const handle = mountSurface(surface, this._host!, wrapper);
    this.mounted.set(surface.surfaceId, { el: wrapper, handle });

    this.dispatchEvent(
      new CustomEvent('a2ui-surface-create', {
        bubbles: true,
        composed: true,
        detail: { surfaceId: surface.surfaceId, surface },
      }),
    );
  }

  private handleSurfaceDelete(surfaceId: string): void {
    const entry = this.mounted.get(surfaceId);
    if (!entry) return;
    entry.handle.dispose();
    entry.el.remove();
    this.mounted.delete(surfaceId);

    this.dispatchEvent(
      new CustomEvent('a2ui-surface-delete', {
        bubbles: true,
        composed: true,
        detail: { surfaceId },
      }),
    );
  }

  private handleOutbound(msg: RendererToAgentMessage): void {
    this.dispatchEvent(
      new CustomEvent('a2ui-message', {
        bubbles: true,
        composed: true,
        detail: msg,
      }),
    );

    if ('action' in msg) {
      this.dispatchEvent(
        new CustomEvent('a2ui-action', {
          bubbles: true,
          composed: true,
          detail: msg.action,
        }),
      );
    } else if ('error' in msg) {
      this.dispatchEvent(
        new CustomEvent('a2ui-error', {
          bubbles: true,
          composed: true,
          detail: msg.error,
        }),
      );
    }
  }

  private clearMounted(): void {
    for (const entry of this.mounted.values()) {
      entry.handle.dispose();
      entry.el.remove();
    }
    this.mounted.clear();
  }
}

export function defineA2UISurfaceElement(tagName = 'ot-a2ui-surface'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, OtA2UISurfaceElement);
  }
}
