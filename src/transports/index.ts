/**
 * Zero-dependency browser/standard transport helpers wired to A2UIHost:
 * SSE/NDJSON over fetch, WebSocket, and HTTP action poster.
 */

import { JsonlStreamParser } from '../core/stream.js';
import type { A2UIHost } from '../core/surface.js';
import type { RendererToAgentMessage } from '../core/types.js';

export interface SSEConnectOptions {
  readonly method?: string;
  readonly headers?: HeadersInit;
  readonly body?: BodyInit | null;
  readonly credentials?: RequestCredentials;
  readonly mode?: RequestMode;
  readonly cache?: RequestCache;
  readonly signal?: AbortSignal;
  readonly fetch?: typeof globalThis.fetch;
  readonly onOpen?: (response: Response) => void;
  readonly onError?: (error: unknown) => void;
}

export interface SSEConnection {
  close(): void;
  readonly done: Promise<void>;
}

export interface WebSocketConnectOptions {
  readonly protocols?: string | string[];
  readonly WebSocket?: typeof globalThis.WebSocket;
  readonly onOpen?: (event: Event) => void;
  readonly onClose?: (event: CloseEvent) => void;
  readonly onError?: (event: Event) => void;
}

export interface WebSocketConnection {
  readonly socket: WebSocket;
  close(code?: number, reason?: string): void;
}

export interface ActionPosterOptions {
  readonly headers?: HeadersInit;
  readonly credentials?: RequestCredentials;
  readonly signal?: AbortSignal;
  readonly fetch?: typeof globalThis.fetch;
  readonly onResponse?: (response: Response, message: RendererToAgentMessage) => void;
  readonly onError?: (error: unknown, message: RendererToAgentMessage) => void;
}

async function consumeResponseStream(
  host: A2UIHost,
  response: Response,
  shouldStop?: () => boolean,
): Promise<void> {
  const parser = new JsonlStreamParser();
  const processParsed = (messages: unknown[]) => {
    for (const msg of messages) {
      if (shouldStop?.()) return;
      host.processMessage(msg);
    }
  };

  if (!response.body) {
    const text = await response.text();
    if (!text || shouldStop?.()) return;
    try {
      processParsed(parser.feed(text));
      processParsed(parser.flush());
    } catch (err) {
      host.emitError(
        'INVALID_MESSAGE',
        `Failed to parse response body: ${(err as Error).message}`,
      );
    }
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  try {
    while (!shouldStop?.()) {
      const { value, done } = await reader.read();
      if (done || shouldStop?.()) break;
      const text =
        typeof value === 'string' ? value : decoder.decode(value, { stream: true });
      if (!text) continue;
      try {
        processParsed(parser.feed(text));
      } catch (err) {
        host.emitError(
          'INVALID_MESSAGE',
          `Failed to parse stream chunk: ${(err as Error).message}`,
        );
      }
    }
    if (!shouldStop?.()) {
      const tail = decoder.decode();
      if (tail) {
        try {
          processParsed(parser.feed(tail));
        } catch (err) {
          host.emitError(
            'INVALID_MESSAGE',
            `Failed to parse stream tail: ${(err as Error).message}`,
          );
        }
      }
      try {
        processParsed(parser.flush());
      } catch (err) {
        host.emitError(
          'INVALID_MESSAGE',
          `Failed to flush stream: ${(err as Error).message}`,
        );
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore if lock already released.
    }
  }
}

/**
 * Connect to an SSE or NDJSON A2UI endpoint via `fetch` with `AbortController`.
 */
export function connectSSE(
  host: A2UIHost,
  url: string,
  options?: SSEConnectOptions,
): SSEConnection {
  const controller = new AbortController();
  const externalSignal = options?.signal;
  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const fetchFn = options?.fetch ?? globalThis.fetch;
  const init: RequestInit = {
    signal: controller.signal,
  };
  if (options?.method !== undefined) init.method = options.method;
  if (options?.headers !== undefined) init.headers = options.headers;
  if (options?.body !== undefined) init.body = options.body;
  if (options?.credentials !== undefined) init.credentials = options.credentials;
  if (options?.mode !== undefined) init.mode = options.mode;
  if (options?.cache !== undefined) init.cache = options.cache;

  const done = (async () => {
    try {
      const response = await fetchFn(url, init);
      if (!response.ok) {
        throw new Error(
          `SSE request failed with status ${response.status} ${response.statusText}`.trim(),
        );
      }
      options?.onOpen?.(response);
      await consumeResponseStream(host, response, () => controller.signal.aborted);
    } catch (err) {
      if (controller.signal.aborted) return;
      options?.onError?.(err);
      throw err;
    } finally {
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  })();

  return {
    close() {
      controller.abort();
    },
    done,
  };
}

/**
 * Connect a WebSocket to an A2UI agent endpoint, feeding incoming frames to
 * `host.feedChunk(...)` and forwarding `host.onOutbound(...)` messages as JSON.
 */
export function connectWebSocket(
  host: A2UIHost,
  url: string,
  options?: WebSocketConnectOptions,
): WebSocketConnection {
  const WS = options?.WebSocket ?? globalThis.WebSocket;
  const socket =
    options?.protocols !== undefined ? new WS(url, options.protocols) : new WS(url);
  const pendingOutbound: string[] = [];
  const decoder = new TextDecoder();
  let closed = false;

  const unsubOutbound = host.onOutbound((msg) => {
    if (closed) return;
    const payload = JSON.stringify(msg);
    if (socket.readyState === WS.OPEN) {
      socket.send(payload);
    } else if (socket.readyState === WS.CONNECTING) {
      pendingOutbound.push(payload);
    }
  });

  const handleOpen = (event: Event) => {
    while (pendingOutbound.length > 0 && socket.readyState === WS.OPEN) {
      const next = pendingOutbound.shift()!;
      socket.send(next);
    }
    options?.onOpen?.(event);
  };

  const handleMessage = (event: MessageEvent) => {
    if (closed) return;
    const { data } = event;
    if (typeof data === 'string') {
      host.feedChunk(data);
    } else if (data instanceof ArrayBuffer) {
      host.feedChunk(decoder.decode(data));
    } else if (ArrayBuffer.isView(data)) {
      host.feedChunk(decoder.decode(data));
    } else if (typeof Blob !== 'undefined' && data instanceof Blob) {
      void data.text().then((text) => {
        if (!closed) host.feedChunk(text);
      });
    }
  };

  const handleClose = (event: CloseEvent) => {
    closed = true;
    pendingOutbound.length = 0;
    unsubOutbound();
    options?.onClose?.(event);
  };

  const handleError = (event: Event) => {
    options?.onError?.(event);
  };

  socket.addEventListener('open', handleOpen);
  socket.addEventListener('message', handleMessage);
  socket.addEventListener('close', handleClose);
  socket.addEventListener('error', handleError);

  return {
    socket,
    close(code?: number, reason?: string) {
      if (closed) return;
      closed = true;
      pendingOutbound.length = 0;
      unsubOutbound();
      socket.removeEventListener('open', handleOpen);
      socket.removeEventListener('message', handleMessage);
      socket.removeEventListener('close', handleClose);
      socket.removeEventListener('error', handleError);
      if (socket.readyState === WS.CONNECTING || socket.readyState === WS.OPEN) {
        if (code !== undefined) {
          socket.close(code, reason);
        } else {
          socket.close();
        }
      }
    },
  };
}

function isPostableOutboundMessage(msg: RendererToAgentMessage): boolean {
  return (
    'action' in msg ||
    'callAgentFunction' in msg ||
    'rendererFunctionResponse' in msg
  );
}

/**
 * Subscribe to `host.onOutbound(...)`, POST outbound messages (`action`,
 * `callAgentFunction`, `rendererFunctionResponse`) as JSON to `endpoint`, and
 * feed any returned A2UI response body/stream back into `host`.
 * Returns an unsubscribe function.
 */
export function createActionPoster(
  host: A2UIHost,
  endpoint: string,
  options?: ActionPosterOptions,
): () => void {
  const fetchFn = options?.fetch ?? globalThis.fetch;
  let unsubscribed = false;

  const unsub = host.onOutbound((msg) => {
    if (unsubscribed || !isPostableOutboundMessage(msg)) return;

    const headers = new Headers(options?.headers);
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const init: RequestInit = {
      method: 'POST',
      headers,
      body: JSON.stringify(msg),
    };
    if (options?.credentials !== undefined) init.credentials = options.credentials;
    if (options?.signal !== undefined) init.signal = options.signal;

    void (async () => {
      try {
        const response = await fetchFn(endpoint, init);
        if (!response.ok) {
          throw new Error(
            `Action POST failed with status ${response.status} ${response.statusText}`.trim(),
          );
        }
        options?.onResponse?.(response, msg);
        if (response.status === 204 || unsubscribed) return;
        await consumeResponseStream(host, response, () => unsubscribed);
      } catch (err) {
        if (options?.signal?.aborted || unsubscribed) return;
        if (options?.onError) {
          options.onError(err, msg);
        } else {
          host.emitError('INVALID_MESSAGE', (err as Error).message);
        }
      }
    })();
  });

  return () => {
    unsubscribed = true;
    unsub();
  };
}
