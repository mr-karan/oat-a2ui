# oat-a2ui

Zero-dependency, Light-DOM **[A2UI v1.0](https://a2ui.org)** generative UI renderer built natively for **[Oat UI](https://oat.ink)**.

[![Live Playground](https://img.shields.io/badge/Playground_%26_Gallery-mr--karan.github.io%2Foat--a2ui-blue)](https://mr-karan.github.io/oat-a2ui/)
[![A2UI v1.0 Catalog](https://img.shields.io/badge/A2UI_v1.0-catalog.json-green)](https://mr-karan.github.io/oat-a2ui/catalog.json)
[![A2UI Spec](https://img.shields.io/badge/Spec-A2UI_v1.0-informational)](https://a2ui.org)
[![Oat UI](https://img.shields.io/badge/Built_for-Oat_UI-orange)](https://oat.ink)

**oat-a2ui** streams declarative A2UI v1.0 JSON (with automatic v0.9/v0.9.1 upgrade) straight into semantic HTML (`<article class="card">`, `<dialog>`, `<ot-tabs>`, `<details>`, `<label><input>`) styled directly by Oat's `@layer` tokens and `light-dark()` theming—no React, no virtual DOM, and no Shadow DOM styling walls.

- **Live Playground & Component Gallery:** [mr-karan.github.io/oat-a2ui/](https://mr-karan.github.io/oat-a2ui/)
- **Live A2UI v1.0 `catalog.json`:** [mr-karan.github.io/oat-a2ui/catalog.json](https://mr-karan.github.io/oat-a2ui/catalog.json)

---

## Bundle Footprint

| Artifact | Size (gzip) | What's Included |
| :--- | :--- | :--- |
| `oat-a2ui.min.js` | **23.4 KB gzip** | Core protocol & JSON-Pointer engine, surgical Light-DOM reconciler, 28 components (18 Basic + 10 Oat Extended), 15 functions (14 Basic + `oat:toast`), `<ot-a2ui-surface>`, `<ot-a2ui-inspector>`, v0.9 compat, and SSE/WebSocket/action transports |
| `oat-a2ui.min.css` | **0.81 KB gzip** | Minimal `@layer components` layout supplement |
| **Runtime dependencies** | **0** | Pure ES2022 + Web Components + standard Web Streams |

---

## Quickstart

### 1. Zero-Build HTML (`<ot-a2ui-surface>` + `<ot-a2ui-inspector>`)

Drop Oat UI and `oat-a2ui` into any HTML page with no bundler or framework. Connect `src` to an SSE/NDJSON stream or call `.feed(...)`, and attach `<ot-a2ui-inspector for="...">` for live Wire, Data Model, Component Graph, and Actions DevTools.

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

    // Registers <ot-a2ui-surface> and <ot-a2ui-inspector> with Basic + Oat Extended catalogs
    defineOatA2UI();

    const surface = document.querySelector('#ui');
    surface.addEventListener('a2ui-action', (e) => {
      console.log('User action:', e.detail);
    });
  </script>
</body>
</html>
```

### 2. Programmatic ESM / TypeScript

Install `@knadh/oat` and `oat-a2ui`, compose custom catalogs with `createCatalog`, wire streaming + outbound actions via `connectSSE` and `createActionPoster`, and export a standard `catalog.json` for your agent prompts or `SkillGenerator`.

```bash
npm install @knadh/oat oat-a2ui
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

// Compose A2UI Basic + Oat Extended + your own domain components
const appCatalog = createCatalog({
  id: 'myapp.dev:genui@1',
  extends: [basicCatalog, oatCatalog],
  components: {
    // Register custom Light-DOM renderers here
  },
});

const host = createOatA2UIHost({
  target: document.querySelector('#agent-root')!,
  catalogs: [appCatalog],
});

// Stream agent_to_renderer messages & POST outbound actions/RPC responses back
const sse = connectSSE(host, '/api/agent/stream');
const stopPosting = createActionPoster(host, '/api/agent/action');

// Export an A2UI v1.0 JSON Schema document for ADK, Antigravity, CopilotKit, or LLM prompts
const catalogJson = exportA2UICatalog(appCatalog, {
  title: 'My App A2UI Catalog',
});
```

Subpath exports are also available for tree-shaking: `oat-a2ui/core`, `oat-a2ui/dom`, `oat-a2ui/catalog-basic`, `oat-a2ui/catalog-oat`, `oat-a2ui/compat/v09`, `oat-a2ui/transports`, and `oat-a2ui/styles.css`.

---

## Component & Function Reference

### A2UI v1.0 Basic Catalog (18 Components)

Catalog ID: `https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json`

| Component | Oat Semantic HTML Mapping | Notes |
| :--- | :--- | :--- |
| `Text` | `<h1>`–`<h5>`, `<small class="text-light">`, or `<div class="ot-a2ui-text">` | Safe DOM-only Markdown rendering (`renderInlineMarkdown` / `renderMarkdown`) |
| `Image` | `<figure class="ot-a2ui-figure"><img class="ot-a2ui-image" loading="lazy"></figure>` | Protocol-sanitized `url`; supports `variant` and `fit` |
| `Icon` | `<span class="ot-a2ui-icon-host"><svg>...</svg></span>` | Crisp inline SVG icons via `registerIcon` / `createIconElement` |
| `Video` | `<figure class="ot-a2ui-figure"><video controls preload="metadata"></figure>` | Protocol-sanitized `url` and optional `posterUrl` |
| `AudioPlayer` | `<figure class="ot-a2ui-figure"><audio controls><figcaption>` | Protocol-sanitized `url` with optional `description` caption |
| `Row` | `<div class="ot-a2ui-row">` | Horizontal flex container (`justify`, `align`, `weight`) |
| `Column` | `<div class="ot-a2ui-column">` | Vertical flex container (`justify`, `align`, `weight`) |
| `List` | `<ul class="ot-a2ui-list unstyled">` | Static IDs or keyed template `ChildList` (`@index`) |
| `Card` | `<article class="card">` | Native Oat card surface |
| `Tabs` | `<ot-tabs>` + `[role="tablist"]` + `<button role="tab">` + `[role="tabpanel"]` | Full ARIA & roving arrow/Home/End keyboard navigation |
| `Modal` | `<div class="ot-a2ui-modal-host">` + trigger + `<dialog>` | Native top-layer modal (`showModal()`, `command="close"`) |
| `Divider` | `<hr>` or `<div role="separator" aria-orientation="vertical">` | Horizontal rule or vertical divider |
| `Button` | `<button>` (`data-variant="secondary\|danger"`, `.ghost`, `.outline`) | Supports `action`, `href`, `copy`, `loading`, `disabled`, `checks` |
| `TextField` | `<div class="ot-a2ui-field">` + `<label>` + `<input>` / `<textarea>` + `<small role="alert">` | Variants: `shortText`, `longText`, `number`, `obscured`; two-way bound |
| `CheckBox` | `<div class="ot-a2ui-field"><label><input type="checkbox"><span>...</span></label>` | Two-way boolean binding with `CheckRule` validation |
| `ChoicePicker` | `<fieldset class="ot-a2ui-field"><legend>` + radio/checkbox or `.ot-a2ui-chips` | Supports `multipleSelection`, `displayStyle: "chips"`, and `filterable` |
| `Slider` | `<div class="ot-a2ui-field">` + `<label>` + `<output>` + `<input type="range">` | Live numeric `<output>` readout; supports `min`, `max`, `step`/`steps` |
| `DateTimeInput` | `<div class="ot-a2ui-field">` + `<label>` + `<input type="date\|time\|datetime-local">` | Native pickers with `min`/`max` and `CheckRule` validation |

### `oat.ink:extended` Catalog (10 Components + 1 Renderer Function)

Catalog ID: `oat.ink:extended`

| Name | Oat Semantic HTML Mapping | Notes |
| :--- | :--- | :--- |
| `Alert` | `<div role="alert" data-variant="...">` | Variants: `info`, `success`, `warning`, `danger`, `error`; optional `title` |
| `Accordion` | `<div class="ot-a2ui-accordion">` + `<details><summary>` | Native collapsible sections with reactive `open` state |
| `Badge` | `<span class="badge">` | Variants: `primary`, `secondary`, `success`, `warning`, `danger` + `outline` |
| `Switch` | `<div class="ot-a2ui-field"><label><input type="checkbox" role="switch">` | Two-way boolean toggle with `CheckRule` validation |
| `Progress` | `<progress>` (with optional `<label>`) | Supports determinate (`value`/`max`) and indeterminate states |
| `Meter` | `<meter>` (with optional `<label>`) | Thresholds: `min`, `max`, `low`, `high`, `optimum` |
| `Table` | `<div class="table"><table>` (`<caption>`, `<thead>`, reactive `<tbody>`) | Binds `columns` and dynamic `rows` arrays |
| `Grid` | `<div class="row">` with `.col-*` / `.col` wrappers | Responsive Oat CSS Grid (`columns`, `spans`, static or template `ChildList`) |
| `Dropdown` | `<ot-dropdown>` + `<button popovertarget>` + `<menu popover>` | Native popover menu dispatching A2UI `action`s |
| `Skeleton` | `<div class="skeleton line">` / `<div class="skeleton">` | Single or multi-line (`lines`) loading placeholders |
| `oat:toast` | `window.ot.toast(...)` or `oat-a2ui-toast` `CustomEvent` | Renderer function (`callRendererFunction`) for transient toasts (alias: `toast`) |

### Standard Functions (14 Built-in)

Evaluated synchronously or via `CheckRule` / `{"@call": "..."}` expressions:

| Category | Functions | Purpose |
| :--- | :--- | :--- |
| **Validation** | `required`, `regex`, `length`, `numeric`, `email` | Return `{ valid, message? }`, driving `aria-invalid` and `<small role="alert">` error messages |
| **Formatting** | `formatString`, `formatNumber`, `formatCurrency`, `formatDate`, `pluralize` | Template interpolation (`${/path}`) and `Intl`-backed number, currency, date, and plural formatting |
| **Navigation** | `openUrl` | Opens protocol-sanitized URLs safely (`noopener,noreferrer`) |
| **Logic** | `and`, `or`, `not` | Boolean composition over dynamic expressions and validation results |

---

## Security Guarantees

- **Zero `innerHTML` / Zero `eval`:** All components and safe Markdown nodes are constructed exclusively via `document.createElement`, `createTextNode`, and `textContent`. No dynamic code execution is ever performed.
- **Strict Catalog Allowlist:** `A2UIHost` validates every incoming component against registered catalogs before rendering, rejecting unregistered types with `UNKNOWN_COMPONENT` and disallowing reserved `Surface` instantiation.
- **URL Protocol Sanitizer:** `sanitizeUrl` strictly permits only `https:`, `http:`, `mailto:`, and safe relative paths (`/`, `./`, `../`, `#`), blocking `javascript:`, `vbscript:`, `data:`, and protocol-relative (`//`) URLs across `Image`, `Video`, `AudioPlayer`, `Button`, Markdown links, and `openUrl`.
- **Prototype-Pollution-Safe JSON Pointers:** The RFC 6901 pointer parser and `DataModelStore` reject `__proto__`, `constructor`, and `prototype` path segments and clone objects using null-prototype maps.
- **Cycle Detection:** Both `ComponentGraph.detectCycle` and the DOM reconciler track ancestor component IDs per branch, halting circular references and emitting `CYCLE_DETECTED` errors with safe fallback alerts.

---

## Development

```bash
npm run typecheck   # TypeScript typecheck (tsc --noEmit)
npm run build       # Compile ESM + .d.ts, build dist/browser bundles, and generate site-dist/
npm test            # Run the Node + happy-dom test suite (node --test test/*.test.mjs)
```

For full architecture notes, see [docs/DESIGN.md](./docs/DESIGN.md). MIT Licensed.
