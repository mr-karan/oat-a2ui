import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  A2UI_VERSION,
  A2UIHost,
  BASIC_CATALOG_ID,
  DataModelStore,
  FunctionRegistry,
  JsonlStreamParser,
  basicCatalog,
  basicStandardFunctions,
  coerceDynamicBoolean,
  createCatalog,
  createDefaultFunctionRegistry,
  escapeSegment,
  exportA2UICatalog,
  extractValidationResult,
  formatPointer,
  oatCatalog,
  parsePointer,
  pathsOverlap,
  readA2UIStream,
  resolvePointerPath,
  sanitizeUrl,
  unescapeSegment,
} from '../dist/index.js';

describe('RFC 6901 JSON Pointer & DataModelStore', () => {
  it('parses, unescapes (~0, ~1), escapes, and formats pointers per RFC 6901', () => {
    assert.deepEqual(parsePointer(''), []);
    assert.deepEqual(parsePointer('/'), []);
    assert.equal(unescapeSegment('a~1b'), 'a/b');
    assert.equal(unescapeSegment('m~0n'), 'm~n');
    // ~1 must be unescaped before ~0 so ~01 becomes ~1, not /
    assert.equal(unescapeSegment('~01'), '~1');
    assert.deepEqual(parsePointer('/a~1b/m~0n/~01'), ['a/b', 'm~n', '~1']);
    assert.equal(escapeSegment('a/b~c'), 'a~1b~0c');
    assert.equal(formatPointer(['a/b', 'm~n', '~1']), '/a~1b/m~0n/~01');
    assert.equal(formatPointer([]), '/');
  });

  it('resolves absolute, scoped relative, and @index paths', () => {
    const scope = { basePath: '/items/2', index: 2 };
    assert.equal(resolvePointerPath('@index', scope), '@index');
    assert.equal(resolvePointerPath('/global/title', scope), '/global/title');
    assert.equal(resolvePointerPath('name', scope), '/items/2/name');
    assert.equal(resolvePointerPath('meta/a~1b', scope), '/items/2/meta/a~1b');
    assert.equal(resolvePointerPath('/', scope), '/');
  });

  it('blocks prototype pollution segments (__proto__, constructor, prototype)', () => {
    for (const bad of ['/__proto__/polluted', '/a/constructor/b', '/prototype', 'constructor']) {
      assert.throws(() => parsePointer(bad), /Unsafe JSON Pointer segment/);
    }

    const malicious = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"bad":1},"safe":"ok"}');
    const store = new DataModelStore(malicious);
    assert.equal(({}).polluted, undefined);
    assert.equal(store.get('/safe'), 'ok');
    assert.throws(() => store.set('/__proto__/polluted', true), /Unsafe JSON Pointer segment/);
    assert.throws(() => store.set('/nested/prototype/x', 1), /Unsafe JSON Pointer segment/);
    assert.throws(() => store.set('/nested/constructor', {}), /Unsafe JSON Pointer segment/);
    assert.equal(({}).polluted, undefined);
    assert.deepEqual(store.snapshot(), { safe: 'ok' });
  });

  it('supports reactive subscriptions for overlapping parent/child paths without firing unrelated paths', () => {
    const store = new DataModelStore({
      user: { name: 'Ada', profile: { bio: 'Math' } },
      username: 'ada',
      other: { count: 1 },
    });

    assert.equal(pathsOverlap('/', '/user/name'), true);
    assert.equal(pathsOverlap('/user', '/user/name'), true);
    assert.equal(pathsOverlap('/user/name', '/user'), true);
    assert.equal(pathsOverlap('/user', '/username'), false);

    const events = {
      root: [],
      user: [],
      name: [],
      bio: [],
      username: [],
      other: [],
      any: [],
    };

    const unsubs = [
      store.subscribe('/', (v, p) => events.root.push([v, p])),
      store.subscribe('/user', (v, p) => events.user.push([v, p])),
      store.subscribe('/user/name', (v, p) => events.name.push([v, p])),
      store.subscribe('/user/profile/bio', (v, p) => events.bio.push([v, p])),
      store.subscribe('/username', (v, p) => events.username.push([v, p])),
      store.subscribe('/other', (v, p) => events.other.push([v, p])),
      store.subscribeAny((p) => events.any.push(p)),
    ];

    store.set('/user/name', 'Grace');

    assert.equal(events.root.length, 1);
    assert.equal(events.user.length, 1);
    assert.equal(events.name.length, 1);
    assert.deepEqual(events.name[0], ['Grace', '/user/name']);
    assert.equal(events.bio.length, 0);
    assert.equal(events.username.length, 0);
    assert.equal(events.other.length, 0);
    assert.deepEqual(events.any, ['/user/name']);

    // Parent replacement notifies child subscribers
    store.set('/user', { name: 'Alan', profile: { bio: 'CS' } });
    assert.equal(events.bio.length, 1);
    assert.deepEqual(events.bio[0], ['CS', '/user']);
    assert.equal(events.username.length, 0);
    assert.equal(events.other.length, 0);

    for (const u of unsubs) u();
    store.set('/user/name', 'AfterUnsub');
    assert.equal(events.name.length, 2);
  });

  it('deletes object keys and array elements cleanly', () => {
    const store = new DataModelStore({ items: ['a', 'b', 'c'], meta: { x: 1, y: 2 } });
    assert.equal(store.delete('/meta/x'), true);
    assert.equal(store.get('/meta/x'), undefined);
    assert.equal(store.delete('/items/1'), true);
    assert.deepEqual(store.get('/items'), ['a', 'c']);
    assert.equal(store.delete('/missing/key'), false);
  });
});

describe('14 Standard Functions & ValidationResult Coercion', () => {
  const store = new DataModelStore({
    user: { name: 'Ada', count: 3, email: 'ada@example.com' },
  });
  const openedUrls = [];
  const registry = createDefaultFunctionRegistry();
  const ctx = {
    surfaceId: 's1',
    scope: { basePath: '/' },
    getData: (p) => store.get(p),
    openUrl: (u) => openedUrls.push(u),
  };

  it('verifies all 14 basic standard functions are registered', () => {
    const expected = [
      'required',
      'regex',
      'length',
      'numeric',
      'email',
      'formatString',
      'formatNumber',
      'formatCurrency',
      'formatDate',
      'pluralize',
      'openUrl',
      'and',
      'or',
      'not',
    ];
    for (const fn of expected) {
      assert.equal(registry.has(fn, BASIC_CATALOG_ID), true, `missing ${fn}`);
      assert.equal(typeof basicStandardFunctions[fn], 'function');
    }
    assert.equal(Object.keys(basicStandardFunctions).length, 14);
  });

  it('evaluates validation functions: required, regex, length, numeric, email', () => {
    assert.equal(basicStandardFunctions.required({ value: '' }, ctx).valid, false);
    assert.equal(basicStandardFunctions.required({ value: '   ' }, ctx).valid, false);
    assert.equal(basicStandardFunctions.required({ value: null }, ctx).valid, false);
    assert.equal(basicStandardFunctions.required({ value: [] }, ctx).valid, false);
    assert.equal(basicStandardFunctions.required({ value: 0 }, ctx).valid, true);
    assert.equal(basicStandardFunctions.required({ value: 'ok' }, ctx).valid, true);

    assert.equal(basicStandardFunctions.regex({ value: 'ABC-12', pattern: '^[A-Z]+-\\d+$' }, ctx).valid, true);
    assert.equal(basicStandardFunctions.regex({ value: 'abc', pattern: '^[A-Z]+$', flags: 'i' }, ctx).valid, true);
    assert.equal(basicStandardFunctions.regex({ value: 'bad!', pattern: '^[A-Z]+$' }, ctx).valid, false);
    assert.equal(basicStandardFunctions.regex({ value: '', pattern: '^[A-Z]+$' }, ctx).valid, true);
    assert.equal(basicStandardFunctions.regex({ value: 'a', pattern: '[' }, ctx).valid, false);

    assert.equal(basicStandardFunctions.length({ value: 'abcd', min: 2, max: 5 }, ctx).valid, true);
    assert.equal(basicStandardFunctions.length({ value: 'a', min: 2 }, ctx).valid, false);
    assert.equal(basicStandardFunctions.length({ value: ['x', 'y', 'z'], max: 2 }, ctx).valid, false);

    assert.equal(basicStandardFunctions.numeric({ value: '42', min: 10, max: 50 }, ctx).valid, true);
    assert.equal(basicStandardFunctions.numeric({ value: 'abc' }, ctx).valid, false);
    assert.equal(basicStandardFunctions.numeric({ value: 5, min: 10 }, ctx).valid, false);
    assert.equal(basicStandardFunctions.numeric({ value: 100, max: 50 }, ctx).valid, false);

    assert.equal(basicStandardFunctions.email({ value: 'ada@example.com' }, ctx).valid, true);
    assert.equal(basicStandardFunctions.email({ value: 'not-an-email' }, ctx).valid, false);
    assert.equal(basicStandardFunctions.email({ value: '' }, ctx).valid, true);
  });

  it('evaluates formatting functions: formatString, formatNumber, formatCurrency, formatDate, pluralize', () => {
    assert.equal(
      basicStandardFunctions.formatString(
        { value: 'Hello ${/user/name}, role={role}, count=${/user/count}', role: 'Admin' },
        ctx,
      ),
      'Hello Ada, role=Admin, count=3',
    );

    const num = basicStandardFunctions.formatNumber(
      { value: 1234.5, locale: 'en-US', decimals: 2, grouping: true },
      ctx,
    );
    assert.equal(num, '1,234.50');

    const usd = basicStandardFunctions.formatCurrency(
      { value: 99.5, currency: 'USD', locale: 'en-US', decimals: 2 },
      ctx,
    );
    assert.equal(usd, '$99.50');

    assert.equal(
      basicStandardFunctions.formatDate({ value: '2026-01-15T12:00:00.000Z', format: 'iso' }, ctx),
      '2026-01-15T12:00:00.000Z',
    );
    assert.ok(
      basicStandardFunctions.formatDate({ value: '2026-01-15T12:00:00Z', locale: 'en-US', format: 'medium' }, ctx).includes('2026'),
    );

    assert.equal(basicStandardFunctions.pluralize({ value: 0, locale: 'en-US', zero: 'none', one: '1 item', other: 'many' }, ctx), 'none');
    assert.equal(basicStandardFunctions.pluralize({ value: 1, locale: 'en-US', one: '1 item', other: 'many' }, ctx), '1 item');
    assert.equal(basicStandardFunctions.pluralize({ value: 5, locale: 'en-US', one: '1 item', other: 'many' }, ctx), 'many');
  });

  it('enforces openUrl safety (blocking javascript:, vbscript:, data:, //evil)', () => {
    assert.equal(sanitizeUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeUrl('  JAVASCRIPT:alert(1)  '), null);
    assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeUrl('//evil.com/path'), null);
    assert.equal(sanitizeUrl('https://oat.ink/docs'), 'https://oat.ink/docs');
    assert.equal(sanitizeUrl('/relative/path'), '/relative/path');

    assert.throws(
      () => basicStandardFunctions.openUrl({ url: 'javascript:alert(1)' }, ctx),
      /Blocked unsafe URL/,
    );
    basicStandardFunctions.openUrl({ url: 'https://oat.ink' }, ctx);
    assert.deepEqual(openedUrls, ['https://oat.ink/']);
  });

  it('evaluates logical functions (and, or, not) and ValidationResult coercion', () => {
    const pass = { valid: true };
    const fail = { valid: false, message: 'Bad' };

    assert.equal(coerceDynamicBoolean(pass), true);
    assert.equal(coerceDynamicBoolean(fail), false);
    assert.deepEqual(extractValidationResult(fail, 'Fallback'), { valid: false, message: 'Bad' });
    assert.deepEqual(extractValidationResult(false, 'Custom msg'), { valid: false, message: 'Custom msg' });

    assert.equal(basicStandardFunctions.and({ values: [true, pass, 'yes'] }, ctx), true);
    assert.equal(basicStandardFunctions.and({ values: [true, fail] }, ctx), false);
    assert.equal(basicStandardFunctions.or({ values: [false, fail, pass] }, ctx), true);
    assert.equal(basicStandardFunctions.or({ values: [false, fail] }, ctx), false);
    assert.equal(basicStandardFunctions.not({ value: fail }, ctx), true);
    assert.equal(basicStandardFunctions.not({ value: pass }, ctx), false);

    // evaluateChecks combines CheckRules + custom messages
    const checkRes = registry.evaluateChecks(
      [
        {
          condition: { '@call': 'email', args: { value: { '@path': '/user/email' } } },
        },
        {
          condition: { '@call': 'length', args: { value: { '@path': '/user/name' }, min: 10 } },
          message: 'Name too short!',
        },
      ],
      store,
      ctx,
      BASIC_CATALOG_ID,
    );
    assert.deepEqual(checkRes, { valid: false, message: 'Must be at least 10 characters.' });

    const boolCheckRes = registry.evaluateChecks(
      [
        {
          condition: { '@call': 'not', args: { value: true } },
          message: 'Custom override message',
        },
      ],
      store,
      ctx,
      BASIC_CATALOG_ID,
    );
    assert.deepEqual(boolCheckRes, { valid: false, message: 'Custom override message' });
  });
});

describe('A2UIHost Lifecycle, Validation, Cycles, Actions & Bidirectional RPC', () => {
  it('creates surface with inline components & dataModel, rejects theme & duplicate/reused surfaceId', () => {
    const outbound = [];
    const created = [];
    const deleted = [];
    const host = new A2UIHost({
      catalogs: [basicCatalog],
      onRendererMessage: (m) => outbound.push(m),
      onSurfaceCreate: (s) => created.push(s.surfaceId),
      onSurfaceDelete: (id) => deleted.push(id),
    });

    // Rejects theme in v1.0
    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 'themed',
        theme: { primaryColor: '#000' },
      },
    });
    assert.equal(host.getSurface('themed'), undefined);
    assert.equal(outbound.at(-1).error.code, 'VALIDATION_FAILED');
    assert.equal(outbound.at(-1).error.path, '/createSurface/theme');

    // Single-message inline createSurface
    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 's1',
        catalogId: BASIC_CATALOG_ID,
        sendDataModel: true,
        dataModel: { title: 'Welcome' },
        components: [
          { id: 'root', component: 'Text', text: { '@path': '/title' } },
        ],
      },
    });
    assert.deepEqual(created, ['s1']);
    const s1 = host.getSurface('s1');
    assert.ok(s1);
    assert.equal(s1.dataModel.get('/title'), 'Welcome');
    assert.equal(s1.getComponent('root')?.component, 'Text');

    // Rejects duplicate surfaceId
    host.processMessage({
      version: A2UI_VERSION,
      createSurface: { surfaceId: 's1' },
    });
    assert.equal(outbound.at(-1).error.code, 'DUPLICATE_SURFACE');

    // updateDataModel + deleteSurface + reuse rejection
    host.processMessage({
      version: A2UI_VERSION,
      updateDataModel: { surfaceId: 's1', path: '/title', value: 'Updated' },
    });
    assert.equal(s1.dataModel.get('/title'), 'Updated');

    host.processMessage({
      version: A2UI_VERSION,
      deleteSurface: { surfaceId: 's1' },
    });
    assert.deepEqual(deleted, ['s1']);
    assert.equal(s1.isDeleted, true);
    assert.equal(host.getSurface('s1'), undefined);

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: { surfaceId: 's1' },
    });
    assert.equal(outbound.at(-1).error.code, 'DUPLICATE_SURFACE');
  });

  it('rejects unknown components against catalog allowlist and detects cycles', () => {
    const errors = [];
    const host = new A2UIHost({
      catalogs: [basicCatalog],
      onRendererMessage: (m) => {
        if ('error' in m) errors.push(m.error);
      },
    });

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: { surfaceId: 's-val' },
    });

    host.processMessage({
      version: A2UI_VERSION,
      updateComponents: {
        surfaceId: 's-val',
        components: [
          { id: 'bad1', component: 'EvilWidget' },
          { id: 'bad2', component: 'Surface' },
          { id: 'root', component: 'Column', children: ['a'] },
          { id: 'a', component: 'Card', child: 'b' },
          { id: 'b', component: 'Card', child: 'a' },
        ],
      },
    });

    const codes = errors.map((e) => e.code);
    assert.ok(codes.includes('UNKNOWN_COMPONENT'));
    assert.ok(codes.includes('VALIDATION_FAILED'));
    assert.ok(codes.includes('CYCLE_DETECTED'));
    const surface = host.getSurface('s-val');
    assert.equal(surface.getComponent('bad1'), undefined);
    assert.equal(surface.getComponent('bad2'), undefined);
  });

  it('dispatches action events with resolved context and optional sendDataModel snapshot', async () => {
    const outbound = [];
    const host = new A2UIHost({
      catalogs: [basicCatalog],
      onRendererMessage: (m) => outbound.push(m),
    });

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 's-act',
        sendDataModel: true,
        dataModel: { form: { name: 'Ada' } },
      },
    });
    const surface = host.getSurface('s-act');
    await host.executeAction(surface, 'submit-btn', {
      event: {
        name: 'submit_form',
        context: {
          userName: { '@path': '/form/name' },
          staticFlag: true,
        },
      },
    });

    const actionMsg = outbound.find((m) => 'action' in m);
    assert.ok(actionMsg);
    assert.equal(actionMsg.action.name, 'submit_form');
    assert.equal(actionMsg.action.surfaceId, 's-act');
    assert.equal(actionMsg.action.sourceComponentId, 'submit-btn');
    assert.deepEqual(actionMsg.action.context, { userName: 'Ada', staticFlag: true });
    assert.deepEqual(actionMsg.action.metadata?.dataModel, { form: { name: 'Ada' } });
  });

  it('handles bidirectional callRendererFunction -> rendererFunctionResponse and callAgentFunction -> agentFunctionResponse', async () => {
    const outbound = [];
    const host = new A2UIHost({
      catalogs: [basicCatalog, oatCatalog],
      agentCallTimeoutMs: 50,
      onRendererMessage: (m) => outbound.push(m),
    });

    host.processMessage({
      version: A2UI_VERSION,
      createSurface: {
        surfaceId: 's-rpc',
        dataModel: { total: 42 },
      },
    });

    // Agent -> Renderer RPC
    host.processMessage({
      version: A2UI_VERSION,
      callRendererFunction: {
        surfaceId: 's-rpc',
        functionCallId: 'rf-1',
        callFunction: {
          '@call': 'formatCurrency',
          args: { value: { '@path': '/total' }, currency: 'USD', locale: 'en-US' },
        },
      },
    });

    // Unknown function error
    host.processMessage({
      version: A2UI_VERSION,
      callRendererFunction: {
        surfaceId: 's-rpc',
        functionCallId: 'rf-err',
        callFunction: { '@call': 'doesNotExist' },
      },
    });

    // Wait a microtask for async handleCallRendererFunction
    await new Promise((r) => setTimeout(r, 10));

    const respOk = outbound.find(
      (m) => 'rendererFunctionResponse' in m && m.rendererFunctionResponse.functionCallId === 'rf-1',
    );
    assert.equal(respOk.rendererFunctionResponse.value, '$42.00');

    const respErr = outbound.find(
      (m) => 'rendererFunctionResponse' in m && m.rendererFunctionResponse.functionCallId === 'rf-err',
    );
    assert.equal(respErr.rendererFunctionResponse.error.code, 'FUNCTION_ERROR');

    // Renderer -> Agent RPC correlation
    const surface = host.getSurface('s-rpc');
    const promise = host.callAgentFunction(surface, {
      '@call': 'lookupUser',
      args: { amount: { '@path': '/total' } },
    });

    const callMsg = outbound.find((m) => 'callAgentFunction' in m);
    assert.ok(callMsg);
    assert.deepEqual(callMsg.callAgentFunction.callFunction.args, { amount: 42 });

    host.processMessage({
      version: A2UI_VERSION,
      agentFunctionResponse: {
        functionCallId: callMsg.callAgentFunction.functionCallId,
        value: { ok: true, id: 7 },
      },
    });

    assert.deepEqual(await promise, { ok: true, id: 7 });

    // Rejection on agent error
    const promiseErr = host.callAgentFunction(surface, { '@call': 'failMe' });
    const errCallMsg = outbound.filter((m) => 'callAgentFunction' in m).at(-1);
    host.processMessage({
      version: A2UI_VERSION,
      agentFunctionResponse: {
        functionCallId: errCallMsg.callAgentFunction.functionCallId,
        error: { code: 'DENIED', message: 'Not allowed' },
      },
    });
    await assert.rejects(promiseErr, /DENIED: Not allowed/);

    // Timeout test
    const promiseTimeout = host.callAgentFunction(surface, { '@call': 'slowCall' });
    await assert.rejects(promiseTimeout, /Timed out awaiting agentFunctionResponse/);
  });
});

describe('JsonlStreamParser & ReadableStream', () => {
  it('parses chunked JSONL splits and SSE data: prefixes', () => {
    const parser = new JsonlStreamParser();
    const m1 = JSON.stringify({ version: '1.0', createSurface: { surfaceId: 'a' } });
    const m2 = JSON.stringify({ version: '1.0', deleteSurface: { surfaceId: 'a' } });

    assert.deepEqual(parser.feed(': keep-alive\nevent: update\nid: 1\n'), []);
    assert.deepEqual(parser.feed('data: ' + m1.slice(0, 15)), []);
    const batch1 = parser.feed(m1.slice(15) + '\n' + m2.slice(0, 10));
    assert.equal(batch1.length, 1);
    assert.equal(batch1[0].createSurface.surfaceId, 'a');

    const batch2 = parser.feed(m2.slice(10) + '\ndata: [DONE]\n');
    assert.equal(batch2.length, 1);
    assert.equal(batch2[0].deleteSurface.surfaceId, 'a');
    assert.deepEqual(parser.flush(), []);
  });

  it('consumes a chunked ReadableStream via readA2UIStream and A2UIHost.consumeStream', async () => {
    const enc = new TextEncoder();
    const line1 = `data: ${JSON.stringify({ version: '1.0', createSurface: { surfaceId: 'streamed' } })}\n`;
    const line2 = `${JSON.stringify({ version: '1.0', updateDataModel: { surfaceId: 'streamed', path: '/x', value: 99 } })}\n`;
    const full = line1 + line2;

    const makeStream = () =>
      new ReadableStream({
        start(controller) {
          controller.enqueue(enc.encode(full.slice(0, 25)));
          controller.enqueue(enc.encode(full.slice(25, 70)));
          controller.enqueue(enc.encode(full.slice(70)));
          controller.close();
        },
      });

    const items = [];
    for await (const msg of readA2UIStream(makeStream())) {
      items.push(msg);
    }
    assert.equal(items.length, 2);

    const host = new A2UIHost({ catalogs: [basicCatalog] });
    await host.consumeStream(makeStream());
    assert.equal(host.getSurface('streamed')?.dataModel.get('/x'), 99);
  });
});

describe('createCatalog & exportA2UICatalog', () => {
  it('supports extends, overrides, and rejects duplicates', () => {
    const custom = createCatalog({
      id: 'acme:custom',
      version: '1.0',
      extends: [basicCatalog],
      components: {
        Sparkline: () => null,
      },
      overrides: {
        Button: () => null,
      },
      schemas: {
        Sparkline: { description: 'Mini chart', required: ['data'] },
      },
    });

    assert.ok(custom.components.Text);
    assert.ok(custom.components.Sparkline);
    assert.notEqual(custom.components.Button, basicCatalog.components.Button);

    assert.throws(
      () =>
        createCatalog({
          id: 'dup-both',
          components: { Foo: () => null },
          overrides: { Foo: () => null },
        }),
      /cannot appear in both "components" and "overrides"/,
    );

    assert.throws(
      () =>
        createCatalog({
          id: 'dup-ext',
          extends: [basicCatalog],
          components: { Text: () => null },
        }),
      /already exists in extended catalogs/,
    );
  });

  it('exports standard A2UI v1.0 catalog JSON Schema via exportA2UICatalog', () => {
    const doc = exportA2UICatalog([basicCatalog, oatCatalog], {
      catalogId: 'oat.ink:bundle',
      title: 'Oat A2UI Bundle',
      instructions: 'Use semantic Oat components.',
    });

    assert.equal(doc.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.equal(doc.protocolVersion, '1.0');
    assert.equal(doc.catalogId, 'oat.ink:bundle');
    assert.equal(doc.title, 'Oat A2UI Bundle');
    assert.equal(Object.keys(doc.components).length, 28); // 18 basic + 10 oat
    assert.equal(doc.components.Text.properties.component.const, 'Text');
    assert.equal(doc.components.Alert.properties.component.const, 'Alert');
    assert.ok(doc.functions.required);
    assert.ok(doc.functions['oat:toast']);
  });
});
