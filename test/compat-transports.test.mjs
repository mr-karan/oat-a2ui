import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  A2UI_VERSION,
  A2UIHost,
  basicCatalog,
  connectSSE,
  connectWebSocket,
  createActionPoster,
  normalizeV09ToV1,
} from '../dist/index.js';

describe('normalizeV09ToV1 compatibility normalizer', () => {
  it('passes valid v1.0 messages through untouched', () => {
    const v1 = {
      version: '1.0',
      createSurface: {
        surfaceId: 's1',
        components: [{ id: 'root', component: 'Text', text: 'Hi' }],
      },
    };
    assert.equal(normalizeV09ToV1(v1), v1);
  });

  it('upgrades beginRendering while stripping theme and styles', () => {
    const out = normalizeV09ToV1({
      beginRendering: {
        surfaceId: 'legacy-1',
        catalogId: 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json',
        root: 'root',
        styles: { font: 'Inter' },
        theme: { primary: '#ff0000' },
        sendDataModel: true,
        dataModel: { ok: true },
      },
    });

    assert.equal(out.version, A2UI_VERSION);
    assert.equal(out.createSurface.surfaceId, 'legacy-1');
    assert.equal(out.createSurface.sendDataModel, true);
    assert.deepEqual(out.createSurface.dataModel, { ok: true });
    assert.equal('theme' in out.createSurface, false);
    assert.equal('styles' in out.createSurface, false);
  });

  it('upgrades surfaceUpdate wrapped and flat components, literals, paths, explicitList, template, and actions', () => {
    const out = normalizeV09ToV1({
      surfaceUpdate: {
        surfaceId: 'legacy-1',
        components: [
          {
            id: 'root',
            component: {
              Column: {
                children: { explicitList: ['title', 'list'] },
              },
            },
          },
          {
            id: 'title',
            component: 'Text',
            text: { literalString: 'Hello' },
            variant: { literalString: 'h2' },
          },
          {
            id: 'list',
            component: {
              List: {
                children: { template: { componentId: 'row-btn', dataBinding: '/items' } },
              },
            },
          },
          {
            id: 'row-btn',
            component: {
              Button: {
                label: { path: 'label', literalString: 'Fallback' },
                action: {
                  name: 'pick_item',
                  context: [
                    { key: 'id', value: { path: 'id' } },
                    { key: 'tag', value: { literalString: 'v09' } },
                  ],
                },
              },
            },
          },
        ],
      },
    });

    assert.equal(out.version, A2UI_VERSION);
    const comps = out.updateComponents.components;
    assert.deepEqual(comps[0], { id: 'root', component: 'Column', children: ['title', 'list'] });
    assert.deepEqual(comps[1], { id: 'title', component: 'Text', text: 'Hello', variant: 'h2' });
    assert.deepEqual(comps[2], {
      id: 'list',
      component: 'List',
      children: { componentId: 'row-btn', path: '/items' },
    });
    assert.deepEqual(comps[3], {
      id: 'row-btn',
      component: 'Button',
      label: { '@path': 'label' },
      action: {
        event: {
          name: 'pick_item',
          context: {
            id: { '@path': 'id' },
            tag: 'v09',
          },
        },
      },
    });
  });

  it('upgrades dataModelUpdate contents array/valueMap and feeds cleanly into A2UIHost', () => {
    const out = normalizeV09ToV1({
      dataModelUpdate: {
        surfaceId: 'legacy-1',
        path: '/profile',
        contents: [
          { key: 'name', valueString: 'Ada' },
          { key: 'age', valueNumber: 36 },
          { key: 'active', valueBoolean: true },
          { key: 'tags', valueArray: [{ valueString: 'math' }, { valueString: 'cs' }] },
          {
            key: 'prefs',
            valueMap: [
              { key: 'theme', valueString: 'dark' },
              { key: 'nested', valueMap: { compact: true } },
            ],
          },
        ],
      },
    });

    assert.equal(Array.isArray(out), true);
    assert.equal(out.length, 5);

    const host = new A2UIHost({
      catalogs: [basicCatalog],
      normalizeMessage: normalizeV09ToV1,
    });
    host.processMessage({ beginRendering: { surfaceId: 'legacy-1', theme: { ignored: true } } });
    host.processMessage({
      dataModelUpdate: {
        surfaceId: 'legacy-1',
        path: '/profile',
        contents: [
          { key: 'name', valueString: 'Ada' },
          { key: 'age', valueNumber: 36 },
          { key: 'active', valueBoolean: true },
          { key: 'tags', valueArray: [{ valueString: 'math' }, { valueString: 'cs' }] },
          {
            key: 'prefs',
            valueMap: [
              { key: 'theme', valueString: 'dark' },
              { key: 'nested', valueMap: { compact: true } },
            ],
          },
        ],
      },
    });

    const dm = host.getSurface('legacy-1').dataModel;
    assert.equal(dm.get('/profile/name'), 'Ada');
    assert.equal(dm.get('/profile/age'), 36);
    assert.equal(dm.get('/profile/active'), true);
    assert.deepEqual(dm.get('/profile/tags'), ['math', 'cs']);
    assert.deepEqual(dm.snapshot().profile.prefs, { theme: 'dark', nested: { compact: true } });
  });
});

describe('Transports: connectSSE, connectWebSocket, createActionPoster', () => {
  it('connectSSE consumes chunked SSE stream over mocked fetch', async () => {
    const enc = new TextEncoder();
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    const msg1 = JSON.stringify({ version: '1.0', createSurface: { surfaceId: 'sse-1' } });
    const msg2 = JSON.stringify({ version: '1.0', updateDataModel: { surfaceId: 'sse-1', path: '/count', value: 7 } });

    let opened = false;
    let seenUrl = '';
    const mockFetch = async (url) => {
      seenUrl = url;
      const body = new ReadableStream({
        start(ctrl) {
          ctrl.enqueue(enc.encode(`data: ${msg1.slice(0, 18)}`));
          ctrl.enqueue(enc.encode(`${msg1.slice(18)}\n\ndata: ${msg2}\n`));
          ctrl.close();
        },
      });
      return new Response(body, { status: 200 });
    };

    const conn = connectSSE(host, 'https://agent.local/stream', {
      fetch: mockFetch,
      onOpen: () => {
        opened = true;
      },
    });

    await conn.done;
    assert.equal(seenUrl, 'https://agent.local/stream');
    assert.equal(opened, true);
    assert.equal(host.getSurface('sse-1')?.dataModel.get('/count'), 7);
  });

  it('connectSSE rejects and invokes onError on HTTP failure, and aborts cleanly on close()', async () => {
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    let capturedErr = null;
    const connErr = connectSSE(host, 'https://agent.local/fail', {
      fetch: async () => new Response('Nope', { status: 503, statusText: 'Service Unavailable' }),
      onError: (e) => {
        capturedErr = e;
      },
    });
    await assert.rejects(connErr.done, /503/);
    assert.ok(capturedErr);

    let abortedOnFetch = false;
    let errorOnAbort = false;
    const connAbort = connectSSE(host, 'https://agent.local/hang', {
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            abortedOnFetch = true;
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
      onError: () => {
        errorOnAbort = true;
      },
    });
    connAbort.close();
    await connAbort.done;
    assert.equal(abortedOnFetch, true);
    assert.equal(errorOnAbort, false);
  });

  it('connectWebSocket queues outbound while CONNECTING, flushes on open, and feeds incoming messages', () => {
    class MockWebSocket extends EventTarget {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;

      constructor(url, protocols) {
        super();
        this.url = url;
        this.protocols = protocols;
        this.readyState = MockWebSocket.CONNECTING;
        this.sent = [];
        this.closedWith = null;
      }

      send(data) {
        this.sent.push(data);
      }

      close(code, reason) {
        this.readyState = MockWebSocket.CLOSED;
        this.closedWith = { code, reason };
        this.dispatchEvent(new Event('close'));
      }

      simulateOpen() {
        this.readyState = MockWebSocket.OPEN;
        this.dispatchEvent(new Event('open'));
      }

      simulateMessage(data) {
        this.dispatchEvent(new MessageEvent('message', { data }));
      }
    }

    const host = new A2UIHost({ catalogs: [basicCatalog] });
    host.processMessage({ version: '1.0', createSurface: { surfaceId: 'ws-1' } });

    let openFired = false;
    const conn = connectWebSocket(host, 'wss://agent.local/ws', {
      WebSocket: MockWebSocket,
      onOpen: () => {
        openFired = true;
      },
    });

    const surface = host.getSurface('ws-1');
    // Queued while CONNECTING
    void host.executeAction(surface, 'btn-1', { event: { name: 'early_click' } });
    assert.equal(conn.socket.sent.length, 0);

    conn.socket.simulateOpen();
    assert.equal(openFired, true);
    assert.equal(conn.socket.sent.length, 1);
    assert.equal(JSON.parse(conn.socket.sent[0]).action.name, 'early_click');

    // Incoming string and ArrayBuffer frames
    conn.socket.simulateMessage(
      JSON.stringify({ version: '1.0', updateDataModel: { surfaceId: 'ws-1', path: '/a', value: 1 } }) + '\n',
    );
    const enc = new TextEncoder();
    const buf = enc.encode(
      JSON.stringify({ version: '1.0', updateDataModel: { surfaceId: 'ws-1', path: '/b', value: 2 } }) + '\n',
    ).buffer;
    conn.socket.simulateMessage(buf);

    assert.equal(surface.dataModel.get('/a'), 1);
    assert.equal(surface.dataModel.get('/b'), 2);

    conn.close(1000, 'done');
    assert.deepEqual(conn.socket.closedWith, { code: 1000, reason: 'done' });
  });

  it('createActionPoster POSTs actions and feeds returned A2UI response stream back into host', async () => {
    const host = new A2UIHost({ catalogs: [basicCatalog] });
    host.processMessage({ version: '1.0', createSurface: { surfaceId: 'post-1' } });

    const posted = [];
    const mockFetch = async (url, init) => {
      posted.push({ url, method: init.method, body: JSON.parse(init.body) });
      const reply = JSON.stringify({
        version: '1.0',
        updateDataModel: { surfaceId: 'post-1', path: '/ack', value: 'ok' },
      });
      return new Response(reply + '\n', { status: 200 });
    };

    const unsub = createActionPoster(host, 'https://agent.local/actions', {
      fetch: mockFetch,
      headers: { 'X-Custom': '1' },
    });

    // Errors should NOT be posted
    host.emitError('INVALID_MESSAGE', 'ignore me');
    assert.equal(posted.length, 0);

    await host.executeAction(host.getSurface('post-1'), 'btn', {
      event: { name: 'save', context: { id: 42 } },
    });

    await new Promise((r) => setTimeout(r, 15));
    assert.equal(posted.length, 1);
    assert.equal(posted[0].url, 'https://agent.local/actions');
    assert.equal(posted[0].method, 'POST');
    assert.equal(posted[0].body.action.name, 'save');
    assert.equal(host.getSurface('post-1').dataModel.get('/ack'), 'ok');

    unsub();
    await host.executeAction(host.getSurface('post-1'), 'btn', { event: { name: 'after_unsub' } });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(posted.length, 1);
  });
});
