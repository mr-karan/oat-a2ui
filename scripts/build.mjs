import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const browserDir = path.join(distDir, 'browser');
const siteDistDir = path.join(root, 'site-dist');

function fmtSize(buf) {
  const gz = gzipSync(buf, { level: 9 }).length;
  return `${(buf.length / 1024).toFixed(2)} KB raw / ${(gz / 1024).toFixed(2)} KB gzip`;
}

// 1. Clean & compile TypeScript ESM + .d.ts
rmSync(distDir, { recursive: true, force: true });
execSync('npx tsc -p tsconfig.json', { cwd: root, stdio: 'inherit' });

// 2. Build minified zero-dependency browser ESM bundles
mkdirSync(browserDir, { recursive: true });

await build({
  entryPoints: [path.join(root, 'src/index.ts')],
  bundle: true,
  format: 'esm',
  minify: true,
  sourcemap: true,
  target: ['es2022'],
  outfile: path.join(browserDir, 'oat-a2ui.min.js'),
});

await build({
  entryPoints: [path.join(root, 'src/styles/oat-a2ui.css')],
  bundle: true,
  minify: true,
  outfile: path.join(browserDir, 'oat-a2ui.min.css'),
});

const jsBuf = readFileSync(path.join(browserDir, 'oat-a2ui.min.js'));
const cssBuf = readFileSync(path.join(browserDir, 'oat-a2ui.min.css'));
console.log(`oat-a2ui.min.js  : ${fmtSize(jsBuf)}`);
console.log(`oat-a2ui.min.css : ${fmtSize(cssBuf)}`);

// 3. Assemble GitHub Pages static bundle in site-dist/ if site/ exists
const siteSrc = path.join(root, 'site');
if (existsSync(siteSrc)) {
  rmSync(siteDistDir, { recursive: true, force: true });
  mkdirSync(path.join(siteDistDir, 'assets'), { recursive: true });

  cpSync(siteSrc, siteDistDir, { recursive: true });

  // Copy real Oat v1.1.0 + real oat-a2ui bundles so GH Pages has zero external CDN flakiness
  const oatDir = path.join(root, 'node_modules/@knadh/oat');
  cpSync(path.join(oatDir, 'oat.min.css'), path.join(siteDistDir, 'assets/oat.min.css'));
  cpSync(path.join(oatDir, 'oat.min.js'), path.join(siteDistDir, 'assets/oat.min.js'));
  cpSync(path.join(browserDir, 'oat-a2ui.min.js'), path.join(siteDistDir, 'assets/oat-a2ui.min.js'));
  cpSync(path.join(browserDir, 'oat-a2ui.min.css'), path.join(siteDistDir, 'assets/oat-a2ui.min.css'));

  // Generate standard A2UI v1.0 catalog.json directly from our compiled catalogs
  const compiled = await import(pathToFileURL(path.join(distDir, 'index.js')).href);
  const exported = compiled.exportA2UICatalog([compiled.basicCatalog, compiled.oatCatalog], {
    catalogId: 'https://mr-karan.github.io/oat-a2ui/catalog.json',
    idUrl: 'https://mr-karan.github.io/oat-a2ui/catalog.json',
    title: 'oat-a2ui Catalog (A2UI v1.0 Basic + Oat Extended)',
    description:
      'A2UI v1.0 Basic Catalog (18 components, 14 standard functions) plus oat.ink:extended native Oat UI components (Alert, Accordion, Badge, Switch, Progress, Meter, Table, Grid, Dropdown, Skeleton, oat:toast).',
    instructions: [
      '## oat-a2ui Composition Rules',
      '- Use semantic layout containers: Column, Row, Grid, Card, Tabs, Modal, List.',
      '- Prefer native Oat components (Alert, Accordion, Badge, Switch, Progress, Meter, Table) via "@catalogId": "oat.ink:extended" when they fit cleanly.',
      '- Bind dynamic fields with RFC 6901 JSON Pointers (`{"@path": "/field"}`) and attach validation CheckRules (`required`, `length`, `email`, `numeric`, `regex`) to interactive inputs.',
      '- Keep copy concise and omit styling overrides (Oat inherits host theme & light/dark mode automatically).',
      '- Use `callRendererFunction` with `oat:toast` for transient notifications rather than mutating the layout tree.',
    ].join('\n'),
  });

  writeFileSync(
    path.join(siteDistDir, 'catalog.json'),
    JSON.stringify(exported, null, 2) + '\n',
  );
  console.log(`site-dist/catalog.json generated (${Object.keys(exported.components).length} components, ${Object.keys(exported.functions).length} functions)`);
}
