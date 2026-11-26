# oat-a2ui

Zero-dependency, Light-DOM **[A2UI v1.0](https://a2ui.org)** renderer built natively for **[Oat UI](https://oat.ink)**.

## Why

- **Semantic Light DOM:** Renders A2UI surfaces as native HTML (`<article class="card">`, `<dialog>`, `<ot-tabs>`, `<label><input>`, `[role="alert"]`) styled directly by Oat's CSS `@layer` tokens and `light-dark()` theming.
- **No VDOM / Zero Focus Loss:** Fine-grained RFC 6901 JSON Pointer bindings patch only changed DOM nodes on `updateDataModel` and streaming `updateComponents`.
- **Two-Tier Catalogs:** Full A2UI v1.0 Basic Catalog (18 components + 14 standard functions) plus an opt-in `oat.ink:extended` catalog (`Alert`, `Accordion`, `Badge`, `Switch`, `Progress`, `Meter`, `Table`, `Grid`, `Dropdown`, and `oat:toast`).
- **Secure by Construction:** Strict catalog allowlist, zero `innerHTML`/`eval`, protocol-checked URLs, cycle detection, and prototype-pollution-safe pointers.

See [docs/DESIGN.md](./docs/DESIGN.md) for the full architecture specification.
