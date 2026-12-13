// Converts between the editor's on-screen content (HTML) and the stored text format:
//   "## Heading", "- bullet", "1. numbered", "**bold**", blank line between paragraphs.
// Only text the editor itself produces is ever turned into HTML, and it is escaped first.

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inlineToHtml(text: string): string {
  return escapeHtml(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part) => (part.startsWith('**') && part.endsWith('**') && part.length > 4 ? `<b>${part.slice(2, -2)}</b>` : part))
    .join('');
}

export function markdownToHtml(body: string): string {
  const out: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) out.push(`<p>${inlineToHtml(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.tag}>${list.items.map((item) => `<li>${inlineToHtml(item)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };

  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);

    if (!line) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      out.push(`<h2>${inlineToHtml(heading[1]!)}</h2>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const tag = numbered ? 'ol' : 'ul';
      if (list && list.tag !== tag) flushList();
      list ??= { tag, items: [] };
      list.items.push((bullet ?? numbered)![1]!);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return out.join('');
}

function inlineToText(node: Node): string {
  let out = '';
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      out += (child.textContent ?? '').replace(/\u00a0/g, ' ');
    } else if (child.nodeType === 1) {
      const el = child as HTMLElement;
      if (el.tagName === 'BR') {
        out += ' ';
      } else if (el.tagName === 'B' || el.tagName === 'STRONG') {
        const inner = inlineToText(el);
        const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
        out += match[2] ? `${match[1]}**${match[2]}**${match[3]}` : inner;
      } else {
        out += inlineToText(el);
      }
    }
  });
  return out;
}

const HEADING_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);

export function htmlToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];

  const walk = (parent: Node) => {
    parent.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const text = (child.textContent ?? '').replace(/\u00a0/g, ' ').trim();
        if (text) blocks.push(text);
        return;
      }
      if (child.nodeType !== 1) return;
      const el = child as HTMLElement;

      if (HEADING_TAGS.has(el.tagName)) {
        const text = inlineToText(el).replace(/\*\*/g, '').trim();
        if (text) blocks.push(`## ${text}`);
      } else if (el.tagName === 'UL' || el.tagName === 'OL') {
        const lines: string[] = [];
        el.querySelectorAll(':scope > li').forEach((li, index) => {
          const text = inlineToText(li).trim();
          if (text) lines.push(el.tagName === 'UL' ? `- ${text}` : `${index + 1}. ${text}`);
        });
        if (lines.length > 0) blocks.push(lines.join('\n'));
      } else if (el.tagName === 'DIV' && el.querySelector('p, div, ul, ol, h1, h2, h3')) {
        walk(el);
      } else {
        const text = inlineToText(el).trim();
        if (text) blocks.push(text);
      }
    });
  };

  walk(root);
  return blocks.join('\n\n');
}