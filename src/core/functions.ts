/**
 * A2UI v1.0 FunctionRegistry, Dynamic* expression evaluator, CheckRule validation,
 * URL sanitization, and all 14 Basic Catalog standard functions.
 */

import {
  BASIC_CATALOG_ID,
  isDataBinding,
  isFunctionCall,
  type CheckRule,
  type EvalScope,
  type FunctionCall,
  type FunctionContext,
  type FunctionHandler,
  type ValidationResult,
} from './types.js';
import { resolvePointerPath, type DataModelStore } from './pointer.js';

const ALLOWED_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);

/**
 * Strict URL sanitizer blocking javascript:, vbscript:, data:, etc.
 * Allows https:, http:, mailto:, and relative paths (/..., ./..., ../..., #...).
 */
export function sanitizeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Allow safe relative references (reject protocol-relative //evil.com)
  if (
    (trimmed.startsWith('/') && !trimmed.startsWith('//')) ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Coerce any resolved value to boolean per A2UI v1.0 DynamicBoolean rules:
 * ValidationResult ({ valid: boolean }) coerces to `result.valid`.
 */
export function coerceDynamicBoolean(value: unknown): boolean {
  if (value && typeof value === 'object' && !Array.isArray(value) && 'valid' in value) {
    const v = (value as { valid?: unknown }).valid;
    if (typeof v === 'boolean') return v;
  }
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0 && !Number.isNaN(value);
  if (typeof value === 'string') return value.length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.keys(value).length > 0;
  return false;
}

export function extractValidationResult(
  value: unknown,
  fallbackMessage?: string,
): ValidationResult {
  if (value && typeof value === 'object' && !Array.isArray(value) && 'valid' in value) {
    const v = value as { valid?: unknown; message?: unknown };
    if (typeof v.valid === 'boolean') {
      const msg =
        typeof v.message === 'string' && v.message.length > 0
          ? v.message
          : fallbackMessage;
      return msg ? { valid: v.valid, message: msg } : { valid: v.valid };
    }
  }
  const valid = coerceDynamicBoolean(value);
  return fallbackMessage && !valid ? { valid, message: fallbackMessage } : { valid };
}

/** Data paths read by `${/pointer}` or `{key}` placeholders (same syntax as formatString). */
function collectTemplatePaths(
  template: string,
  args: Record<string, unknown>,
  scope: EvalScope | undefined,
  out: Set<string>,
): void {
  for (const match of template.matchAll(/\$\{([^}]+)\}|\{([^}]+)\}/g)) {
    const key = (match[1] ?? match[2]!).trim();
    if (key === '@index' || (!key.startsWith('/') && key in args)) continue;
    out.add(resolvePointerPath(key, scope));
  }
}

/**
 * Collect all JSON Pointer paths referenced inside a Dynamic* value or nested args.
 */
export function collectBindingPaths(
  value: unknown,
  scope?: EvalScope,
  out = new Set<string>(),
): Set<string> {
  if (isDataBinding(value)) {
    const resolved = resolvePointerPath(value['@path'], scope);
    if (resolved !== '@index') out.add(resolved);
    return out;
  }
  if (isFunctionCall(value)) {
    if (value.args) {
      for (const argVal of Object.values(value.args)) {
        if (typeof argVal === 'string') collectTemplatePaths(argVal, value.args, scope, out);
        else collectBindingPaths(argVal, scope, out);
      }
    }
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectBindingPaths(item, scope, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectBindingPaths(v, scope, out);
    }
  }
  return out;
}

export class FunctionRegistry {
  private readonly scoped = new Map<string, Map<string, FunctionHandler>>();
  private readonly fallback = new Map<string, FunctionHandler>();

  register(name: string, handler: FunctionHandler, catalogId?: string): void {
    if (catalogId) {
      let map = this.scoped.get(catalogId);
      if (!map) {
        map = new Map();
        this.scoped.set(catalogId, map);
      }
      map.set(name, handler);
    }
    if (!this.fallback.has(name) || !catalogId) {
      this.fallback.set(name, handler);
    }
  }

  registerAll(handlers: Record<string, FunctionHandler>, catalogId?: string): void {
    for (const [name, fn] of Object.entries(handlers)) {
      this.register(name, fn, catalogId);
    }
  }

  resolve(name: string, catalogId?: string): FunctionHandler | undefined {
    if (catalogId) {
      const hit = this.scoped.get(catalogId)?.get(name);
      if (hit) return hit;
    }
    return this.fallback.get(name);
  }

  has(name: string, catalogId?: string): boolean {
    return this.resolve(name, catalogId) !== undefined;
  }

  /** Synchronously evaluate a Dynamic* expression (literal, @path, or @call). */
  evaluateSync(
    value: unknown,
    store: DataModelStore,
    ctx: FunctionContext,
    defaultCatalogId?: string,
  ): unknown {
    if (isDataBinding(value)) {
      return store.get(value['@path'], ctx.scope);
    }
    if (isFunctionCall(value)) {
      return this.invokeSync(value, store, ctx, defaultCatalogId);
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.evaluateSync(item, store, ctx, defaultCatalogId));
    }
    if (value && typeof value === 'object') {
      const resolved: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        resolved[k] = this.evaluateSync(v, store, ctx, defaultCatalogId);
      }
      return resolved;
    }
    return value;
  }

  invokeSync(
    call: FunctionCall,
    store: DataModelStore,
    ctx: FunctionContext,
    defaultCatalogId?: string,
  ): unknown {
    const fn = this.resolve(call['@call'], call.catalogId ?? defaultCatalogId);
    if (!fn) {
      throw new Error(`Unknown A2UI function "${call['@call']}"`);
    }
    const resolvedArgs: Record<string, unknown> = {};
    if (call.args) {
      for (const [k, v] of Object.entries(call.args)) {
        resolvedArgs[k] = this.evaluateSync(v, store, ctx, defaultCatalogId);
      }
    }
    return fn(resolvedArgs, ctx);
  }

  async invokeAsync(
    call: FunctionCall,
    store: DataModelStore,
    ctx: FunctionContext,
    defaultCatalogId?: string,
  ): Promise<unknown> {
    const fn = this.resolve(call['@call'], call.catalogId ?? defaultCatalogId);
    if (!fn) {
      throw new Error(`Unknown A2UI function "${call['@call']}"`);
    }
    const resolvedArgs: Record<string, unknown> = {};
    if (call.args) {
      for (const [k, v] of Object.entries(call.args)) {
        resolvedArgs[k] = this.evaluateSync(v, store, ctx, defaultCatalogId);
      }
    }
    return await fn(resolvedArgs, ctx);
  }

  /** Evaluate an array of CheckRules on an input component. */
  evaluateChecks(
    checks: readonly CheckRule[] | undefined,
    store: DataModelStore,
    ctx: FunctionContext,
    defaultCatalogId?: string,
  ): ValidationResult {
    if (!checks || checks.length === 0) return { valid: true };
    for (const rule of checks) {
      const customMessage =
        rule.message !== undefined
          ? String(this.evaluateSync(rule.message, store, ctx, defaultCatalogId) ?? '')
          : undefined;

      const expr = rule.condition !== undefined ? rule.condition : rule;
      const raw = this.evaluateSync(expr, store, ctx, defaultCatalogId);
      const res = extractValidationResult(raw, customMessage);
      if (!res.valid) return res;
    }
    return { valid: true };
  }
}

/* ============================================================================
 * Standard 14 A2UI v1.0 Basic Catalog Functions
 * ========================================================================== */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const basicStandardFunctions: Record<string, FunctionHandler> = {
  required(args): ValidationResult {
    const val = args.value;
    const ok =
      val !== null &&
      val !== undefined &&
      !(typeof val === 'string' && val.trim().length === 0) &&
      !(Array.isArray(val) && val.length === 0);
    return ok ? { valid: true } : { valid: false, message: 'This field is required.' };
  },

  regex(args): ValidationResult {
    const val = args.value;
    const pattern = args.pattern;
    if (typeof pattern !== 'string') {
      return { valid: false, message: 'Invalid validation pattern.' };
    }
    if (val === null || val === undefined || val === '') return { valid: true };
    try {
      const re = new RegExp(pattern, typeof args.flags === 'string' ? args.flags : undefined);
      const ok = re.test(String(val));
      return ok ? { valid: true } : { valid: false, message: 'Value does not match required format.' };
    } catch {
      return { valid: false, message: 'Invalid regular expression.' };
    }
  },

  length(args): ValidationResult {
    const val = args.value;
    const len = typeof val === 'string' || Array.isArray(val) ? val.length : 0;
    const min = typeof args.min === 'number' ? args.min : undefined;
    const max = typeof args.max === 'number' ? args.max : undefined;
    if (min !== undefined && len < min) {
      return { valid: false, message: `Must be at least ${min} characters.` };
    }
    if (max !== undefined && len > max) {
      return { valid: false, message: `Must be at most ${max} characters.` };
    }
    return { valid: true };
  },

  numeric(args): ValidationResult {
    const raw = args.value;
    if (raw === null || raw === undefined || raw === '') return { valid: true };
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isNaN(num) || !Number.isFinite(num)) {
      return { valid: false, message: 'Must be a valid number.' };
    }
    const min = typeof args.min === 'number' ? args.min : undefined;
    const max = typeof args.max === 'number' ? args.max : undefined;
    if (min !== undefined && num < min) {
      return { valid: false, message: `Must be at least ${min}.` };
    }
    if (max !== undefined && num > max) {
      return { valid: false, message: `Must be at most ${max}.` };
    }
    return { valid: true };
  },

  email(args): ValidationResult {
    const raw = args.value;
    if (raw === null || raw === undefined || raw === '') return { valid: true };
    const ok = typeof raw === 'string' && EMAIL_RE.test(raw.trim());
    return ok ? { valid: true } : { valid: false, message: 'Enter a valid email address.' };
  },

  formatString(args, ctx): string {
    const template = String(args.value ?? args.template ?? '');
    // Replace ${/pointer} or ${key} or {key}
    return template.replace(/\$\{([^}]+)\}|\{([^}]+)\}/g, (_match, dollarKey, braceKey) => {
      const key = String(dollarKey ?? braceKey).trim();
      if (key.startsWith('/') || key === '@index') {
        const v = ctx.getData(key);
        return v === undefined || v === null ? '' : String(v);
      }
      if (key in args) {
        const v = args[key];
        return v === undefined || v === null ? '' : String(v);
      }
      const fromData = ctx.getData(key);
      return fromData === undefined || fromData === null ? '' : String(fromData);
    });
  },

  formatNumber(args): string {
    const num = Number(args.value);
    if (Number.isNaN(num)) return '';
    const locale = typeof args.locale === 'string' ? args.locale : undefined;
    const decimals = typeof args.decimals === 'number' ? args.decimals : undefined;
    const grouping = typeof args.grouping === 'boolean' ? args.grouping : true;
    const opts: Intl.NumberFormatOptions = { useGrouping: grouping };
    if (decimals !== undefined) {
      opts.minimumFractionDigits = decimals;
      opts.maximumFractionDigits = decimals;
    }
    return new Intl.NumberFormat(locale, opts).format(num);
  },

  formatCurrency(args): string {
    const num = Number(args.value);
    if (Number.isNaN(num)) return '';
    const currency = typeof args.currency === 'string' ? args.currency : 'USD';
    const locale = typeof args.locale === 'string' ? args.locale : undefined;
    const decimals = typeof args.decimals === 'number' ? args.decimals : undefined;
    const opts: Intl.NumberFormatOptions = {
      style: 'currency',
      currency,
    };
    if (decimals !== undefined) {
      opts.minimumFractionDigits = decimals;
      opts.maximumFractionDigits = decimals;
    }
    try {
      return new Intl.NumberFormat(locale, opts).format(num);
    } catch {
      return `${currency} ${num.toFixed(decimals ?? 2)}`;
    }
  },

  formatDate(args): string {
    const raw = args.value;
    if (raw === null || raw === undefined || raw === '') return '';
    const date = raw instanceof Date ? raw : new Date(String(raw));
    if (Number.isNaN(date.getTime())) return String(raw);
    const locale = typeof args.locale === 'string' ? args.locale : undefined;
    const format = typeof args.format === 'string' ? args.format : 'medium';

    if (format === 'iso') return date.toISOString();
    if (format === 'short' || format === 'medium' || format === 'long' || format === 'full') {
      return new Intl.DateTimeFormat(locale, { dateStyle: format }).format(date);
    }
    if (format === 'datetime') {
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
        date,
      );
    }
    if (format === 'time') {
      return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
  },

  pluralize(args): string {
    const count = Number(args.value ?? args.count ?? 0);
    const locale = typeof args.locale === 'string' ? args.locale : undefined;
    const category = new Intl.PluralRules(locale).select(count);
    if (count === 0 && typeof args.zero === 'string') return args.zero;
    const exact = args[category];
    if (typeof exact === 'string') return exact;
    if (typeof args.other === 'string') return args.other;
    return String(count);
  },

  openUrl(args, ctx): void {
    const safe = sanitizeUrl(args.url);
    if (!safe) {
      throw new Error(`Blocked unsafe URL in openUrl: "${String(args.url ?? '')}"`);
    }
    if (ctx.openUrl) {
      ctx.openUrl(safe);
    } else if (typeof globalThis.window !== 'undefined' && typeof globalThis.window.open === 'function') {
      globalThis.window.open(safe, '_blank', 'noopener,noreferrer');
    }
  },

  and(args): boolean {
    const values = Array.isArray(args.values) ? args.values : Object.values(args);
    return values.every((v) => coerceDynamicBoolean(v));
  },

  or(args): boolean {
    const values = Array.isArray(args.values) ? args.values : Object.values(args);
    return values.some((v) => coerceDynamicBoolean(v));
  },

  not(args): boolean {
    return !coerceDynamicBoolean(args.value);
  },
};

export function createDefaultFunctionRegistry(): FunctionRegistry {
  const registry = new FunctionRegistry();
  registry.registerAll(basicStandardFunctions, BASIC_CATALOG_ID);
  return registry;
}
