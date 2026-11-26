/**
 * <ot-a2ui-inspector> Light-DOM DevTools Web Component styled purely by Oat.
 * Inspect live Wire Stream, editable Data Model, Component Graph, and Actions/Errors.
 */

import type { AgentToRendererMessage, RendererToAgentMessage } from '../core/types.js';
import type { A2UIHost } from '../core/surface.js';
import type { DomComponentRenderer } from './types.js';
import type { OtA2UISurfaceElement } from './element.js';

type InspectorTab = 'wire' | 'model' | 'graph' | 'outbound';

const BaseHTMLElement = (
  typeof HTMLElement !== 'undefined' ? HTMLElement : class {}
) as typeof HTMLElement;

export class OtA2UIInspectorElement extends BaseHTMLElement {
  static get observedAttributes(): string[] {
    return ['for'];
  }

  private activeTab: InspectorTab = 'wire';
  private host: A2UIHost<DomComponentRenderer> | null = null;
  private unsubs: Array<() => void> = [];
  private surfaceUnsubs: Array<() => void> = [];
  private wireLog: AgentToRendererMessage[] = [];
  private outboundLog: RendererToAgentMessage[] = [];
  private bodyEl: HTMLElement | null = null;
  private tabButtons = new Map<InspectorTab, HTMLButtonElement>();
  private outboundBadge: HTMLSpanElement | null = null;

  connectedCallback(): void {
    this.classList.add('ot-a2ui-inspector', 'card');
    this.renderShell();
    const targetId = this.getAttribute('for');
    if (targetId) {
      const target = this.ownerDocument.getElementById(targetId) as OtA2UISurfaceElement | null;
      if (target && target.host) {
        this.attach(target.host);
      }
    }
  }

  disconnectedCallback(): void {
    this.detach();
  }

  attributeChangedCallback(name: string, oldVal: string | null, newVal: string | null): void {
    if (name === 'for' && oldVal !== newVal && this.isConnected && newVal) {
      const target = this.ownerDocument.getElementById(newVal) as OtA2UISurfaceElement | null;
      if (target && target.host) this.attach(target.host);
    }
  }

  attach(host: A2UIHost<DomComponentRenderer>): void {
    this.detach();
    this.host = host;

    this.unsubs.push(
      host.onInbound((msg) => {
        this.wireLog.unshift(msg);
        if (this.wireLog.length > 50) this.wireLog.pop();
        this.refresh();
      }),
      host.onOutbound((msg) => {
        this.outboundLog.unshift(msg);
        if (this.outboundLog.length > 50) this.outboundLog.pop();
        if (this.outboundBadge) {
          this.outboundBadge.textContent = String(this.outboundLog.length);
        }
        this.refresh();
      }),
      host.onSurfaceCreate((surface) => {
        this.watchSurface(surface);
        this.refresh();
      }),
      host.onSurfaceDelete(() => this.refresh()),
    );

    for (const surface of host.listSurfaces()) {
      this.watchSurface(surface);
    }
    this.refresh();
  }

  clearLogs(): void {
    this.wireLog = [];
    this.outboundLog = [];
    if (this.outboundBadge) this.outboundBadge.textContent = '0';
    this.refresh();
  }

  detach(): void {
    for (const fn of this.unsubs) fn();
    for (const fn of this.surfaceUnsubs) fn();
    this.unsubs = [];
    this.surfaceUnsubs = [];
    this.host = null;
  }

  private watchSurface(surface: {
    dataModel: { subscribeAny: (fn: () => void) => () => void };
    onComponentsChange: (fn: () => void) => () => void;
  }): void {
    this.surfaceUnsubs.push(
      surface.dataModel.subscribeAny(() => {
        if (this.activeTab === 'model') this.refresh();
      }),
      surface.onComponentsChange(() => {
        if (this.activeTab === 'graph') this.refresh();
      }),
    );
  }

  private renderShell(): void {
    const doc = this.ownerDocument;
    this.textContent = '';

    const header = doc.createElement('header');
    header.className = 'ot-a2ui-inspector-head hstack justify-between';

    const title = doc.createElement('strong');
    title.textContent = 'A2UI Inspector';
    header.appendChild(title);

    const tablist = doc.createElement('div');
    tablist.setAttribute('role', 'tablist');
    tablist.className = 'hstack gap-1';

    const tabs: Array<{ id: InspectorTab; label: string }> = [
      { id: 'wire', label: 'Wire' },
      { id: 'model', label: 'Data Model' },
      { id: 'graph', label: 'Graph' },
      { id: 'outbound', label: 'Actions' },
    ];

    for (const t of tabs) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(t.id === this.activeTab));
      btn.dataset.variant = t.id === this.activeTab ? '' : 'secondary';
      btn.className = 'ot-a2ui-inspector-tab';
      btn.textContent = t.label;
      if (t.id === 'outbound') {
        const badge = doc.createElement('span');
        badge.className = 'badge';
        badge.textContent = String(this.outboundLog.length);
        btn.appendChild(badge);
        this.outboundBadge = badge;
      }
      btn.addEventListener('click', () => {
        this.activeTab = t.id;
        this.syncTabButtons();
        this.refresh();
      });
      this.tabButtons.set(t.id, btn);
      tablist.appendChild(btn);
    }

    header.appendChild(tablist);
    this.appendChild(header);

    const body = doc.createElement('div');
    body.className = 'ot-a2ui-inspector-body';
    this.bodyEl = body;
    this.appendChild(body);
  }

  private syncTabButtons(): void {
    for (const [id, btn] of this.tabButtons) {
      const active = id === this.activeTab;
      btn.setAttribute('aria-selected', String(active));
      if (active) btn.removeAttribute('data-variant');
      else btn.dataset.variant = 'secondary';
    }
  }

  private refresh(): void {
    if (!this.bodyEl) return;
    const doc = this.ownerDocument;
    this.bodyEl.textContent = '';

    if (!this.host) {
      const p = doc.createElement('p');
      p.className = 'text-light';
      p.textContent = 'No A2UIHost attached.';
      this.bodyEl.appendChild(p);
      return;
    }

    if (this.activeTab === 'wire') {
      this.renderJson(
        this.wireLog.length > 0
          ? this.wireLog
          : { info: 'Waiting for agent_to_renderer messages...' },
      );
      return;
    }

    if (this.activeTab === 'outbound') {
      this.renderJson(
        this.outboundLog.length > 0
          ? this.outboundLog
          : { info: 'Interact with a surface to emit renderer_to_agent messages.' },
      );
      return;
    }

    const surfaces = this.host.listSurfaces();
    if (surfaces.length === 0) {
      const p = doc.createElement('p');
      p.className = 'text-light';
      p.textContent = 'No active surfaces.';
      this.bodyEl.appendChild(p);
      return;
    }

    if (this.activeTab === 'model') {
      const models: Record<string, unknown> = {};
      for (const s of surfaces) models[s.surfaceId] = s.dataModel.snapshot();
      this.renderJson(surfaces.length === 1 ? surfaces[0]!.dataModel.snapshot() : models);
      return;
    }

    // Graph view
    const summary: Record<string, unknown> = {};
    for (const s of surfaces) {
      summary[s.surfaceId] = s.getAllComponents().map((c) => ({
        id: c.id,
        component: c.component,
        ...(c['@catalogId'] ? { '@catalogId': c['@catalogId'] } : {}),
      }));
    }
    this.renderJson(summary);
  }

  private renderJson(data: unknown): void {
    if (!this.bodyEl) return;
    const doc = this.ownerDocument;
    const pre = doc.createElement('pre');
    pre.className = 'ot-a2ui-inspector-pre';
    const code = doc.createElement('code');
    code.textContent = JSON.stringify(data, null, 2);
    pre.appendChild(code);
    this.bodyEl.appendChild(pre);
  }
}

export function defineA2UIInspectorElement(tagName = 'ot-a2ui-inspector'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, OtA2UIInspectorElement);
  }
}
