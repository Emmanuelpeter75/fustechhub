import type { ReactNode } from 'react';

// Update content is plain text with a few markers: "# Heading", "- bullet", "1. numbered", "**bold**".
// It is rendered as React elements (never as raw HTML), so content cannot inject scripts.

function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export function RichText({ body }: { body: string }) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push(<p key={blocks.length} className="font-body text-body-md leading-relaxed text-light-on-surface text-pretty">{renderInline(paragraph.join(' '))}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? 'ol' : 'ul';
    blocks.push(
      <Tag key={blocks.length} className={`${list.ordered ? 'list-decimal' : 'list-disc'} flex flex-col gap-1.5 pl-5 font-body text-body-sm text-light-on-surface-variant`}>
        {list.items.map((item, index) => <li key={index}>{renderInline(item)}</li>)}
      </Tag>,
    );
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);

    if (!line) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      blocks.push(<h2 key={blocks.length} className="mt-2 font-headline text-title-md text-light-primary">{renderInline(heading[2]!)}</h2>);
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]!);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();

  return <div className="flex flex-col gap-3">{blocks}</div>;
}

// A short plain-text preview for cards.
export function previewText(body: string, max = 140): string {
  const plain = body
    .replace(/\*\*/g, '')
    .split('\n')
    .map((line) => line.replace(/^(#{1,3}\s+|[-*]\s+|\d+[.)]\s+)/, '').trim())
    .filter(Boolean)
    .join(' ');
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}
