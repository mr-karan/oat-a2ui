/**
 * Incremental JSONL / SSE / ReadableStream parser for A2UI v1.0 wire streams.
 */

export class JsonlStreamParser {
  private buffer = '';

  /**
   * Feed an arbitrary string chunk and return all complete parsed JSON objects.
   * Supports NDJSON/JSONL, SSE `data: ...` lines, and JSON arrays of messages.
   */
  feed(chunk: string): unknown[] {
    this.buffer += chunk;
    const results: unknown[] = [];

    let newlineIdx = this.buffer.indexOf('\n');
    while (newlineIdx !== -1) {
      const rawLine = this.buffer.slice(0, newlineIdx).trim();
      this.buffer = this.buffer.slice(newlineIdx + 1);
      this.parseLine(rawLine, results);
      newlineIdx = this.buffer.indexOf('\n');
    }

    // If buffer itself is already a complete JSON object/array without trailing newline
    const trimmed = this.buffer.trim();
    if (trimmed && (trimmed.startsWith('{') || trimmed.startsWith('['))) {
      try {
        const parsed = JSON.parse(trimmed);
        this.buffer = '';
        if (Array.isArray(parsed)) results.push(...parsed);
        else results.push(parsed);
      } catch {
        // Incomplete chunk; wait for more bytes.
      }
    }

    return results;
  }

  /** Flush any remaining buffered JSON at stream EOF. */
  flush(): unknown[] {
    const trimmed = this.buffer.trim();
    this.buffer = '';
    if (!trimmed) return [];
    const results: unknown[] = [];
    this.parseLine(trimmed, results);
    return results;
  }

  reset(): void {
    this.buffer = '';
  }

  private parseLine(line: string, out: unknown[]): void {
    if (!line || line.startsWith(':') || line.startsWith('event:') || line.startsWith('id:')) {
      return;
    }
    const payload = line.startsWith('data:') ? line.slice(5).trim() : line;
    if (!payload || payload === '[DONE]') return;

    const parsed = JSON.parse(payload);
    if (Array.isArray(parsed)) {
      out.push(...parsed);
    } else {
      out.push(parsed);
    }
  }
}

/**
 * Consume a Web ReadableStream<Uint8Array | string> into an async generator of A2UI messages.
 */
export async function* readA2UIStream(
  stream: ReadableStream<Uint8Array | string>,
): AsyncGenerator<unknown> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const parser = new JsonlStreamParser();

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const text = typeof value === 'string' ? value : decoder.decode(value, { stream: true });
      for (const msg of parser.feed(text)) {
        yield msg;
      }
    }
    for (const msg of parser.flush()) {
      yield msg;
    }
  } finally {
    reader.releaseLock();
  }
}
