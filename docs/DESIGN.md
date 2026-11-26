# oat-a2ui Architecture & Design

## Goals
1. **A2UI v1.0 Spec-Complete:** Support `createSurface` (including single-message inline `components` + `dataModel`), `updateComponents`, `updateDataModel`, `deleteSurface`, `callRendererFunction`, `agentFunctionResponse`, and outbound `action`, `callAgentFunction`, `rendererFunctionResponse`, `error`.
2. **Oat-Native Light DOM:** Render semantic HTML styled directly by Oat (`oat.min.css` + ~1.5 KB `@layer components` `oat-a2ui.css`), automatically inheriting `:root` tokens and `data-theme="dark"`.
3. **Surgical Streaming Engine:** JSON-Pointer reactive trie with out-of-order `.skeleton` placeholders, keyed template `ChildList` scopes (`@index`), and two-way form bindings with `CheckRule` -> `aria-invalid` validation.
4. **Two-Tier Catalogs:**
   - Standard Basic Catalog (`https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json`): 18 components + 14 standard functions.
   - Extended Oat Catalog (`oat.ink:extended`): `Alert`, `Accordion`, `Badge`, `Switch`, `Progress`, `Meter`, `Table`, `Grid`, `Dropdown`, `Skeleton`, and `oat:toast` renderer function.
5. **Strict Security:** Zero `innerHTML` / `eval`, allowlisted component catalogs, protocol-sanitized URLs, cycle detection, and prototype-pollution guards.

## Planned Directory Layout
```text
src/
├── core/
│   ├── protocol.ts        # A2UI v1.0 message types & runtime validator
│   ├── pointer.ts         # Safe RFC 6901 JSON Pointer resolver & reactive trie
│   ├── surface.ts         # SurfaceStore (ComponentGraph + DataModel + FunctionBus)
│   ├── functions.ts       # FunctionRegistry + sync/async RPC correlation
│   └── stream.ts          # Incremental JSONL / SSE / ReadableStream parser
├── dom/
│   ├── reconciler.ts      # Surgical Light-DOM builder, placeholders, keyed ChildList
│   ├── bindings.ts        # Dynamic* (@path / @call / @accessibility) reactive binders
│   ├── element.ts         # <ot-a2ui-surface> Web Component
│   └── inspector.ts       # <ot-a2ui-inspector> built-in DevTools panel
├── catalogs/
│   ├── basic/             # 18 A2UI v1.0 Basic Catalog components + 14 functions
│   └── oat/               # oat.ink:extended components + oat:toast function
├── compat/
│   └── v09.ts             # Optional v0.9 / v0.9.1 -> v1.0 upgrader
├── transports/            # SSE, WebSocket, AG-UI / A2A / MCP helpers
└── styles/
    └── oat-a2ui.css       # @layer components layout supplement
```
