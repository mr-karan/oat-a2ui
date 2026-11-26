/**
 * Composable Catalog builder (`extends`, `overrides`) and A2UI v1.0 `exportA2UICatalog`
 * generator so external agents (ADK, Antigravity, CopilotKit, SkillGenerator) can
 * consume an Oat catalog directly as a standard A2UI 1.0 JSON Schema document.
 */

import type { Catalog, ComponentSpec, FunctionHandler } from './types.js';

export interface ComponentSchemaDescriptor {
  readonly description?: string;
  readonly properties?: Record<string, Record<string, unknown>>;
  readonly required?: readonly string[];
}

export interface ExtendedCatalog<TRenderer = unknown> extends Catalog<TRenderer> {
  readonly description?: string;
  readonly schemas?: Record<string, ComponentSchemaDescriptor>;
}

export interface CreateCatalogOptions<TRenderer = unknown> {
  readonly id: string;
  readonly version?: string;
  readonly description?: string;
  readonly extends?: readonly ExtendedCatalog<TRenderer>[];
  readonly components?: Record<string, TRenderer>;
  readonly overrides?: Record<string, TRenderer>;
  readonly componentSpecs?: Record<string, ComponentSpec>;
  readonly schemas?: Record<string, ComponentSchemaDescriptor>;
  readonly functions?: Record<string, FunctionHandler>;
}

/**
 * Compose a new A2UI catalog by extending base catalogs, adding custom components,
 * or explicitly overriding inherited ones. Enforces that a name never appears in both
 * `components` and `overrides`.
 */
export function createCatalog<TRenderer = unknown>(
  options: CreateCatalogOptions<TRenderer>,
): ExtendedCatalog<TRenderer> {
  const components: Record<string, TRenderer> = {};
  const componentSpecs: Record<string, ComponentSpec> = {};
  const schemas: Record<string, ComponentSchemaDescriptor> = {};
  const functions: Record<string, FunctionHandler> = {};

  if (options.extends) {
    for (const base of options.extends) {
      Object.assign(components, base.components);
      if (base.componentSpecs) Object.assign(componentSpecs, base.componentSpecs);
      if (base.schemas) Object.assign(schemas, base.schemas);
      if (base.functions) Object.assign(functions, base.functions);
    }
  }

  const added = options.components ?? {};
  const overrides = options.overrides ?? {};

  for (const name of Object.keys(added)) {
    if (name in overrides) {
      throw new Error(
        `Catalog "${options.id}": component "${name}" cannot appear in both "components" and "overrides".`,
      );
    }
    if (name in components) {
      throw new Error(
        `Catalog "${options.id}": component "${name}" already exists in extended catalogs; register it under "overrides" instead.`,
      );
    }
    components[name] = added[name]!;
  }

  for (const [name, renderer] of Object.entries(overrides)) {
    components[name] = renderer;
  }

  if (options.componentSpecs) Object.assign(componentSpecs, options.componentSpecs);
  if (options.schemas) Object.assign(schemas, options.schemas);
  if (options.functions) Object.assign(functions, options.functions);

  return {
    id: options.id,
    ...(options.version ? { version: options.version } : {}),
    ...(options.description ? { description: options.description } : {}),
    components,
    ...(Object.keys(componentSpecs).length > 0 ? { componentSpecs } : {}),
    ...(Object.keys(schemas).length > 0 ? { schemas } : {}),
    ...(Object.keys(functions).length > 0 ? { functions } : {}),
  };
}

export interface ExportedA2UICatalog {
  readonly $schema: string;
  readonly $id: string;
  readonly protocolVersion: string;
  readonly catalogId: string;
  readonly version: string;
  readonly title?: string;
  readonly description?: string;
  readonly instructions?: string;
  readonly components: Record<string, Record<string, unknown>>;
  readonly functions: Record<string, Record<string, unknown>>;
}

/**
 * Export one or more catalogs as a standard A2UI v1.0 `catalog.json` document.
 */
export function exportA2UICatalog(
  catalog: ExtendedCatalog<unknown> | readonly ExtendedCatalog<unknown>[],
  meta?: {
    catalogId?: string;
    title?: string;
    description?: string;
    instructions?: string;
    idUrl?: string;
  },
): ExportedA2UICatalog {
  const list = Array.isArray(catalog) ? catalog : [catalog];
  const primary = list[0];
  const catalogId = meta?.catalogId ?? primary?.id ?? 'oat.ink:custom';

  const components: Record<string, Record<string, unknown>> = {};
  const functions: Record<string, Record<string, unknown>> = {};

  for (const cat of list) {
    for (const name of Object.keys(cat.components)) {
      const desc = cat.schemas?.[name];
      components[name] = {
        type: 'object',
        ...(desc?.description ? { description: desc.description } : {}),
        properties: {
          component: { const: name },
          ...(desc?.properties ?? {}),
        },
        required: ['component', ...(desc?.required ?? [])],
      };
    }
    if (cat.functions) {
      for (const fnName of Object.keys(cat.functions)) {
        functions[fnName] = {
          description: `Standard/catalog function "${fnName}"`,
        };
      }
    }
  }

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: meta?.idUrl ?? catalogId,
    protocolVersion: '1.0',
    catalogId,
    version: primary?.version ?? '1.0',
    ...(meta?.title ? { title: meta.title } : {}),
    ...(meta?.description ?? primary?.description
      ? { description: meta?.description ?? primary?.description }
      : {}),
    ...(meta?.instructions ? { instructions: meta.instructions } : {}),
    components,
    functions,
  };
}
