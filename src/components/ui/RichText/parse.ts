import { WEB_ORIGIN } from '@/config/web';
/**
 * A small, safe HTML reader for the CMS content the API returns (project descriptions, FAQ
 * answers, city guides, blog posts). The tag survey in docs/api-inventory.md → "HTML content"
 * found 25 tags, all rich-text-editor output, so this handles exactly that and nothing more:
 *
 *   - known tags become blocks (paragraph, heading, list, table) and inline marks (bold,
 *     italic, underline, link);
 *   - unknown tags are dropped but their text is kept;
 *   - script/style/iframe/… are dropped with their content;
 *   - all inline styles, classes and other attributes are ignored (pasted fonts and colours
 *     would break dark mode and text scaling);
 *   - links keep only http(s), mailto and tel URLs.
 *
 * Pure functions, no React: unit-tested in __tests__/parse.test.ts.
 */

export interface TextNode {
  type: 'text';
  text: string;
}
export interface ElementNode {
  type: 'element';
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
}
export type HtmlNode = TextNode | ElementNode;

/** Content of these tags is never shown. */
const DROP_WITH_CONTENT = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'noscript',
  'template',
  'svg',
  'math',
  'head',
  'title',
  'select',
  'textarea',
  'button',
  'form',
  'video',
  'audio',
  'canvas',
]);

const VOID = new Set(['br', 'col', 'img', 'hr', 'input', 'meta', 'link', 'wbr', 'source', 'area']);

/** Attributes worth keeping; everything else (style, class, data-*, …) is discarded. */
const KEEP_ATTRS = new Set(['href']);

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  bull: '•',
  middot: '·',
  rarr: '→',
  larr: '←',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  times: '×',
  rupee: '₹',
  euro: '€',
  pound: '£',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  sup2: '²',
  zwj: '',
  zwnj: '',
  shy: '',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '';
      try {
        return String.fromCodePoint(code);
      } catch {
        return '';
      }
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

const TOKEN =
  /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<![^>]*>|<\?[^>]*>|<\/?([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of raw.matchAll(ATTR)) {
    const name = match[1]?.toLowerCase();
    if (!name || !KEEP_ATTRS.has(name)) continue;
    attrs[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '').trim();
  }
  return attrs;
}

function lastIndex<T>(items: readonly T[], test: (item: T) => boolean): number {
  for (let i = items.length - 1; i >= 0; i -= 1) if (test(items[i]!)) return i;
  return -1;
}

/** HTML → tree. Never throws; unbalanced tags are closed or ignored like a browser would. */
export function parseHtml(html: string | null | undefined): HtmlNode[] {
  const root: ElementNode = { type: 'element', tag: '#root', attrs: {}, children: [] };
  if (!html) return root.children;

  const stack: ElementNode[] = [root];
  /** Inside a dropped element: the tag name and its nesting depth */
  let dropping: { tag: string; depth: number } | null = null;
  let last = 0;

  const pushText = (raw: string) => {
    if (dropping || !raw) return;
    const parent = stack[stack.length - 1]!;
    parent.children.push({ type: 'text', text: decodeEntities(raw) });
  };

  for (const match of html.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    pushText(html.slice(last, index));
    last = index + match[0].length;

    const name = match[1]?.toLowerCase();
    if (!name) continue; // comment, doctype, CDATA, processing instruction
    const closing = match[0][1] === '/';
    const selfClosing = match[3] === '/' || VOID.has(name);

    if (dropping) {
      if (name === dropping.tag) {
        if (closing) dropping.depth -= 1;
        else if (!selfClosing) dropping.depth += 1;
        if (dropping.depth === 0) dropping = null;
      }
      continue;
    }

    if (DROP_WITH_CONTENT.has(name)) {
      if (!closing && !selfClosing) dropping = { tag: name, depth: 1 };
      continue;
    }

    if (closing) {
      // Close up to the matching open tag; a stray closing tag is ignored
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i]!.tag === name) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const element: ElementNode = {
      type: 'element',
      tag: name,
      attrs: parseAttrs(match[2] ?? ''),
      children: [],
    };
    // <p> and <li> can't nest in themselves: an open one is closed first, as browsers do
    if (name === 'p' || name === 'li') {
      const open = lastIndex(stack, (node) => node.tag === name);
      const listBoundary = lastIndex(stack, (node) => node.tag === 'ul' || node.tag === 'ol');
      if (open > 0 && (name === 'p' || open > listBoundary)) stack.length = open;
    }
    stack[stack.length - 1]!.children.push(element);
    if (!selfClosing) stack.push(element);
  }
  pushText(html.slice(last));
  return root.children;
}

// ---------- Blocks: what the renderer draws ----------

export interface InlineMarks {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  href?: string;
}
export type Inline = ({ text: string } & InlineMarks) | { lineBreak: true };

export type Block =
  | { kind: 'paragraph'; inlines: Inline[] }
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; inlines: Inline[] }
  | { kind: 'list'; ordered: boolean; items: Block[][] }
  | { kind: 'table'; rows: { header: boolean; cells: Inline[][] }[] };

const HEADINGS: Record<string, 1 | 2 | 3 | 4> = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 4, h6: 4 };
const BLOCK_CONTAINERS = new Set([
  'p',
  'div',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'blockquote',
  'figure',
  'figcaption',
  'center',
  'pre',
  'address',
  'dl',
  'dt',
  'dd',
]);

/** Only links that are safe to open; everything else is shown as plain text. */
export function safeHref(href: string | undefined): string | undefined {
  const value = href?.trim();
  if (!value) return undefined;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value;
  // Site-relative links ("/flats-in-noida") belong to the website
  if (value.startsWith('/') && !value.startsWith('//')) return `${WEB_ORIGIN}${value}`;
  return undefined;
}

function markFor(tag: string, attrs: Record<string, string>): InlineMarks | null {
  switch (tag) {
    case 'strong':
    case 'b':
      return { bold: true };
    case 'em':
    case 'i':
    case 'cite':
      return { italic: true };
    case 'u':
    case 'ins':
      return { underline: true };
    case 'a': {
      const href = safeHref(attrs.href);
      return href ? { href } : null;
    }
    default:
      return null;
  }
}

/** Collapses whitespace like a browser and trims the edges of a block. */
function normalizeInlines(inlines: Inline[]): Inline[] {
  const out: Inline[] = [];
  let previousEndsWithSpace = true; // start of block: drop leading space
  for (const inline of inlines) {
    if ('lineBreak' in inline) {
      // Trailing space before a line break is dropped
      const prev = out[out.length - 1];
      if (prev && 'text' in prev) prev.text = prev.text.replace(/ +$/, '');
      out.push(inline);
      previousEndsWithSpace = true;
      continue;
    }
    let text = inline.text.replace(/[\t\n\r\f ]+/g, ' ').replace(/ /g, ' ');
    if (previousEndsWithSpace) text = text.replace(/^ +/, '');
    text = text.replace(/ {2,}/g, ' ');
    if (!text) continue;
    previousEndsWithSpace = text.endsWith(' ');
    const prev = out[out.length - 1];
    // Merge neighbours with the same marks (fewer nested Text elements)
    if (
      prev &&
      'text' in prev &&
      prev.bold === inline.bold &&
      prev.italic === inline.italic &&
      prev.underline === inline.underline &&
      prev.href === inline.href
    ) {
      prev.text += text;
    } else {
      out.push({ ...inline, text });
    }
  }
  // Trailing spaces and line breaks
  while (out.length) {
    const tail = out[out.length - 1]!;
    if ('lineBreak' in tail) {
      out.pop();
      continue;
    }
    tail.text = tail.text.replace(/ +$/, '');
    if (!tail.text) {
      out.pop();
      continue;
    }
    break;
  }
  return out;
}

const hasText = (inlines: Inline[]) => inlines.some((inline) => 'text' in inline && inline.text);

/** Tree → blocks. Inline content between blocks becomes its own paragraph. */
export function toBlocks(nodes: HtmlNode[]): Block[] {
  const blocks: Block[] = [];
  let pending: Inline[] = [];

  const flush = () => {
    const inlines = normalizeInlines(pending);
    pending = [];
    if (hasText(inlines)) blocks.push({ kind: 'paragraph', inlines });
  };

  const collectInlines = (node: HtmlNode, marks: InlineMarks, into: Inline[]) => {
    if (node.type === 'text') {
      into.push({ text: node.text, ...marks });
      return;
    }
    if (node.tag === 'br') {
      into.push({ lineBreak: true });
      return;
    }
    const next = { ...marks, ...markFor(node.tag, node.attrs) };
    for (const child of node.children) collectInlines(child, next, into);
  };

  const isBlockish = (node: HtmlNode): boolean =>
    node.type === 'element' &&
    (BLOCK_CONTAINERS.has(node.tag) ||
      node.tag in HEADINGS ||
      node.tag === 'ul' ||
      node.tag === 'ol' ||
      node.tag === 'li' ||
      node.tag === 'table' ||
      node.tag === 'hr' ||
      // Inline wrappers (span, strong…) around blocks: walk into them as containers
      node.children.some(isBlockish));

  const walk = (node: HtmlNode, marks: InlineMarks) => {
    if (node.type === 'text' || !isBlockish(node)) {
      collectInlines(node, marks, pending);
      return;
    }
    const { tag } = node;
    const level = HEADINGS[tag];
    if (level) {
      flush();
      const inlines: Inline[] = [];
      for (const child of node.children) collectInlines(child, marks, inlines);
      const clean = normalizeInlines(inlines);
      if (hasText(clean)) blocks.push({ kind: 'heading', level, inlines: clean });
      return;
    }
    if (tag === 'ul' || tag === 'ol') {
      flush();
      const items: Block[][] = [];
      for (const child of node.children) {
        if (child.type === 'element' && child.tag === 'li') {
          const item = toBlocks(child.children);
          if (item.length) items.push(item);
        } else if (child.type === 'element' && (child.tag === 'ul' || child.tag === 'ol')) {
          // A nested list placed directly in the list: attach to the previous item
          const nested = toBlocks([child]);
          if (items.length) items[items.length - 1]!.push(...nested);
          else items.push(nested);
        }
      }
      if (items.length) blocks.push({ kind: 'list', ordered: tag === 'ol', items });
      return;
    }
    if (tag === 'table') {
      flush();
      const table = toTable(node);
      if (table.rows.length) blocks.push(table);
      return;
    }
    if (tag === 'hr') {
      flush();
      return;
    }
    // p, div and friends (and inline wrappers holding blocks)
    const own = { ...marks, ...markFor(tag, node.attrs) };
    flush();
    for (const child of node.children) walk(child, own);
    flush();
  };

  for (const node of nodes) walk(node, {});
  flush();
  return blocks;
}

function toTable(table: ElementNode): Extract<Block, { kind: 'table' }> {
  const rows: { header: boolean; cells: Inline[][] }[] = [];
  const visit = (node: HtmlNode, inHead: boolean) => {
    if (node.type !== 'element') return;
    if (node.tag === 'tr') {
      const cells: Inline[][] = [];
      let header = inHead;
      for (const cell of node.children) {
        if (cell.type !== 'element' || (cell.tag !== 'td' && cell.tag !== 'th')) continue;
        if (cell.tag === 'th') header = true;
        const inlines: Inline[] = [];
        // Cell paragraphs are joined with line breaks
        cell.children.forEach((child) => {
          const before = inlines.length;
          const blocks = toBlocks([child]);
          if (!blocks.length) return;
          if (before) inlines.push({ lineBreak: true });
          blocks.forEach((block, i) => {
            if (i) inlines.push({ lineBreak: true });
            inlines.push(...blockInlines(block));
          });
        });
        cells.push(normalizeInlines(inlines));
      }
      if (cells.some(hasText)) rows.push({ header, cells });
      return;
    }
    // Nested tables are flattened into the outer one
    for (const child of node.children) visit(child, inHead || node.tag === 'thead');
  };
  for (const child of table.children) visit(child, false);

  const width = Math.max(0, ...rows.map((row) => row.cells.length));
  for (const row of rows) while (row.cells.length < width) row.cells.push([]);
  return { kind: 'table', rows };
}

function blockInlines(block: Block): Inline[] {
  switch (block.kind) {
    case 'paragraph':
    case 'heading':
      return block.inlines;
    case 'list':
      return block.items.flatMap((item, i) => [
        ...(i ? [{ lineBreak: true } as const] : []),
        { text: block.ordered ? `${i + 1}. ` : '• ' },
        ...item.flatMap(blockInlines),
      ]);
    case 'table':
      return block.rows.flatMap((row, i) => [
        ...(i ? [{ lineBreak: true } as const] : []),
        ...row.cells.flatMap((cell, j) => (j ? [{ text: ' · ' }, ...cell] : cell)),
      ]);
  }
}

/** Convenience: HTML → blocks. */
export function htmlToBlocks(html: string | null | undefined): Block[] {
  return toBlocks(parseHtml(html));
}

/**
 * Plain text for previews, screen readers and search. Cheap: no tree is built, so it can run
 * on a 75 KB city description without parsing it.
 */
export function htmlToPlainText(html: string | null | undefined, maxLength = Infinity): string {
  if (!html) return '';
  let out = '';
  let last = 0;
  let dropping: string | null = null;
  for (const match of html.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (!dropping) out += html.slice(last, index);
    last = index + match[0].length;
    const name = match[1]?.toLowerCase();
    if (!name) continue;
    const closing = match[0][1] === '/';
    if (dropping) {
      if (closing && name === dropping) dropping = null;
      continue;
    }
    if (DROP_WITH_CONTENT.has(name) && !closing) {
      dropping = name;
      continue;
    }
    // Block boundaries become spaces so words don't run together
    if (
      name === 'br' ||
      name in HEADINGS ||
      BLOCK_CONTAINERS.has(name) ||
      /^(li|tr|td|th)$/.test(name)
    ) {
      out += ' ';
    }
    if (out.length > maxLength * 2 + 200) break;
  }
  if (!dropping && out.length <= maxLength * 2 + 200) out += html.slice(last);
  const text = decodeEntities(out).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const space = cut.lastIndexOf(' ');
  return `${(space > maxLength * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
