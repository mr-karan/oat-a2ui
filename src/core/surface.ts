/**
 * SurfaceStore & A2UIHost: manages A2UI v1.0 surfaces, component graphs,
 * catalog validation, cycle detection, actions, and bidirectional RPC.
 */

import {
  A2UI_VERSION,
  BASIC_CATALOG_ID,
  isChildTemplate,
  type Action,
  type ActionMessage,
  type AgentToRendererMessage,
  type CallAgentFunctionMessage,
  type Catalog,
  type ComponentNode,
  type CreateSurfaceMessage,
  type ErrorCode,
  type ErrorMessage,
  type EvalScope,
  type FunctionCall,
  type FunctionContext,
  type RendererCapabilities,
  type RendererFunctionResponseMessage,
  type RendererToAgentMessage,
  type SurfaceMetadata,
} from './types.js';
import { DataModelStore } from './pointer.js';
import { createDefaultFunctionRegistry, type FunctionRegistry } from './functions.js';
import { JsonlStreamParser, readA2UIStream } from './stream.js';

export type ComponentListener = (node: ComponentNode | undefined) => void;
export type SurfaceChangeListener = (changedIds: readonly string[]) => void;

export interface SurfaceInit {
  readonly surfaceId: string;
  readonly catalogId: string;
  readonly sendDataModel: boolean;
  readonly metadata?: SurfaceMetadata;
  readonly dataModel?: Record<string, unknown>;
}

export class SurfaceState {
  readonly surfaceId: string;
  readonly catalogId: string;
  readonly sendDataModel: boolean;
  readonly metadata?: SurfaceMetadata;
  readonly dataModel: DataModelStore;

  private readonly components = new Map<string, ComponentNode>();
  private readonly componentListeners = new Map<string, Set<ComponentListener>>();
  private readonly changeListeners = new Set<SurfaceChangeListener>();
  private readonly deleteListeners = new Set<() => void>();
  private deleted = false;

  constructor(init: SurfaceInit) {
    this.surfaceId = init.surfaceId;
    this.catalogId = init.catalogId;
    this.sendDataModel = init.sendDataModel;
    if (init.metadata) this.metadata = init.metadata;
    this.dataModel = new DataModelStore(init.dataModel);
  }

  get isDeleted(): boolean {
    return this.deleted;
  }

  getComponent(id: string): ComponentNode | undefined {
    return this.components.get(id);
  }

  getAllComponents(): ComponentNode[] {
    return [...this.components.values()];
  }

  hasRoot(): boolean {
    return this.components.has('root');
  }

  upsertComponents(nodes: readonly ComponentNode[]): string[] {
    const changed: string[] = [];
    for (const node of nodes) {
      this.components.set(node.id, node);
      changed.push(node.id);
    }
    for (const id of changed) {
      const set = this.componentListeners.get(id);
      if (set) {
        const node = this.components.get(id);
        for (const fn of [...set]) fn(node);
      }
    }
    for (const fn of [...this.changeListeners]) fn(changed);
    return changed;
  }

  /** Detect circular ComponentId references starting from rootId. */
  detectCycle(startId: string): string[] | null {
    const visited = new Set<string>();
    const stack = new Set<string>();
    const trail: string[] = [];

    const walk = (id: string): string[] | null => {
      if (stack.has(id)) {
        const idx = trail.indexOf(id);
        return [...trail.slice(idx), id];
      }
      if (visited.has(id)) return null;
      const node = this.components.get(id);
      if (!node) return null;

      visited.add(id);
      stack.add(id);
      trail.push(id);

      for (const childId of extractChildIds(node)) {
        const cycle = walk(childId);
        if (cycle) return cycle;
      }

      trail.pop();
      stack.delete(id);
      return null;
    };

    return walk(startId);
  }

  onComponent(id: string, listener: ComponentListener): () => void {
    let set = this.componentListeners.get(id);
    if (!set) {
      set = new Set();
      this.componentListeners.set(id, set);
    }
    set.add(listener);
    return () => {
      set.delete(listener);
      if (set.size === 0) this.componentListeners.delete(id);
    };
  }

  onComponentsChange(listener: SurfaceChangeListener): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  onDelete(listener: () => void): () => void {
    this.deleteListeners.add(listener);
    return () => this.deleteListeners.delete(listener);
  }

  markDeleted(): void {
    if (this.deleted) return;
    this.deleted = true;
    for (const fn of [...this.deleteListeners]) fn();
    this.componentListeners.clear();
    this.changeListeners.clear();
    this.deleteListeners.clear();
  }
}

/** Extract all directly referenced child ComponentIds from a ComponentNode. */
export function extractChildIds(node: ComponentNode): string[] {
  const ids: string[] = [];
  if (typeof node.child === 'string') ids.push(node.child);
  if (typeof node.trigger === 'string') ids.push(node.trigger);
  if (typeof node.content === 'string') ids.push(node.content);
  if (Array.isArray(node.children)) {
    for (const id of node.children) {
      if (typeof id === 'string') ids.push(id);
    }
  } else if (isChildTemplate(node.children)) {
    ids.push(node.children.componentId);
  }
  if (Array.isArray(node.tabs)) {
    for (const tab of node.tabs) {
      if (tab && typeof tab === 'object' && typeof (tab as Record<string, unknown>).child === 'string') {
        ids.push((tab as Record<string, unknown>).child as string);
      }
    }
  }
  if (Array.isArray(node.items)) {
    for (const item of node.items) {
      if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).child === 'string') {
        ids.push((item as Record<string, unknown>).child as string);
      }
    }
  }
  return ids;
}

export interface A2UIHostOptions<TRenderer = unknown> {
  readonly catalogs?: readonly Catalog<TRenderer>[];
  readonly functions?: FunctionRegistry;
  readonly onRendererMessage?: (message: RendererToAgentMessage) => void;
  readonly onSurfaceCreate?: (surface: SurfaceState) => void;
  readonly onSurfaceDelete?: (surfaceId: string) => void;
  /** Optional ingress transform (e.g. v0.9 -> v1.0 normalizer). */
  readonly normalizeMessage?: (raw: unknown) => AgentToRendererMessage | AgentToRendererMessage[];
  /** Custom openUrl handler (useful in non-browser tests or Electron/Tauri). */
  readonly openUrl?: (url: string) => void;
  /** Default timeout in ms for remote callAgentFunction RPCs. Default: 30000. */
  readonly agentCallTimeoutMs?: number;
}

interface PendingAgentCall {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class A2UIHost<TRenderer = unknown> {
  readonly functions: FunctionRegistry;
  private readonly catalogs = new Map<string, Catalog<TRenderer>>();
  private readonly surfaces = new Map<string, SurfaceState>();
  private readonly destroyedSurfaceIds = new Set<string>();
  private readonly pendingAgentCalls = new Map<string, PendingAgentCall>();
  private readonly surfaceCreateListeners = new Set<(surface: SurfaceState) => void>();
  private readonly surfaceDeleteListeners = new Set<(surfaceId: string) => void>();
  private readonly outboundListeners = new Set<(msg: RendererToAgentMessage) => void>();
  private readonly inboundListeners = new Set<(msg: AgentToRendererMessage) => void>();
  private readonly streamParser = new JsonlStreamParser();
  private readonly normalizeMessage?: (
    raw: unknown,
  ) => AgentToRendererMessage | AgentToRendererMessage[];
  private readonly openUrl?: (url: string) => void;
  private readonly agentCallTimeoutMs: number;
  private callCounter = 0;

  constructor(options: A2UIHostOptions<TRenderer> = {}) {
    this.functions = options.functions ?? createDefaultFunctionRegistry();
    this.agentCallTimeoutMs = options.agentCallTimeoutMs ?? 30_000;
    if (options.normalizeMessage) this.normalizeMessage = options.normalizeMessage;
    if (options.openUrl) this.openUrl = options.openUrl;
    if (options.onRendererMessage) this.outboundListeners.add(options.onRendererMessage);
    if (options.onSurfaceCreate) this.surfaceCreateListeners.add(options.onSurfaceCreate);
    if (options.onSurfaceDelete) this.surfaceDeleteListeners.add(options.onSurfaceDelete);
    if (options.catalogs) {
      for (const catalog of options.catalogs) this.registerCatalog(catalog);
    }
  }

  registerCatalog(catalog: Catalog<TRenderer>): void {
    this.catalogs.set(catalog.id, catalog);
    if (catalog.functions) {
      this.functions.registerAll(catalog.functions, catalog.id);
    }
  }

  getCatalog(catalogId: string): Catalog<TRenderer> | undefined {
    return this.catalogs.get(catalogId);
  }

  resolveComponentRenderer(
    componentName: string,
    catalogId: string,
  ): TRenderer | undefined {
    const exact = this.catalogs.get(catalogId)?.components[componentName];
    if (exact !== undefined) return exact;
    for (const cat of this.catalogs.values()) {
      if (cat.components[componentName] !== undefined) {
        return cat.components[componentName];
      }
    }
    return undefined;
  }

  hasComponent(componentName: string, catalogId: string): boolean {
    const exact = this.catalogs.get(catalogId);
    if (exact && componentName in exact.components) return true;
    for (const cat of this.catalogs.values()) {
      if (componentName in cat.components) return true;
    }
    return false;
  }

  getCapabilities(): RendererCapabilities {
    return {
      version: A2UI_VERSION,
      supportedCatalogIds: [...this.catalogs.keys()],
    };
  }

  getSurface(surfaceId: string): SurfaceState | undefined {
    return this.surfaces.get(surfaceId);
  }

  listSurfaces(): SurfaceState[] {
    return [...this.surfaces.values()];
  }

  onSurfaceCreate(fn: (surface: SurfaceState) => void): () => void {
    this.surfaceCreateListeners.add(fn);
    return () => this.surfaceCreateListeners.delete(fn);
  }

  onSurfaceDelete(fn: (surfaceId: string) => void): () => void {
    this.surfaceDeleteListeners.add(fn);
    return () => this.surfaceDeleteListeners.delete(fn);
  }

  onOutbound(fn: (msg: RendererToAgentMessage) => void): () => void {
    this.outboundListeners.add(fn);
    return () => this.outboundListeners.delete(fn);
  }

  onInbound(fn: (msg: AgentToRendererMessage) => void): () => void {
    this.inboundListeners.add(fn);
    return () => this.inboundListeners.delete(fn);
  }

  /** Feed a raw JSONL/SSE chunk string into the host. */
  feedChunk(chunk: string): void {
    try {
      const messages = this.streamParser.feed(chunk);
      for (const msg of messages) this.processMessage(msg);
    } catch (err) {
      this.emitError('INVALID_MESSAGE', `Failed to parse stream chunk: ${(err as Error).message}`);
    }
  }

  /** Flush remaining bytes from the incremental parser. */
  flushStream(): void {
    try {
      for (const msg of this.streamParser.flush()) this.processMessage(msg);
    } catch (err) {
      this.emitError('INVALID_MESSAGE', `Failed to flush stream: ${(err as Error).message}`);
    }
  }

  /** Consume a Web ReadableStream (e.g. fetch(url).body). */
  async consumeStream(stream: ReadableStream<Uint8Array | string>): Promise<void> {
    for await (const msg of readA2UIStream(stream)) {
      this.processMessage(msg);
    }
  }

  /** Process one Agent -> Renderer message (or array when normalized). */
  processMessage(raw: unknown): void {
    let normalized: AgentToRendererMessage | AgentToRendererMessage[];
    try {
      normalized = this.normalizeMessage
        ? this.normalizeMessage(raw)
        : (raw as AgentToRendererMessage);
    } catch (err) {
      this.emitError('INVALID_MESSAGE', (err as Error).message);
      return;
    }

    if (Array.isArray(normalized)) {
      for (const m of normalized) this.handleSingleMessage(m);
    } else {
      this.handleSingleMessage(normalized);
    }
  }

  processMessages(messages: readonly unknown[]): void {
    for (const msg of messages) this.processMessage(msg);
  }

  private handleSingleMessage(msg: AgentToRendererMessage): void {
    if (!msg || typeof msg !== 'object') {
      this.emitError('INVALID_MESSAGE', 'A2UI message must be a JSON object.');
      return;
    }
    if (msg.version !== A2UI_VERSION) {
      this.emitError(
        'VALIDATION_FAILED',
        `Unsupported A2UI protocol version "${String((msg as { version?: unknown }).version)}"; expected "${A2UI_VERSION}".`,
        undefined,
        '/version',
      );
      return;
    }

    for (const fn of [...this.inboundListeners]) fn(msg);

    if ('createSurface' in msg && msg.createSurface) {
      this.handleCreateSurface(msg.createSurface);
    } else if ('updateComponents' in msg && msg.updateComponents) {
      this.handleUpdateComponents(msg.updateComponents);
    } else if ('updateDataModel' in msg && msg.updateDataModel) {
      this.handleUpdateDataModel(msg.updateDataModel);
    } else if ('deleteSurface' in msg && msg.deleteSurface) {
      this.handleDeleteSurface(msg.deleteSurface.surfaceId);
    } else if ('callRendererFunction' in msg && msg.callRendererFunction) {
      void this.handleCallRendererFunction(msg.callRendererFunction);
    } else if ('agentFunctionResponse' in msg && msg.agentFunctionResponse) {
      this.handleAgentFunctionResponse(msg.agentFunctionResponse);
    } else {
      this.emitError('INVALID_MESSAGE', 'Unknown A2UI agent_to_renderer message envelope.');
    }
  }

  private handleCreateSurface(payload: CreateSurfaceMessage['createSurface']): void {
    const { surfaceId } = payload;
    if (!surfaceId || typeof surfaceId !== 'string') {
      this.emitError('VALIDATION_FAILED', 'createSurface.surfaceId must be a non-empty string.', undefined, '/createSurface/surfaceId');
      return;
    }
    if ('theme' in (payload as unknown as Record<string, unknown>)) {
      this.emitError(
        'VALIDATION_FAILED',
        'A2UI v1.0 createSurface forbids "theme"; styling defers to the host UI theme.',
        surfaceId,
        '/createSurface/theme',
      );
      return;
    }
    if (this.surfaces.has(surfaceId) || this.destroyedSurfaceIds.has(surfaceId)) {
      this.emitError(
        'DUPLICATE_SURFACE',
        `Surface "${surfaceId}" already existed; surfaceId must be globally unique for the renderer lifetime.`,
        surfaceId,
      );
      return;
    }

    const catalogId = payload.catalogId ?? BASIC_CATALOG_ID;
    const surfaceInit: SurfaceInit = {
      surfaceId,
      catalogId,
      sendDataModel: Boolean(payload.sendDataModel),
      ...(payload.metadata ? { metadata: payload.metadata } : {}),
      ...(payload.dataModel ? { dataModel: payload.dataModel } : {}),
    };
    const surface = new SurfaceState(surfaceInit);
    this.surfaces.set(surfaceId, surface);

    if (payload.components && payload.components.length > 0) {
      const validNodes = this.validateComponents(surface, payload.components);
      if (validNodes.length > 0) {
        surface.upsertComponents(validNodes);
        this.checkCycles(surface);
      }
    }

    for (const fn of [...this.surfaceCreateListeners]) fn(surface);
  }

  private handleUpdateComponents(payload: {
    surfaceId: string;
    components: readonly ComponentNode[];
  }): void {
    const surface = this.surfaces.get(payload.surfaceId);
    if (!surface) {
      this.emitError(
        'UNKNOWN_SURFACE',
        `Cannot updateComponents for unknown surface "${payload.surfaceId}".`,
        payload.surfaceId,
      );
      return;
    }
    if (!Array.isArray(payload.components) || payload.components.length === 0) {
      this.emitError(
        'VALIDATION_FAILED',
        'updateComponents.components must be a non-empty array.',
        payload.surfaceId,
        '/updateComponents/components',
      );
      return;
    }

    const validNodes = this.validateComponents(surface, payload.components);
    if (validNodes.length > 0) {
      surface.upsertComponents(validNodes);
      this.checkCycles(surface);
    }
  }

  private validateComponents(
    surface: SurfaceState,
    nodes: readonly ComponentNode[],
  ): ComponentNode[] {
    const accepted: ComponentNode[] = [];
    const enforceCatalog = this.catalogs.size > 0;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]!;
      if (!node || typeof node !== 'object' || typeof node.id !== 'string' || !node.id) {
        this.emitError(
          'VALIDATION_FAILED',
          'Component definition is missing a valid string "id".',
          surface.surfaceId,
          `/components/${i}/id`,
        );
        continue;
      }
      if (typeof node.component !== 'string' || !node.component) {
        this.emitError(
          'VALIDATION_FAILED',
          `Component "${node.id}" is missing a valid "component" type name.`,
          surface.surfaceId,
          `/components/${i}/component`,
        );
        continue;
      }
      if (node.component === 'Surface') {
        this.emitError(
          'VALIDATION_FAILED',
          'Component type "Surface" is reserved and cannot be instantiated in components.',
          surface.surfaceId,
          `/components/${i}/component`,
        );
        continue;
      }

      const targetCatalogId = node['@catalogId'] ?? surface.catalogId;
      if (enforceCatalog && !this.hasComponent(node.component, targetCatalogId)) {
        this.emitError(
          'UNKNOWN_COMPONENT',
          `Component "${node.component}" is not registered in catalog "${targetCatalogId}".`,
          surface.surfaceId,
          `/components/${i}/component`,
        );
        continue;
      }
      accepted.push(node);
    }

    // Validate catalog-level parent/child constraints if declared
    for (const parent of accepted) {
      const parentCatalog = this.catalogs.get(parent['@catalogId'] ?? surface.catalogId);
      const parentSpec = parentCatalog?.componentSpecs?.[parent.component];
      if (!parentSpec?.allowedChildren) continue;
      for (const childId of extractChildIds(parent)) {
        const child = accepted.find((n) => n.id === childId) ?? surface.getComponent(childId);
        if (child && !parentSpec.allowedChildren.includes(child.component)) {
          this.emitError(
            'UNALLOWED_CHILD',
            `Component "${child.component}" is not allowed inside "${parent.component}".`,
            surface.surfaceId,
            `/components/${parent.id}`,
          );
        }
      }
    }

    return accepted;
  }

  private checkCycles(surface: SurfaceState): void {
    if (!surface.hasRoot()) return;
    const cycle = surface.detectCycle('root');
    if (cycle) {
      this.emitError(
        'CYCLE_DETECTED',
        `Circular component reference detected: ${cycle.join(' -> ')}.`,
        surface.surfaceId,
      );
    }
  }

  private handleUpdateDataModel(payload: {
    surfaceId: string;
    path?: string;
    value?: unknown;
  }): void {
    const surface = this.surfaces.get(payload.surfaceId);
    if (!surface) {
      this.emitError(
        'UNKNOWN_SURFACE',
        `Cannot updateDataModel for unknown surface "${payload.surfaceId}".`,
        payload.surfaceId,
      );
      return;
    }
    const path = payload.path ?? '/';
    try {
      if (payload.value === undefined) {
        surface.dataModel.delete(path);
      } else {
        surface.dataModel.set(path, payload.value);
      }
    } catch (err) {
      this.emitError(
        'VALIDATION_FAILED',
        (err as Error).message,
        payload.surfaceId,
        path,
      );
    }
  }

  private handleDeleteSurface(surfaceId: string): void {
    const surface = this.surfaces.get(surfaceId);
    if (!surface) return;
    surface.markDeleted();
    this.surfaces.delete(surfaceId);
    this.destroyedSurfaceIds.add(surfaceId);
    for (const fn of [...this.surfaceDeleteListeners]) fn(surfaceId);
  }

  private async handleCallRendererFunction(payload: {
    surfaceId: string;
    functionCallId: string;
    callFunction: FunctionCall;
  }): Promise<void> {
    const surface = this.surfaces.get(payload.surfaceId);
    if (!surface) {
      this.emit({
        version: A2UI_VERSION,
        rendererFunctionResponse: {
          functionCallId: payload.functionCallId,
          error: {
            code: 'UNKNOWN_SURFACE',
            message: `Unknown surface "${payload.surfaceId}".`,
          },
        },
      });
      return;
    }

    const ctx = this.createFunctionContext(surface, { basePath: '/' });
    try {
      const value = await this.functions.invokeAsync(
        payload.callFunction,
        surface.dataModel,
        ctx,
        surface.catalogId,
      );
      const response: RendererFunctionResponseMessage = {
        version: A2UI_VERSION,
        rendererFunctionResponse: {
          functionCallId: payload.functionCallId,
          ...(value !== undefined ? { value } : {}),
        },
      };
      this.emit(response);
    } catch (err) {
      const response: RendererFunctionResponseMessage = {
        version: A2UI_VERSION,
        rendererFunctionResponse: {
          functionCallId: payload.functionCallId,
          error: {
            code: 'FUNCTION_ERROR',
            message: (err as Error).message,
          },
        },
      };
      this.emit(response);
    }
  }

  private handleAgentFunctionResponse(payload: {
    functionCallId: string;
    value?: unknown;
    error?: { code: string; message: string };
  }): void {
    const pending = this.pendingAgentCalls.get(payload.functionCallId);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pendingAgentCalls.delete(payload.functionCallId);
    if (payload.error) {
      pending.reject(new Error(`${payload.error.code}: ${payload.error.message}`));
    } else {
      pending.resolve(payload.value);
    }
  }

  createFunctionContext(surface: SurfaceState, scope: EvalScope): FunctionContext {
    return {
      surfaceId: surface.surfaceId,
      scope,
      getData: (path: string) => surface.dataModel.get(path, scope),
      ...(this.openUrl ? { openUrl: this.openUrl } : {}),
    };
  }

  /** Execute an Action (either action.event or action.functionCall). */
  async executeAction(
    surface: SurfaceState,
    sourceComponentId: string,
    action: Action,
    scope: EvalScope = { basePath: '/' },
  ): Promise<unknown> {
    const ctx = this.createFunctionContext(surface, scope);

    if (action.event) {
      const resolvedContext: Record<string, unknown> = {};
      if (action.event.context) {
        for (const [k, v] of Object.entries(action.event.context)) {
          resolvedContext[k] = this.functions.evaluateSync(
            v,
            surface.dataModel,
            ctx,
            surface.catalogId,
          );
        }
      }
      const message: ActionMessage = {
        version: A2UI_VERSION,
        action: {
          name: action.event.name,
          surfaceId: surface.surfaceId,
          sourceComponentId,
          timestamp: new Date().toISOString(),
          context: resolvedContext,
          ...(surface.sendDataModel
            ? { metadata: { dataModel: surface.dataModel.snapshot() } }
            : {}),
        },
      };
      this.emit(message);
      return message;
    }

    if (action.functionCall) {
      const fnName = action.functionCall['@call'];
      const targetCatalog = action.functionCall.catalogId ?? surface.catalogId;
      if (this.functions.has(fnName, targetCatalog)) {
        return await this.functions.invokeAsync(
          action.functionCall,
          surface.dataModel,
          ctx,
          surface.catalogId,
        );
      }
      // Fall back to remote agent function invocation via callAgentFunction
      return await this.callAgentFunction(surface, action.functionCall, scope);
    }

    return undefined;
  }

  /** Invoke a remote agent function and await correlated agentFunctionResponse. */
  callAgentFunction(
    surface: SurfaceState,
    call: FunctionCall,
    scope: EvalScope = { basePath: '/' },
  ): Promise<unknown> {
    const ctx = this.createFunctionContext(surface, scope);
    const resolvedArgs: Record<string, unknown> = {};
    if (call.args) {
      for (const [k, v] of Object.entries(call.args)) {
        resolvedArgs[k] = this.functions.evaluateSync(
          v,
          surface.dataModel,
          ctx,
          surface.catalogId,
        );
      }
    }

    const functionCallId = `ot-call-${++this.callCounter}-${Date.now().toString(36)}`;
    const message: CallAgentFunctionMessage = {
      version: A2UI_VERSION,
      callAgentFunction: {
        surfaceId: surface.surfaceId,
        functionCallId,
        callFunction: {
          '@call': call['@call'],
          ...(Object.keys(resolvedArgs).length > 0 ? { args: resolvedArgs } : {}),
          ...(call.catalogId ? { catalogId: call.catalogId } : {}),
        },
      },
    };

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingAgentCalls.delete(functionCallId);
        reject(new Error(`Timed out awaiting agentFunctionResponse for "${call['@call']}"`));
      }, this.agentCallTimeoutMs);

      this.pendingAgentCalls.set(functionCallId, { resolve, reject, timer });
      this.emit(message);
    });
  }

  emitError(
    code: ErrorCode,
    message: string,
    surfaceId?: string,
    path?: string,
  ): void {
    const errMsg: ErrorMessage = {
      version: A2UI_VERSION,
      error: {
        code,
        message,
        ...(surfaceId ? { surfaceId } : {}),
        ...(path ? { path } : {}),
      },
    };
    this.emit(errMsg);
  }

  private emit(msg: RendererToAgentMessage): void {
    for (const fn of [...this.outboundListeners]) {
      fn(msg);
    }
  }
}
