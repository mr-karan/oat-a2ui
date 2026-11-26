/**
 * A2UI v1.0 Protocol & Catalog TypeScript definitions.
 * Zero runtime dependencies.
 */

export const A2UI_VERSION = '1.0' as const;
export const BASIC_CATALOG_ID =
  'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json' as const;
export const OAT_CATALOG_ID = 'oat.ink:extended' as const;

export type A2UIVersion = typeof A2UI_VERSION;

/** RFC 6901 JSON Pointer reference into a surface's data model. */
export interface DataBinding {
  readonly '@path': string;
}

/** Declarative invocation of a catalog or remote function. */
export interface FunctionCall {
  readonly '@call': string;
  readonly args?: Record<string, unknown>;
  readonly catalogId?: string;
}

/** Value that may be a literal, a JSON Pointer binding, or a FunctionCall. */
export type DynamicValue<T = unknown> = T | DataBinding | FunctionCall;
export type DynamicString = DynamicValue<string>;
export type DynamicNumber = DynamicValue<number>;
export type DynamicBoolean = DynamicValue<boolean>;
export type DynamicStringList = DynamicValue<string[]>;

export interface ValidationResult {
  readonly valid: boolean;
  readonly message?: string;
}

export interface CheckRule {
  readonly condition?: DynamicBoolean;
  readonly message?: DynamicString;
  readonly '@call'?: string;
  readonly args?: Record<string, unknown>;
  readonly catalogId?: string;
}

export interface AccessibilityAttributes {
  readonly label?: DynamicString;
  readonly description?: DynamicString;
  readonly live?: 'off' | 'polite' | 'assertive';
  readonly hidden?: DynamicBoolean;
}

export interface ChildTemplate {
  readonly componentId: string;
  readonly path: string;
}

export type ChildList = readonly string[] | ChildTemplate;

export interface ActionEvent {
  readonly name: string;
  readonly context?: Record<string, unknown>;
}

export interface Action {
  readonly event?: ActionEvent;
  readonly functionCall?: FunctionCall;
}

export interface ComponentNode {
  readonly id: string;
  readonly component: string;
  readonly '@catalogId'?: string;
  readonly '@accessibility'?: AccessibilityAttributes;
  readonly weight?: number;
  readonly checks?: readonly CheckRule[];
  readonly [prop: string]: unknown;
}

export interface SurfaceMetadata {
  readonly extensions?: Record<string, unknown>;
}

/* ============================================================================
 * Agent -> Renderer Messages (agent_to_renderer.json)
 * ========================================================================== */

export interface CreateSurfacePayload {
  readonly surfaceId: string;
  readonly catalogId?: string;
  readonly sendDataModel?: boolean;
  readonly components?: readonly ComponentNode[];
  readonly dataModel?: Record<string, unknown>;
  readonly metadata?: SurfaceMetadata;
}

export interface CreateSurfaceMessage {
  readonly version: A2UIVersion;
  readonly createSurface: CreateSurfacePayload;
}

export interface UpdateComponentsMessage {
  readonly version: A2UIVersion;
  readonly updateComponents: {
    readonly surfaceId: string;
    readonly components: readonly ComponentNode[];
  };
}

export interface UpdateDataModelMessage {
  readonly version: A2UIVersion;
  readonly updateDataModel: {
    readonly surfaceId: string;
    readonly path?: string;
    readonly value?: unknown;
  };
}

export interface DeleteSurfaceMessage {
  readonly version: A2UIVersion;
  readonly deleteSurface: {
    readonly surfaceId: string;
  };
}

export interface CallRendererFunctionMessage {
  readonly version: A2UIVersion;
  readonly callRendererFunction: {
    readonly surfaceId: string;
    readonly functionCallId: string;
    readonly callFunction: FunctionCall;
  };
}

export interface FunctionResponsePayload {
  readonly functionCallId: string;
  readonly value?: unknown;
  readonly error?: {
    readonly code: string;
    readonly message: string;
  };
}

export interface AgentFunctionResponseMessage {
  readonly version: A2UIVersion;
  readonly agentFunctionResponse: FunctionResponsePayload;
}

export type AgentToRendererMessage =
  | CreateSurfaceMessage
  | UpdateComponentsMessage
  | UpdateDataModelMessage
  | DeleteSurfaceMessage
  | CallRendererFunctionMessage
  | AgentFunctionResponseMessage;

/* ============================================================================
 * Renderer -> Agent Messages (renderer_to_agent.json)
 * ========================================================================== */

export interface ActionMessage {
  readonly version: A2UIVersion;
  readonly action: {
    readonly name: string;
    readonly surfaceId: string;
    readonly sourceComponentId: string;
    readonly timestamp: string;
    readonly context: Record<string, unknown>;
    readonly metadata?: {
      readonly extensions?: Record<string, unknown>;
      readonly dataModel?: Record<string, unknown>;
    };
  };
}

export interface CallAgentFunctionMessage {
  readonly version: A2UIVersion;
  readonly callAgentFunction: {
    readonly surfaceId: string;
    readonly functionCallId: string;
    readonly callFunction: FunctionCall;
  };
}

export interface RendererFunctionResponseMessage {
  readonly version: A2UIVersion;
  readonly rendererFunctionResponse: FunctionResponsePayload;
}

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNALLOWED_PARENT'
  | 'UNALLOWED_CHILD'
  | 'UNKNOWN_COMPONENT'
  | 'UNKNOWN_SURFACE'
  | 'DUPLICATE_SURFACE'
  | 'CYCLE_DETECTED'
  | 'UNKNOWN_FUNCTION'
  | 'FUNCTION_ERROR'
  | 'INVALID_MESSAGE';

export interface ErrorMessage {
  readonly version: A2UIVersion;
  readonly error: {
    readonly code: ErrorCode | (string & {});
    readonly message: string;
    readonly surfaceId?: string;
    readonly path?: string;
    readonly functionCallId?: string;
  };
}

export type RendererToAgentMessage =
  | ActionMessage
  | CallAgentFunctionMessage
  | RendererFunctionResponseMessage
  | ErrorMessage;

/* ============================================================================
 * Runtime Evaluation, Scope, and Catalog Interfaces
 * ========================================================================== */

export interface EvalScope {
  /** Base JSON Pointer path for relative bindings inside a template ChildList. */
  readonly basePath: string;
  /** 0-based index when rendered inside a template ChildList (`@index`). */
  readonly index?: number;
}

export interface FunctionContext {
  readonly surfaceId: string;
  readonly scope: EvalScope;
  readonly getData: (path: string) => unknown;
  readonly openUrl?: (url: string) => void;
}

export type FunctionHandler = (
  args: Record<string, unknown>,
  ctx: FunctionContext,
) => unknown | Promise<unknown>;

export interface ComponentSpec {
  readonly name: string;
  readonly allowedParents?: readonly string[];
  readonly allowedChildren?: readonly string[];
}

export interface Catalog<TRenderer = unknown> {
  readonly id: string;
  readonly version?: string;
  readonly components: Record<string, TRenderer>;
  readonly componentSpecs?: Record<string, ComponentSpec>;
  readonly functions?: Record<string, FunctionHandler>;
}

export interface RendererCapabilities {
  readonly supportedCatalogIds: string[];
  readonly version: A2UIVersion;
}

export function isDataBinding(value: unknown): value is DataBinding {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>)['@path'] === 'string' &&
    Object.keys(value).length === 1
  );
}

export function isFunctionCall(value: unknown): value is FunctionCall {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>)['@call'] === 'string'
  );
}

export function isChildTemplate(value: unknown): value is ChildTemplate {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>).componentId === 'string' &&
    typeof (value as Record<string, unknown>).path === 'string'
  );
}
