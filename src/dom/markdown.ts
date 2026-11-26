/**
 * Zero-innerHTML safe Markdown -> DOM renderer for A2UI Text components.
 * Supports headings (#..#####), unordered lists, blockquotes, bold, italic,
 * inline code, and protocol-sanitized links.
 */

import { sanitizeUrl } from '../core/functions.js';

function appendInline(doc: Document, parent: Node, text: string): void {
  // Tokenize inline code, links [label](url), bold **text**, italic *text*
  const tokenRe = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)));
    }

    if (match[1] !== undefined) {
      const code = doc.createElement('code');
      code.textContent = match[1];
      parent.appendChild(code);
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const safe = sanitizeUrl(match[3]);
      if (safe) {
        const a = doc.createElement('a');
        a.href = safe;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = match[2];
        parent.appendChild(a);
      } else {
        parent.appendChild(doc.createTextNode(match[2]));
      }
    } else if (match[4] !== undefined) {
      const strong = doc.createElement('strong');
      strong.textContent = match[4];
      parent.appendChild(strong);
    } else if (match[5] !== undefined) {
      const em = doc.createElement('em');
      em.textContent = match[5];
      parent.appendChild(em);
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(doc.createTextNode(text.slice(lastIndex)));
  }
}

export function renderInlineMarkdown(doc: Document, target: HTMLElement, text: string): void {
  target.textContent = '';
  appendInline(doc, target, text);
}

/**
 * Render block + inline Markdown safely into a container using only DOM APIs.
 * If text is single-line plain/inline text without block markers, renders inline directly.
 */
export function renderMarkdown(doc: Document, container: HTMLElement, raw: string): void {
  container.textContent = '';
  if (!raw) return;

  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const hasBlocks =
    lines.length > 1 ||
    /^(#{1,5}\s|[-*]\s|>\s)/.test(lines[0] ?? '');

  if (!hasBlocks) {
    appendInline(doc, container, raw);
    return;
  }

  let listEl: HTMLUListElement | null = null;
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const p = doc.createElement('p');
    appendInline(doc, p, paragraphLines.join(' '));
    container.appendChild(p);
    paragraphLines = [];
  };

  const flushList = () => {
    if (listEl) {
      container.appendChild(listEl);
      listEl = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = /^(#{1,5})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const level = headingMatch[1]!.length;
      const h = doc.createElement(`h${level}`);
      appendInline(doc, h, headingMatch[2]!);
      container.appendChild(h);
      continue;
    }

    const listMatch = /^[-*]\s+(.*)$/.exec(trimmed);
    if (listMatch) {
      flushParagraph();
      if (!listEl) listEl = doc.createElement('ul');
      const li = doc.createElement('li');
      appendInline(doc, li, listMatch[1]!);
      listEl.appendChild(li);
      continue;
    }

    const quoteMatch = /^>\s+(.*)$/.exec(trimmed);
    if (quoteMatch) {
      flushParagraph();
      flushList();
      const bq = doc.createElement('blockquote');
      appendInline(doc, bq, quoteMatch[1]!);
      container.appendChild(bq);
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushList();
}
