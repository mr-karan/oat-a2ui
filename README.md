# oat-a2ui

Zero-dependency Web Component renderer for Google's **[A2UI v1.0](https://a2ui.org)** spec, styled natively with **[Oat UI](https://oat.ink)**.

[**Live Playground**](https://mr-karan.github.io/oat-a2ui/) · [**28 Components**](https://mr-karan.github.io/oat-a2ui/#components) · [**Get Started**](https://mr-karan.github.io/oat-a2ui/#start) · [**catalog.json**](https://mr-karan.github.io/oat-a2ui/catalog.json)

---

## What is A2UI?

**[A2UI](https://a2ui.org)** (Agent-to-User Interface) is an open protocol for agent-driven UI. Instead of asking an LLM to emit arbitrary HTML or JavaScript, the agent streams declarative JSON describing a component tree, reactive data bindings (RFC 6901 JSON Pointer), and typed actions. The client renders only allowlisted widgets from its own design system.

**oat-a2ui** pairs A2UI v1.0 (plus v0.9/v0.9.1 compatibility) with **[Oat UI](https://oat.ink)**:

- **Plain semantic HTML:** Renders `<article class="card">`, `<dialog>`, `<ot-tabs>`, `<details>`, `<label><input>`, and `[role="alert"]` directly in page DOM (no Shadow DOM styling walls, no React, no VDOM), so Oat's CSS and `data-theme="dark"` / `light-dark()` theming just work.
- **Streaming-first updates:** Handles out-of-order component streams with `.skeleton` placeholders and patches bound DOM nodes in place on `updateDataModel` without losing input focus.
- **Small & zero-dep:** **23.87 KB gzip** JS + **1.11 KB gzip** CSS (**<25 KB gzip** / **21.7 KB brotli** all-in, **0** runtime dependencies).

---

## Bundle Footprint

| Artifact | Size (gzip) | Contents |
| :--- | :--- | :--- |
| `oat-a2ui.min.js` | **23.87 KB** (80.7 KB raw) | Protocol core, JSON Pointer store, DOM reconciler, 28 components, 15 functions, `<ot-a2ui-surface>`, `<ot-a2ui-inspector>`, v0.9 compat, and SSE/WS/action transports |
| `oat-a2ui.min.css` | **1.11 KB** (3.8 KB raw) | Thin `@layer components` layout supplement on top of `oat.min.css` |
| **Runtime dependencies** | **0** | Standard ES2022, Web Components, and Web Streams |

---

## Quickstart

### Zero-build HTML

Drop Oat UI and `oat-a2ui` into any static HTML, Go, or HTMX page — no bundler required:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <link rel="stylesheet" href="https://unpkg.com/@knadh/oat/oat.min.css" />
  <link rel="stylesheet" href="https://mr-karan.github.io/oat-a2ui/assets/oat-a2ui.min.css" />
  <script src="https://unpkg.com/@knadh/oat/oat.min.js" defer></script>
</head>
<body>
  <main class="container">
    <ot-a2ui-surface id="ui" src="/api/agent/stream"></ot-a2ui-surface>
    <ot-a2ui-inspector for="ui"></ot-a2ui-inspector>
  </main>

  <script type="module">
    import { defineOatA2UI } from 'https://mr-karan.github.io/oat-a2ui/assets/oat-a2ui.min.js';

    defineOatA2UI(); // registers <ot-a2ui-surface> and <ot-a2ui-inspector>

    document.querySelector('#ui').addEventListener('a2ui-action', (e) => {
      console.log('User action:', e.detail);
    });
  </script>
</body>
</html>
```

### ESM / TypeScript

```bash
npm install @knadh/oat github:mr-karan/oat-a2ui
```

```ts
import {
  createOatA2UIHost,
  createCatalog,
  basicCatalog,
  oatCatalog,
  exportA2UICatalog,
  connectSSE,
  createActionPoster,
} from 'oat-a2ui';

// Compose Basic + Oat Extended + your own domain components
const appCatalog = createCatalog({
  id: 'myapp.dev:genui@1',
  extends: [basicCatalog, oatCatalog],
  components: {
    // Custom semantic HTML renderers
  },
});

const host = createOatA2UIHost({
  target: document.querySelector('#agent-root')!,
  catalogs: [appCatalog],
});

// Stream agent -> renderer updates and POST renderer -> agent actions back
const sse = connectSSE(host, '/api/agent/stream');
const stopPosting = createActionPoster(host, '/api/agent/action');

// Export an A2UI v1.0 catalog.json document for agent prompts or SkillGenerator
const catalogJson = exportA2UICatalog(appCatalog, {
  title: 'My App A2UI Catalog',
});
```

Subpath exports for tree-shaking: `oat-a2ui/core`, `oat-a2ui/dom`, `oat-a2ui/catalog-basic`, `oat-a2ui/catalog-oat`, `oat-a2ui/compat/v09`, `oat-a2ui/transports`, and `oat-a2ui/styles.css`.

---

## Components & Functions

### A2UI v1.0 Basic Catalog (18 Components)

Catalog ID: `https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json`

| Component | Semantic HTML | Notes |
| :--- | :--- | :--- |
| `Text` | `<h1>`–`<h5>`, `<small class="text-light">`, `<div>` | Safe DOM-only Markdown (no `innerHTML`) |
| `Image` | `<figure><img loading="lazy">` | Sanitized `url`; supports `fit` and size `variant`s |
| `Icon` | `<span><svg>` | Inline SVG via `createElementNS`; extensible with `registerIcon` |
| `Video` | `<figure><video controls>` | Sanitized `url` and optional `posterUrl` |
| `AudioPlayer` | `<figure><audio controls><figcaption>` | Sanitized `url` with optional `description` |
| `Row` / `Column` | Flex containers | Supports `justify`, `align`, and child `weight` |
| `List` | `<ul class="unstyled">` | Static IDs or keyed data-template `ChildList` (`@index`) |
| `Card` | `<article class="card">` | Native Oat card |
| `Tabs` | `<ot-tabs>` | ARIA `tablist`/`tabpanel` + arrow/Home/End navigation |
| `Modal` | `<dialog>` | Native top-layer modal; closes after confirming an action |
| `Divider` | `<hr>` / `[role="separator"]` | Horizontal or vertical |
| `Button` | `<button>` | Variants, `icon`, `action`, `href`, `copy`, `loading`, `checks` |
| `TextField` | `<label>` + `<input>` / `<textarea>` | `shortText`, `longText`, `number`, `obscured`; `aria-invalid` + `aria-describedby` errors |
| `CheckBox` | `<label><input type="checkbox">` | Two-way boolean binding + `CheckRule` validation |
| `ChoicePicker` | `<fieldset>` radios / checkboxes / chips | Single or multi-select, `chips` style, and `filterable` search |
| `Slider` | `<input type="range">` + `<output>` | Live numeric readout bound to `@path` |
| `DateTimeInput` | `<input type="date\|time\|datetime-local">` | Native pickers with `min`/`max` |

### `oat.ink:extended` Catalog (10 Components + `oat:toast`)

| Name | Semantic HTML / API | Notes |
| :--- | :--- | :--- |
| `Alert` | `<div role="alert" data-variant>` | `info`, `success`, `warning`, `danger` |
| `Accordion` | `<details><summary>` | Zero-JS collapsible sections |
| `Badge` | `<span class="badge">` | Status pills + `outline` |
| `Switch` | `<input type="checkbox" role="switch">` | Two-way Oat toggle switch |
| `Progress` | `<progress>` | Determinate or indeterminate |
| `Meter` | `<meter>` | Optimum/low/high color thresholds |
| `Table` | `<div class="table"><table>` | Reactive `columns` + `rows` binding |
| `Grid` | `<div class="row"><div class="col-*">` | Responsive 12-column Oat grid |
| `Dropdown` | `<ot-dropdown>` + `<menu popover>` | Popover menu dispatching A2UI actions |
| `Skeleton` | `<div role="status" class="skeleton">` | Single or multi-line shimmer placeholders |
| `oat:toast` | `window.ot.toast()` / `oat-a2ui-toast` | Renderer function (`callRendererFunction`) for transient toasts |

### Built-in Functions (14 Standard + `oat:toast`)

- **Validation:** `required`, `regex`, `length`, `numeric`, `email` (return `{ valid, message? }`, driving `aria-invalid` and inline validation errors)
- **Formatting:** `formatString` (with reactive `${/pointer}` interpolation), `formatNumber`, `formatCurrency`, `formatDate`, `pluralize`
- **Logic & Navigation:** `and`, `or`, `not`, `openUrl` (protocol-sanitized)

---

## Security Model

- **No `innerHTML` or `eval`:** Every component and Markdown node is built with `createElement`, `createTextNode`, and `textContent`.
- **Strict catalog allowlist:** Unknown component types and reserved `Surface` nodes are rejected and reported via spec `error` messages.
- **URL sanitization:** Only `https:`, `http:`, `mailto:`, and safe relative URLs are permitted (blocks `javascript:`, `vbscript:`, `data:`, and `//`).
- **Safe JSON Pointers & cycle guards:** Rejects `__proto__`, `constructor`, and `prototype` segments, and halts circular component graphs with `CYCLE_DETECTED`.

---

## Development

```bash
npm run typecheck   # tsc --noEmit
npm run build       # Compile dist/, browser bundles, and site-dist/ (including catalog.json)
npm test            # Run all unit & happy-dom tests (36 tests)
```

Architecture notes: [docs/DESIGN.md](./docs/DESIGN.md) · License: [MIT](./LICENSE)
