import { useCallback, useEffect, useRef, useState } from 'react';
import { htmlToMarkdown, markdownToHtml } from '../../lib/editorFormat';

type BlockKind = 'heading' | 'body' | 'ul' | 'ol';

interface RichTextEditorProps {
  labelId: string;
  initialValue: string;
  onChange: (markdown: string) => void;
}

const BUTTON =
  'flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 font-label text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue';
const BUTTON_ON = 'border-electric-blue bg-sky-tint text-electric-blue';
const BUTTON_OFF = 'border-light-outline-variant text-light-primary hover:bg-light-surface-container';

// Where the cursor currently is: inside a heading, a bullet list, a numbered list or normal text.
function blockAtCursor(root: HTMLElement): BlockKind {
  const selection = window.getSelection();
  let node: Node | null = selection?.anchorNode ?? null;
  while (node && node !== root) {
    if (node.nodeType === 1) {
      const tag = (node as HTMLElement).tagName;
      if (/^H[1-6]$/.test(tag)) return 'heading';
      if (tag === 'LI') return (node.parentElement?.tagName === 'OL' ? 'ol' : 'ul');
    }
    node = node.parentNode;
  }
  return 'body';
}

// A simple editor where the buttons change what you are typing: H (heading), Body, B (bold),
// bullets and numbers. The saved content stays in the plain text format the Updates page reads.
export function RichTextEditor({ labelId, initialValue, onChange }: RichTextEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [block, setBlock] = useState<BlockKind>('body');
  const [bold, setBold] = useState(false);
  const [isEmpty, setIsEmpty] = useState(!initialValue.trim());

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = markdownToHtml(initialValue);
    // The content is loaded once. After that the editor itself is the source of truth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshToolbar = useCallback(() => {
    const root = ref.current;
    const selection = window.getSelection();
    if (!root || !selection?.anchorNode || !root.contains(selection.anchorNode)) return;
    setBlock(blockAtCursor(root));
    setBold(document.queryCommandState('bold'));
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', refreshToolbar);
    return () => document.removeEventListener('selectionchange', refreshToolbar);
  }, [refreshToolbar]);

  function sync() {
    const root = ref.current;
    if (!root) return;
    const markdown = htmlToMarkdown(root);
    setIsEmpty(markdown.trim() === '');
    onChange(markdown);
    refreshToolbar();
  }

  function run(command: string, value?: string) {
    ref.current?.focus();
    document.execCommand(command, false, value);
    sync();
  }

  // Leaves a list first, because a list item cannot also be a heading or plain paragraph.
  function leaveList() {
    const root = ref.current;
    if (!root) return;
    const current = blockAtCursor(root);
    if (current === 'ul') document.execCommand('insertUnorderedList');
    if (current === 'ol') document.execCommand('insertOrderedList');
  }

  function toHeading() {
    ref.current?.focus();
    if (blockAtCursor(ref.current!) === 'heading') {
      document.execCommand('formatBlock', false, '<p>');
    } else {
      leaveList();
      document.execCommand('formatBlock', false, '<h2>');
    }
    sync();
  }

  function toBody() {
    ref.current?.focus();
    leaveList();
    document.execCommand('formatBlock', false, '<p>');
    sync();
  }

  function toList(kind: 'ul' | 'ol') {
    ref.current?.focus();
    const current = blockAtCursor(ref.current!);
    if (current === 'heading') document.execCommand('formatBlock', false, '<p>');
    document.execCommand(kind === 'ul' ? 'insertUnorderedList' : 'insertOrderedList');
    sync();
  }

  // Buttons must not take focus away from the text, or the cursor position is lost.
  const keepFocus = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Text formatting">
        <button type="button" onMouseDown={keepFocus} onClick={toHeading} aria-pressed={block === 'heading'} aria-label="Heading" title="Heading" className={`${BUTTON} font-headline text-label-lg ${block === 'heading' ? BUTTON_ON : BUTTON_OFF}`}>
          H
        </button>
        <button type="button" onMouseDown={keepFocus} onClick={toBody} aria-pressed={block === 'body'} aria-label="Body text" title="Body text" className={`${BUTTON} ${block === 'body' ? BUTTON_ON : BUTTON_OFF}`}>
          Body
        </button>
        <button type="button" onMouseDown={keepFocus} onClick={() => run('bold')} aria-pressed={bold} aria-label="Bold" title="Bold" className={`${BUTTON} font-headline text-label-lg font-bold ${bold ? BUTTON_ON : BUTTON_OFF}`}>
          B
        </button>
        <button type="button" onMouseDown={keepFocus} onClick={() => toList('ul')} aria-pressed={block === 'ul'} aria-label="Bulleted list" title="Bulleted list" className={`${BUTTON} ${block === 'ul' ? BUTTON_ON : BUTTON_OFF}`}>
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">format_list_bulleted</span>
        </button>
        <button type="button" onMouseDown={keepFocus} onClick={() => toList('ol')} aria-pressed={block === 'ol'} aria-label="Numbered list" title="Numbered list" className={`${BUTTON} ${block === 'ol' ? BUTTON_ON : BUTTON_OFF}`}>
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">format_list_numbered</span>
        </button>
      </div>

      <div className="relative">
        {isEmpty ? (
          <p className="pointer-events-none absolute left-3.5 top-3 font-body text-body-md text-light-on-surface-variant">
            Write the update here…
          </p>
        ) : null}
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          contentEditable
          suppressContentEditableWarning
          onFocus={() => document.execCommand('defaultParagraphSeparator', false, 'p')}
          onInput={sync}
          onPaste={(event) => {
            // Paste as plain text so copied web pages do not bring their own styling.
            event.preventDefault();
            document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
          }}
          className="min-h-[10rem] max-h-72 overflow-y-auto rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20 [&_b]:font-bold [&_h2]:mb-1 [&_h2]:mt-2 [&_h2]:font-headline [&_h2]:text-title-md [&_h2]:text-light-primary [&_li]:ml-0 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_p]:text-body-md [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5"
        />
      </div>
    </div>
  );
}