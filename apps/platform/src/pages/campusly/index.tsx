import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MiniMarkdown } from '../../lib/miniMarkdown';
import {
  CampuslyRequestError,
  fetchQuota,
  type Quota,
  prepareAttachment,
  streamCampusly,
  type ChatMeta,
  type HistoryTurn,
  type PreparedAttachment,
} from '../../services/campusly';

const SUGGESTIONS = [
  { icon: 'school', text: 'What are the admission requirements for FUSTECH?' },
  { icon: 'campaign', text: 'How do I check the latest university updates?' },
  { icon: 'computer', text: 'Tell me about the Computer Science programme.' },
  { icon: 'apartment', text: 'How do I find accommodation around FUSTECH?' },
];

interface UserTurn {
  id: number;
  role: 'user';
  text: string;
  attachment: { name: string; isImage: boolean; previewUrl: string | null } | null;
}

interface AssistantTurn {
  id: number;
  role: 'assistant';
  state: 'loading' | 'streaming' | 'done' | 'error';
  status: string;
  text: string;
  meta: ChatMeta | null;
  error: string | null;
}

type Turn = UserTurn | AssistantTurn;

const cardClass = 'rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-4';

// Removes citation tags such as 【1†L1-L4】 that older replies may already contain.
function cleanCitations(text: string): string {
  return text.replace(/【[^】]*】/g, '');
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function CampuslyPage() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<PreparedAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [quota, setQuota] = useState<Quota | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const idRef = useRef(1);
  // What each assistant turn was asked, so Retry can repeat it. Lives in memory only.
  const requestsRef = useRef(new Map<number, { message: string; attachment: PreparedAttachment | null; history: HistoryTurn[] }>());

  useEffect(() => {
    void fetchQuota().then(setQuota);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns]);

  // Leaving the page cancels any answer in progress and frees picture previews.
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const patch = (id: number, change: Partial<AssistantTurn>) =>
    setTurns((all) => all.map((t) => (t.id === id && t.role === 'assistant' ? { ...t, ...change } : t)));

  const run = useCallback(async (assistantId: number) => {
    const request = requestsRef.current.get(assistantId);
    if (!request) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    patch(assistantId, { state: 'loading', status: '', text: '', meta: null, error: null });
    try {
      await streamCampusly(
        { message: request.message, history: request.history, attachment: request.attachment },
        {
          onStatus: (status) => patch(assistantId, { status }),
          onDelta: (piece) =>
            setTurns((all) =>
              all.map((t) => (t.id === assistantId && t.role === 'assistant' ? { ...t, state: 'streaming', text: t.text + piece } : t)),
            ),
          onMeta: (meta) => {
            patch(assistantId, { meta });
            if (meta.quota) setQuota(meta.quota);
          },
        },
        controller.signal,
      );
      setTurns((all) => all.map((t) => (t.id === assistantId && t.role === 'assistant' ? { ...t, state: 'done' } : t)));
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      const message = error instanceof CampuslyRequestError ? error.message : 'Something went wrong. Please try again.';
      patch(assistantId, { state: 'error', error: message });
      void fetchQuota().then((q) => q && setQuota(q));
    } finally {
      setBusy(false);
    }
  }, []);

  function send(text: string) {
    const message = text.trim();
    if ((!message && !attachment) || busy || blocked) return;
    const finalMessage = message || 'Please explain this attached file.';
    const history: HistoryTurn[] = turns
      .filter((t): t is UserTurn | (AssistantTurn & { state: 'done' }) => t.role === 'user' || (t.role === 'assistant' && t.state === 'done' && !!t.text))
      .map((t) => ({ role: t.role, text: cleanCitations(t.text) }));
    const userId = idRef.current++;
    const assistantId = idRef.current++;
    requestsRef.current.set(assistantId, { message: finalMessage, attachment, history });
    setTurns((all) => [
      ...all,
      { id: userId, role: 'user', text: finalMessage, attachment: attachment ? { name: attachment.name, isImage: attachment.isImage, previewUrl: attachment.previewUrl } : null },
      { id: assistantId, role: 'assistant', state: 'loading', status: '', text: '', meta: null, error: null },
    ]);
    setInput('');
    setAttachment(null);
    setAttachError(null);
    if (fileRef.current) fileRef.current.value = '';
    void run(assistantId);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setAttachError(null);
    try {
      setAttachment(await prepareAttachment(file, quota?.maxUploadMb));
    } catch (error) {
      setAttachment(null);
      setAttachError((error as Error).message);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function removeAttachment() {
    setAttachment(null);
    setAttachError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send(input);
  }

  const started = turns.length > 0;
  const left = quota ? Math.max(quota.limit - quota.used, 0) : null;
  const limitReached = left === 0;
  const maintenance = quota?.enabled === false ? quota.maintenance || 'Campusly AI is temporarily unavailable.' : null;
  const blocked = limitReached || maintenance !== null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
      <div className="mb-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-1.5 font-label text-label-md text-light-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back to Home</span>
        </Link>
      </div>

      {maintenance ? (
        <div role="status" className="mb-4 flex items-start gap-2.5 rounded-2xl bg-light-error-container p-4 text-light-on-error-container">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">construction</span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md">Campusly AI is under maintenance</span>
            <p className="font-body text-body-sm">{maintenance}</p>
          </div>
        </div>
      ) : null}

      {!started ? (
        <section className="flex flex-1 flex-col justify-center gap-5 py-4">
          <div className="flex flex-col gap-2">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-sky-tint px-3 py-1 font-label text-label-sm text-light-secondary">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">auto_awesome</span>
              <span>Campusly AI</span>
            </div>
            <h1 className="text-balance font-headline text-headline-lg-mobile text-light-primary md:text-headline-lg">
              How can I help you at FUSTECH today?
            </h1>
            <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
              Ask about university programmes, admissions, campus updates, or upload a screenshot or document.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.text}
                type="button"
                onClick={() => send(s.text)}
                className="flex items-start gap-2.5 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-3.5 text-left transition-colors hover:border-electric-blue"
              >
                <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-electric-blue" aria-hidden="true">{s.icon}</span>
                <span className="font-label text-label-md text-light-primary">{s.text}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section aria-label="Campusly AI conversation" aria-live="polite" className="flex w-full flex-1 flex-col gap-5 pb-4">
          {turns.map((turn) =>
            turn.role === 'user' ? (
              <div key={turn.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-electric-blue px-4 py-2.5 text-light-on-primary">
                  {turn.attachment?.isImage && turn.attachment.previewUrl ? (
                    <img loading="lazy" decoding="async" src={turn.attachment.previewUrl} alt="Uploaded image" className="mb-2 h-28 w-40 rounded-xl object-cover" />
                  ) : turn.attachment ? (
                    <div className="mb-2 flex items-center gap-2 rounded-lg bg-light-on-primary/15 px-2.5 py-1 text-body-sm">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">description</span>
                      <span className="truncate">{turn.attachment.name}</span>
                    </div>
                  ) : null}
                  <p className="whitespace-pre-wrap break-words font-body text-body-md">{turn.text}</p>
                </div>
              </div>
            ) : (
              <AssistantBubble key={turn.id} turn={turn} onRetry={() => void run(turn.id)} busy={busy} />
            ),
          )}
          <div ref={bottomRef} />
        </section>
      )}

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t border-light-outline-variant/60 bg-light-surface/95 px-4 pb-4 pt-3 backdrop-blur">
        {attachment ? (
          <div className="flex w-fit items-center gap-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-2">
            {attachment.isImage && attachment.previewUrl ? (
              <img loading="lazy" decoding="async" src={attachment.previewUrl} alt="Attached file preview" className="h-10 w-10 rounded-lg object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-tint text-electric-blue">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">description</span>
              </div>
            )}
            <span className="max-w-[180px] truncate font-label text-label-sm text-light-primary">{attachment.name}</span>
            <button
              type="button"
              onClick={removeAttachment}
              aria-label="Remove attachment"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-light-surface-container-low text-light-on-surface"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
            </button>
          </div>
        ) : null}
        {attachError ? <p role="alert" className="font-body text-body-sm text-light-error">{attachError}</p> : null}

        <form
          onSubmit={onSubmit}
          className="flex items-center gap-2 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 focus-within:border-electric-blue"
        >
          <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach image or document"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-light-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">attach_file</span>
          </button>
          <input
            type="text"
            value={input}
            maxLength={2000}
            onChange={(e) => setInput(e.target.value)}
            disabled={blocked}
            placeholder={maintenance ? 'Campusly AI is under maintenance' : limitReached ? 'Daily limit reached' : 'Ask Campusly anything...'}
            className="flex-1 border-0 bg-transparent p-0 text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
          />
          <button
            type="submit"
            disabled={busy || blocked || (!input.trim() && !attachment)}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-electric-blue text-light-on-primary disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_upward</span>
          </button>
        </form>
        {maintenance ? (
          <p role="status" className="px-1 text-center font-body text-body-sm text-light-error">Chat is paused until maintenance ends.</p>
        ) : quota ? (
          <p role="status" className={`px-1 text-center font-body text-body-sm ${limitReached ? 'text-light-error' : 'text-light-on-surface-variant'}`}>
            {limitReached
              ? `You have used all ${quota.limit} questions for today. Campusly AI will be available again tomorrow.`
              : `${left} of ${quota.limit} questions left today`}
          </p>
        ) : null}
        <p className="px-1 text-center font-body text-body-sm text-light-on-surface-variant text-pretty">
          Campusly AI can make mistakes. Please double-check important information, such as admission requirements, fees and deadlines, with the official FUSTECH channels.
        </p>
      </div>
    </div>
  );
}

function AssistantBubble({ turn, onRetry, busy }: { turn: AssistantTurn; onRetry: () => void; busy: boolean }) {
  if (turn.state === 'loading') {
    return (
      <div role="status" className={`${cardClass} flex items-center gap-2.5 font-body text-body-sm text-light-on-surface-variant`}>
        <span className="flex items-center gap-1" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-electric-blue" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </span>
        {turn.status ? <span>{turn.status}</span> : <span className="sr-only">Campusly is typing</span>}
      </div>
    );
  }

  if (turn.state === 'error') {
    return (
      <div role="alert" className="flex flex-col gap-2.5 rounded-2xl bg-light-error-container p-4 text-light-on-error-container">
        <span className="font-label text-label-md">Temporary Service Interruption</span>
        <p className="font-body text-body-sm">{turn.error}</p>
        <button
          type="button"
          onClick={onRetry}
          disabled={busy}
          className="w-fit rounded-xl bg-light-error px-3.5 py-1.5 font-label text-label-sm text-light-on-error disabled:opacity-50"
        >
          Retry
        </button>
      </div>
    );
  }

  const meta = turn.meta;
  if (turn.state === 'done' && meta?.noReliable && !turn.text.trim()) {
    return (
      <div className={`${cardClass} flex flex-col gap-1.5`}>
        <h2 className="font-headline text-title-md text-light-primary">No Reliable Information Found</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          I could not find verified university information matching that question. Please check official FUSTECH notices or FUSTECHHub Updates.
        </p>
      </div>
    );
  }

  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px] text-electric-blue" aria-hidden="true">auto_awesome</span>
        <h2 className="font-headline text-title-md text-light-primary">Campusly AI</h2>
      </div>
      <MiniMarkdown text={cleanCitations(turn.text)} />

      {turn.state === 'done' && meta && !meta.smallTalk ? (
        <>
          {meta.updates.length > 0 ? (
            meta.updates.map((u) => (
              <div key={u.id} className="flex flex-col gap-1.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-3">
                <span className="font-label text-label-md text-light-primary">{u.title}</span>
                {formatDate(u.date) ? <span className="font-body text-body-sm text-light-on-surface-variant">{formatDate(u.date)}</span> : null}
                {u.summary ? <p className="font-body text-body-sm text-light-on-surface-variant">{u.summary}</p> : null}
                <Link to={u.link} className="inline-flex items-center gap-1 font-label text-label-sm text-electric-blue">
                  <span>View Update</span>
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
                </Link>
              </div>
            ))
          ) : (
            <p className="rounded-xl bg-light-surface-container-low px-3 py-2 font-body text-body-sm text-light-on-surface-variant">
              No relevant updates found.
            </p>
          )}

          {meta.sources.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-light-outline-variant/60 pt-2">
              {meta.sources.map((s) => {
                const label = `${s.title}${s.trust === 'external' ? ' (not official)' : ''}`;
                const chip = 'inline-flex max-w-full items-center gap-1 rounded-full bg-sky-tint px-2.5 py-1 font-label text-label-sm text-light-secondary';
                return s.internal ? (
                  <Link key={s.url} to={s.url} className={chip}>
                    <span className="truncate">{label}</span>
                  </Link>
                ) : (
                  <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className={chip}>
                    <span className="truncate">{label}</span>
                  </a>
                );
              })}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}