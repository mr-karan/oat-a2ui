/**
 * A2UI v0.9 / v0.9.1 -> v1.0 compatibility normalizer.
 * Zero runtime dependencies; passes valid v1.0 messages through untouched.
 */

import {
  A2UI_VERSION,
  type AgentToRendererMessage,
  type ChildTemplate,
  type ComponentNode,
  type CreateSurfaceMessage,
  type CreateSurfacePayload,
  type DeleteSurfaceMessage,
  type FunctionCall,
  type SurfaceMetadata,
  type UpdateComponentsMessage,
  type UpdateDataModelMessage,
} from '../core/types.js';
import { formatPointer, isSafeSegment, parsePointer } from '../core/pointer.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Unwrap v0.9 typed literal wrappers, rewrite `{ path }` -> `{ "@path" }`
 * and `{ call, args }` -> `{ "@call", args }`, recursively.
 */
function normalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalizeValue);
  }
  if (!isRecord(value)) {
    return value;
  }

  const keys = Object.keys(value);

  // Rewrite `{ path: "/a" }` (or BoundValue `{ path, literal* }`) -> `{ "@path": "/a" }`
  if (typeof value.path === 'string' && !('@path' in value)) {
    if (
      keys.length === 1 ||
      keys.every(
        (k) =>
          k === 'path' ||
          k === 'literalString' ||
          k === 'literalNumber' ||
          k === 'literalBoolean' ||
          k === 'literalArray',
      )
    ) {
      return { '@path': value.path };
    }
  }

  // Unwrap single-key typed literal wrappers
  if (keys.length === 1) {
    if ('literalString' in value) return value.literalString;
    if ('literalNumber' in value) return value.literalNumber;
    if ('literalBoolean' in value) return value.literalBoolean;
    if ('literalArray' in value) {
      return Array.isArray(value.literalArray)
        ? value.literalArray.map(normalizeValue)
        : value.literalArray;
    }
  }

  // Rewrite `{ call: "fn", args?, ... }` -> `{ "@call": "fn", args?, ... }`
  if (typeof value.call === 'string' && !('@call' in value)) {
    const out: Record<string, unknown> = { '@call': value.call };
    for (const [k, v] of Object.entries(value)) {
      if (k === 'call' || !isSafeSegment(k)) continue;
      out[k] = normalizeValue(v);
    }
    return out;
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (!isSafeSegment(k)) continue;
    out[k] = normalizeValue(v);
  }
  return out;
}

/**
 * Convert v0.9 `children` variants (`{ explicitList }` / `{ template }`) to v1.0.
 */
function normalizeChildren(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item : String(item)));
  }
  if (isRecord(value)) {
    if (Array.isArray(value.explicitList)) {
      return value.explicitList.filter((item): item is string => typeof item === 'string');
    }
    if (isRecord(value.template)) {
      const tmpl = value.template;
      const componentId = typeof tmpl.componentId === 'string' ? tmpl.componentId : '';
      const path =
        typeof tmpl.dataBinding === 'string'
          ? tmpl.dataBinding
          : typeof tmpl.path === 'string'
            ? tmpl.path
            : '';
      const childTemplate: ChildTemplate = { componentId, path };
      return childTemplate;
    }
    if (typeof value.componentId === 'string' && typeof value.path === 'string') {
      const childTemplate: ChildTemplate = {
        componentId: value.componentId,
        path: value.path,
      };
      return childTemplate;
    }
  }
  return normalizeValue(value);
}

/**
 * Normalize v0.9 action context arrays `[{ key, value }]` or v0.8 `{ name, context }` actions.
 */
function normalizeActionContext(rawContext: unknown): Record<string, unknown> {
  if (Array.isArray(rawContext)) {
    const out: Record<string, unknown> = {};
    for (const entry of rawContext) {
      if (!isRecord(entry) || typeof entry.key !== 'string' || !isSafeSegment(entry.key)) {
        continue;
      }
      out[entry.key] = normalizeValue(entry.value);
    }
    return out;
  }
  if (isRecord(rawContext)) {
    return normalizeValue(rawContext) as Record<string, unknown>;
  }
  return {};
}

function normalizeAction(value: unknown): unknown {
  if (!isRecord(value)) return normalizeValue(value);

  // v0.8 flat action `{ name, context? }` -> v1.0 `{ event: { name, context? } }`
  if (typeof value.name === 'string' && !('event' in value) && !('functionCall' in value)) {
    const context =
      value.context !== undefined ? normalizeActionContext(value.context) : undefined;
    return {
      event: {
        name: value.name,
        ...(context !== undefined ? { context } : {}),
      },
    };
  }

  const out: Record<string, unknown> = {};
  if (isRecord(value.event)) {
    const ev = value.event;
    const context =
      ev.context !== undefined ? normalizeActionContext(ev.context) : undefined;
    out.event = {
      ...(typeof ev.name === 'string' ? { name: ev.name } : {}),
      ...(context !== undefined ? { context } : {}),
    };
  }
  if (value.functionCall !== undefined) {
    out.functionCall = normalizeValue(value.functionCall);
  }
  for (const [k, v] of Object.entries(value)) {
    if (k === 'event' || k === 'functionCall' || !isSafeSegment(k)) continue;
    out[k] = normalizeValue(v);
  }
  return out;
}

/**
 * Flatten a v0.9 component object (`{ id, component: { Text: { ... } } }` or
 * `{ id, component: "Text", ... }`) into a v1.0 `ComponentNode`.
 */
function normalizeComponent(rawNode: unknown): ComponentNode {
  if (!isRecord(rawNode)) {
    throw new Error('Component definition must be an object.');
  }

  const id = typeof rawNode.id === 'string' ? rawNode.id : '';
  let componentType = '';
  const mergedProps: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(rawNode)) {
    if (k === 'id' || k === 'component' || !isSafeSegment(k)) continue;
    mergedProps[k] = v;
  }

  if (typeof rawNode.component === 'string') {
    componentType = rawNode.component;
  } else if (isRecord(rawNode.component)) {
    const entries = Object.entries(rawNode.component);
    const first = entries[0];
    if (!first) {
      throw new Error('Component wrapper object must contain a component type key.');
    }
    componentType = first[0];
    if (isRecord(first[1])) {
      for (const [k, v] of Object.entries(first[1])) {
        if (!isSafeSegment(k)) continue;
        mergedProps[k] = v;
      }
    }
  }

  const out: Record<string, unknown> = {
    id,
    component: componentType,
  };

  for (const [k, v] of Object.entries(mergedProps)) {
    if (!isSafeSegment(k)) continue;
    if (k === 'children') {
      out.children = normalizeChildren(v);
    } else if (k === 'action') {
      out.action = normalizeAction(v);
    } else {
      out[k] = normalizeValue(v);
    }
  }

  return out as ComponentNode;
}

function normalizeCreateSurfacePayload(payload: Record<string, unknown>): CreateSurfacePayload {
  const surfaceId = typeof payload.surfaceId === 'string' ? payload.surfaceId : '';
  const components = Array.isArray(payload.components)
    ? payload.components.map(normalizeComponent)
    : undefined;

  return {
    surfaceId,
    ...(typeof payload.catalogId === 'string' ? { catalogId: payload.catalogId } : {}),
    ...(typeof payload.sendDataModel === 'boolean'
      ? { sendDataModel: payload.sendDataModel }
      : {}),
    ...(components !== undefined ? { components } : {}),
    ...(isRecord(payload.dataModel) ? { dataModel: payload.dataModel } : {}),
    ...(isRecord(payload.metadata) ? { metadata: payload.metadata as SurfaceMetadata } : {}),
  };
}

function decodeContentArrayItem(item: unknown): unknown {
  if (!isRecord(item)) return item;
  if ('valueString' in item) return item.valueString;
  if ('valueNumber' in item) return item.valueNumber;
  if ('valueBoolean' in item) return item.valueBoolean;
  if ('valueMap' in item) return decodeValueMap(item.valueMap);
  if ('valueArray' in item) {
    return Array.isArray(item.valueArray) ? item.valueArray.map(decodeContentArrayItem) : [];
  }
  if ('value' in item) return item.value;
  return item;
}

function decodeValueMap(rawMap: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (Array.isArray(rawMap)) {
    for (const entry of rawMap) {
      if (!isRecord(entry) || typeof entry.key !== 'string' || !isSafeSegment(entry.key)) {
        continue;
      }
      const val = decodeContentEntry(entry);
      if (val !== undefined) {
        out[entry.key] = val;
      }
    }
    return out;
  }
  if (isRecord(rawMap)) {
    for (const [k, v] of Object.entries(rawMap)) {
      if (!isSafeSegment(k)) continue;
      out[k] = v;
    }
  }
  return out;
}

function decodeContentEntry(entry: Record<string, unknown>): unknown {
  if ('valueString' in entry) return entry.valueString;
  if ('valueNumber' in entry) return entry.valueNumber;
  if ('valueBoolean' in entry) return entry.valueBoolean;
  if ('valueMap' in entry) return decodeValueMap(entry.valueMap);
  if ('valueArray' in entry) {
    return Array.isArray(entry.valueArray) ? entry.valueArray.map(decodeContentArrayItem) : [];
  }
  if ('value' in entry) return entry.value;
  return undefined;
}

function normalizeDataModelUpdate(
  payload: Record<string, unknown>,
): UpdateDataModelMessage | UpdateDataModelMessage[] {
  const surfaceId = typeof payload.surfaceId === 'string' ? payload.surfaceId : '';

  if (Array.isArray(payload.contents)) {
    const baseSegments =
      typeof payload.path === 'string' && payload.path !== ''
        ? parsePointer(payload.path)
        : [];
    const messages: UpdateDataModelMessage[] = [];

    for (const entry of payload.contents) {
      if (!isRecord(entry) || typeof entry.key !== 'string' || !isSafeSegment(entry.key)) {
        continue;
      }
      const path = formatPointer([...baseSegments, entry.key]);
      const value = decodeContentEntry(entry);
      messages.push({
        version: A2UI_VERSION,
        updateDataModel: {
          surfaceId,
          path,
          ...(value !== undefined ? { value } : {}),
        },
      });
    }

    return messages.length === 1 ? messages[0]! : messages;
  }

  return {
    version: A2UI_VERSION,
    updateDataModel: {
      surfaceId,
      ...(typeof payload.path === 'string' ? { path: payload.path } : {}),
      ...('value' in payload && payload.value !== undefined ? { value: payload.value } : {}),
    },
  };
}

/**
 * Normalize an A2UI v0.9 / v0.9.1 or v1.0 message into v1.0 `AgentToRendererMessage`(s).
 * Valid v1.0 messages (`version: "1.0"`) are passed through untouched.
 */
export function normalizeV09ToV1(
  raw: unknown,
): AgentToRendererMessage | AgentToRendererMessage[] {
  if (!isRecord(raw)) {
    throw new Error('A2UI message must be a JSON object.');
  }

  if (raw.version === A2UI_VERSION) {
    return raw as unknown as AgentToRendererMessage;
  }

  if (isRecord(raw.beginRendering)) {
    const msg: CreateSurfaceMessage = {
      version: A2UI_VERSION,
      createSurface: normalizeCreateSurfacePayload(raw.beginRendering),
    };
    return msg;
  }

  if (isRecord(raw.createSurface)) {
    const msg: CreateSurfaceMessage = {
      version: A2UI_VERSION,
      createSurface: normalizeCreateSurfacePayload(raw.createSurface),
    };
    return msg;
  }

  if (isRecord(raw.surfaceUpdate)) {
    const payload = raw.surfaceUpdate;
    const surfaceId = typeof payload.surfaceId === 'string' ? payload.surfaceId : '';
    const components = Array.isArray(payload.components)
      ? payload.components.map(normalizeComponent)
      : [];
    const msg: UpdateComponentsMessage = {
      version: A2UI_VERSION,
      updateComponents: {
        surfaceId,
        components,
      },
    };
    return msg;
  }

  if (isRecord(raw.updateComponents)) {
    const payload = raw.updateComponents;
    const surfaceId = typeof payload.surfaceId === 'string' ? payload.surfaceId : '';
    const components = Array.isArray(payload.components)
      ? payload.components.map(normalizeComponent)
      : [];
    const msg: UpdateComponentsMessage = {
      version: A2UI_VERSION,
      updateComponents: {
        surfaceId,
        components,
      },
    };
    return msg;
  }

  if (isRecord(raw.dataModelUpdate)) {
    return normalizeDataModelUpdate(raw.dataModelUpdate);
  }

  if (isRecord(raw.updateDataModel)) {
    return normalizeDataModelUpdate(raw.updateDataModel);
  }

  if (isRecord(raw.deleteSurface)) {
    const surfaceId =
      typeof raw.deleteSurface.surfaceId === 'string' ? raw.deleteSurface.surfaceId : '';
    const msg: DeleteSurfaceMessage = {
      version: A2UI_VERSION,
      deleteSurface: { surfaceId },
    };
    return msg;
  }

  if (isRecord(raw.callRendererFunction)) {
    const payload = raw.callRendererFunction;
    return {
      version: A2UI_VERSION,
      callRendererFunction: {
        surfaceId: typeof payload.surfaceId === 'string' ? payload.surfaceId : '',
        functionCallId:
          typeof payload.functionCallId === 'string' ? payload.functionCallId : '',
        callFunction: normalizeValue(payload.callFunction) as FunctionCall,
      },
    };
  }

  if (isRecord(raw.agentFunctionResponse)) {
    return {
      version: A2UI_VERSION,
      agentFunctionResponse: raw.agentFunctionResponse as unknown as Extract<
        AgentToRendererMessage,
        { agentFunctionResponse: unknown }
      >['agentFunctionResponse'],
    };
  }

  return raw as unknown as AgentToRendererMessage;
}
