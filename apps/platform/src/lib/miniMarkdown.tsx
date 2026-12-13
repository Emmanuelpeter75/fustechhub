import type { ReactNode } from 'react';

// A tiny, safe formatter for AI answers: paragraphs, "- " bullet lists and **bold**.
// It builds React elements (never raw HTML), so nothing in an answer can inject markup or scripts.

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={index} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

export function MiniMarkdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(
        <p key={`p${blocks.length}`} className="font-body text-body-sm leading-relaxed text-light-on-surface">
          {inline(paragraph.join(' '))}
        </p>,
      );
      paragraph = [];
    }
  };
  const flushBullets = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`u${blocks.length}`} className="flex list-disc flex-col gap-1 pl-5 font-body text-body-sm text-light-on-surface-variant">
          {bullets.map((item, i) => (
            <li key={i}>{inline(item)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      bullets.push(bullet[1]);
    } else if (line === '') {
      flushParagraph();
      flushBullets();
    } else {
      flushBullets();
      paragraph.push(line.replace(/^#{1,6}\s+/, ''));
    }
  }
  flushParagraph();
  flushBullets();
  return <>{blocks}</>;
}
