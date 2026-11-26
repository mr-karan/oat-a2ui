/**
 * RFC 6901 JSON Pointer engine + reactive path-trie DataModelStore.
 * Strictly blocks prototype-pollution segments (__proto__, constructor, prototype).
 */

import type { EvalScope } from './types.js';

const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

export type PointerListener = (value: unknown, changedPath: string) => void;

export function unescapeSegment(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~');
}

export function escapeSegment(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

export function isSafeSegment(segment: string): boolean {
  return !FORBIDDEN_SEGMENTS.has(segment);
}

/**
 * Parse an RFC 6901 JSON Pointer into decoded path segments.
 * Root ("/" or "") returns [].
 */
export function parsePointer(pointer: string): string[] {
  if (pointer === '' || pointer === '/') return [];
  const normalized = pointer.startsWith('/') ? pointer.slice(1) : pointer;
  const parts = normalized.split('/').map(unescapeSegment);
  for (const part of parts) {
    if (!isSafeSegment(part)) {
      throw new Error(`Unsafe JSON Pointer segment "${part}" in "${pointer}"`);
    }
  }
  return parts;
}

export function formatPointer(segments: readonly string[]): string {
  if (segments.length === 0) return '/';
  return '/' + segments.map(escapeSegment).join('/');
}

/**
 * Resolve absolute or relative JSON Pointer path against an EvalScope.
 */
export function resolvePointerPath(path: string, scope?: EvalScope): string {
  if (path === '@index') return '@index';
  if (path === '' || path === '/') return '/';
  if (path.startsWith('/')) {
    return formatPointer(parsePointer(path));
  }
  const base = scope?.basePath ?? '/';
  const baseSegs = parsePointer(base);
  const relSegs = parsePointer(path);
  return formatPointer([...baseSegs, ...relSegs]);
}

function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => deepClone(item)) as unknown as T;
  const out: Record<string, unknown> = Object.create(null);
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (isSafeSegment(k)) {
      out[k] = deepClone(v);
    }
  }
  return out as T;
}

function toPlainObject(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(toPlainObject);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (isSafeSegment(k)) {
      out[k] = toPlainObject(v);
    }
  }
  return out;
}

export function pathsOverlap(subscribedPath: string, changedPath: string): boolean {
  if (subscribedPath === '/' || changedPath === '/') return true;
  if (subscribedPath === changedPath) return true;
  if (subscribedPath.startsWith(changedPath + '/')) return true;
  if (changedPath.startsWith(subscribedPath + '/')) return true;
  return false;
}

export class DataModelStore {
  private root: Record<string, unknown>;
  private readonly listeners = new Map<string, Set<PointerListener>>();
  private readonly anyListeners = new Set<(changedPath: string) => void>();

  constructor(initial?: Record<string, unknown>) {
    this.root = initial ? (deepClone(initial) as Record<string, unknown>) : Object.create(null);
  }

  /** Read value at absolute or scoped JSON Pointer (supports `@index`). */
  get(path: string, scope?: EvalScope): unknown {
    if (path === '@index') return scope?.index;
    const resolved = resolvePointerPath(path, scope);
    const segments = parsePointer(resolved);
    let current: unknown = this.root;
    for (const seg of segments) {
      if (current === null || typeof current !== 'object') return undefined;
      if (Array.isArray(current)) {
        const idx = Number(seg);
        if (!Number.isInteger(idx) || idx < 0) return undefined;
        current = current[idx];
      } else {
        if (!Object.prototype.hasOwnProperty.call(current, seg)) return undefined;
        current = (current as Record<string, unknown>)[seg];
      }
    }
    return current;
  }

  /** Mutate value at JSON Pointer and notify overlapping subscribers surgically. */
  set(path: string, value: unknown, scope?: EvalScope): string {
    const resolved = resolvePointerPath(path, scope);
    if (resolved === '@index') {
      throw new Error('Cannot mutate reserved @index binding');
    }
    const segments = parsePointer(resolved);
    if (segments.length === 0) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Root dataModel must be a JSON object');
      }
      this.root = deepClone(value) as Record<string, unknown>;
      this.notify('/');
      return '/';
    }

    let current: unknown = this.root;
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i]!;
      const nextSeg = segments[i + 1]!;
      const nextIsIndex = /^(0|[1-9]\d*)$/.test(nextSeg);

      if (Array.isArray(current)) {
        const idx = Number(seg);
        if (!Number.isInteger(idx) || idx < 0) {
          throw new Error(`Invalid array index "${seg}" in pointer "${resolved}"`);
        }
        if (current[idx] === null || typeof current[idx] !== 'object') {
          current[idx] = nextIsIndex ? [] : Object.create(null);
        }
        current = current[idx];
      } else {
        const rec = current as Record<string, unknown>;
        if (rec[seg] === null || typeof rec[seg] !== 'object') {
          rec[seg] = nextIsIndex ? [] : Object.create(null);
        }
        current = rec[seg];
      }
    }

    const leaf = segments[segments.length - 1]!;
    const cloned = deepClone(value);
    if (Array.isArray(current)) {
      if (leaf === '-') {
        current.push(cloned);
      } else {
        const idx = Number(leaf);
        if (!Number.isInteger(idx) || idx < 0) {
          throw new Error(`Invalid array index "${leaf}" in pointer "${resolved}"`);
        }
        current[idx] = cloned;
      }
    } else {
      (current as Record<string, unknown>)[leaf] = cloned;
    }

    this.notify(resolved);
    return resolved;
  }

  /** Delete key/element at JSON Pointer. */
  delete(path: string, scope?: EvalScope): boolean {
    const resolved = resolvePointerPath(path, scope);
    const segments = parsePointer(resolved);
    if (segments.length === 0) {
      this.root = Object.create(null);
      this.notify('/');
      return true;
    }

    let current: unknown = this.root;
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i]!;
      if (current === null || typeof current !== 'object') return false;
      current = Array.isArray(current)
        ? current[Number(seg)]
        : (current as Record<string, unknown>)[seg];
    }
    if (current === null || typeof current !== 'object') return false;
    const leaf = segments[segments.length - 1]!;
    if (Array.isArray(current)) {
      const idx = Number(leaf);
      if (!Number.isInteger(idx) || idx < 0 || idx >= current.length) return false;
      current.splice(idx, 1);
    } else {
      if (!Object.prototype.hasOwnProperty.call(current, leaf)) return false;
      delete (current as Record<string, unknown>)[leaf];
    }
    this.notify(resolved);
    return true;
  }

  /** Subscribe to changes overlapping a JSON Pointer path. Returns unsubscribe function. */
  subscribe(path: string, listener: PointerListener, scope?: EvalScope): () => void {
    const resolved = resolvePointerPath(path, scope);
    if (resolved === '@index') {
      return () => {};
    }
    let set = this.listeners.get(resolved);
    if (!set) {
      set = new Set();
      this.listeners.set(resolved, set);
    }
    set.add(listener);
    return () => {
      set.delete(listener);
      if (set.size === 0) this.listeners.delete(resolved);
    };
  }

  /** Subscribe to any change on the data model (useful for inspectors / dev tools). */
  subscribeAny(listener: (changedPath: string) => void): () => void {
    this.anyListeners.add(listener);
    return () => {
      this.anyListeners.delete(listener);
    };
  }

  /** Plain JSON-serializable clone of the root data model. */
  snapshot(): Record<string, unknown> {
    return toPlainObject(this.root) as Record<string, unknown>;
  }

  private notify(changedPath: string): void {
    for (const [subPath, set] of this.listeners) {
      if (pathsOverlap(subPath, changedPath)) {
        const nextVal = this.get(subPath);
        for (const fn of [...set]) {
          fn(nextVal, changedPath);
        }
      }
    }
    for (const fn of [...this.anyListeners]) {
      fn(changedPath);
    }
  }
}
