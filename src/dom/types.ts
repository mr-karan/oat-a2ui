import type {
  AccessibilityAttributes,
  Action,
  Catalog,
  CheckRule,
  ChildList,
  ComponentNode,
  DynamicValue,
  EvalScope,
  ValidationResult,
} from '../core/types.js';
import type { A2UIHost, SurfaceState } from '../core/surface.js';

export interface DomRenderContext {
  readonly doc: Document;
  readonly host: A2UIHost<DomComponentRenderer>;
  readonly surface: SurfaceState;
  readonly scope: EvalScope;
  readonly ancestorIds: ReadonlySet<string>;
  /** Register a cleanup callback executed when this component unmounts or re-renders. */
  onDispose(fn: () => void): void;
  /** Synchronously evaluate a Dynamic* property against current dataModel & scope. */
  evalDynamic<T = unknown>(value: DynamicValue<T> | undefined): T | undefined;
  /** Bind a Dynamic* property reactively; calls `apply` immediately and whenever referenced paths change. */
  bindDynamic<T = unknown>(
    value: DynamicValue<T> | undefined,
    apply: (resolved: T | undefined) => void,
  ): void;
  /** Apply A2UI v1.0 `@accessibility` attributes reactively to an element. */
  bindAccessibility(el: HTMLElement, attrs: AccessibilityAttributes | undefined): void;
  /** Bind CheckRule validations to an input + error message element; returns trigger fn. */
  bindChecks(
    inputEl: HTMLElement,
    errorEl: HTMLElement,
    checks: readonly CheckRule[] | undefined,
  ): () => ValidationResult;
  /** Render a single referenced child ComponentId (supports out-of-order streaming slots). */
  renderChild(componentId: string | undefined, overrideScope?: EvalScope): Node;
  /** Render a static or template ChildList into a container element with keyed reconciliation. */
  renderChildren(container: HTMLElement, children: ChildList | undefined): void;
  /** Write a value back to a two-way bound `@path` (or plain path string). */
  writeData(bindingOrPath: unknown, value: unknown): void;
  /** Execute an A2UI Action (event or local/remote functionCall). */
  executeAction(sourceComponentId: string, action: Action): Promise<unknown>;
  /** Apply A2UI `weight` flex sizing if specified on a component node. */
  applyWeight(el: HTMLElement, node: ComponentNode): void;
}

export type DomComponentRenderer = (
  node: ComponentNode,
  ctx: DomRenderContext,
) => HTMLElement;

export type DomCatalog = Catalog<DomComponentRenderer>;
