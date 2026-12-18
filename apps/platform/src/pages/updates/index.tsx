import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon, StateMessage } from '@fustechhub/ui';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { CATEGORY_LABEL, categoryOf, type UpdateCategory } from '../../lib/updateCategory';
import { previewText, RichText } from '../../lib/richText';
import { ShareButton } from '../../components/ShareButton';
import { fetchUpdates, PUBLISHER_LABEL, recordUpdateView, type UpdateItem } from '../../services/updates';

type Tab = 'all' | UpdateCategory;

const TABS: { id: Tab; label: string; empty: string }[] = [
  { id: 'all', label: 'All Updates', empty: 'No updates yet' },
  { id: 'announcements', label: 'Announcements', empty: 'No announcements yet' },
  { id: 'events', label: 'Events', empty: 'No events yet' },
  { id: 'guides', label: 'Guides', empty: 'No guides yet' },
];

const TAB_ACTIVE = 'rounded-full bg-electric-blue px-3.5 py-1.5 font-label text-label-md text-light-on-primary';
const TAB_IDLE =
  'rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-1.5 font-label text-label-md text-light-on-surface-variant';

const load = () => fetchUpdates();

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function eventDateTime(value: string): string {
  const date = new Date(value);
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}

// Eye icon and view count. Shown on the Updates page only, never on the homepage.
function ViewCount({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-label text-label-sm tabular-nums text-light-on-surface-variant" aria-label={`${count} views`}>
      <Icon name="visibility" className="text-[16px]" />
      <span>{count.toLocaleString('en-US')}</span>
    </span>
  );
}

function Badges({ update, soft }: { update: UpdateItem; soft?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${soft ? 'bg-electric-blue/10 text-electric-blue' : 'bg-sky-tint text-light-secondary'}`}>
        {PUBLISHER_LABEL[update.publisher_role]}
      </span>
      {update.publisher_department ? (
        <span className="rounded-full bg-light-surface-container-low px-2.5 py-0.5 font-label text-label-sm text-light-on-surface-variant">
          {update.publisher_department}
        </span>
      ) : null}
    </div>
  );
}

export default function UpdatesPage() {
  const { data, error, isLoading, reload } = useAsyncData(load);
  const [tab, setTab] = useState<Tab>('all');
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const covers = useSignedUrls((data ?? []).map((item) => item.cover_image_key));

  const reading = openId && data ? data.find((item) => item.id === openId) ?? null : null;

  // Latest counts returned by the server after a view is recorded, keyed by update id.
  const [liveCounts, setLiveCounts] = useState<Record<string, number>>({});
  const recorded = useRef<Set<string>>(new Set());
  const countOf = (item: UpdateItem) => liveCounts[item.id] ?? item.view_count ?? 0;

  // Keep the page at the top when an article opens or closes.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [openId]);

  // Opening an update counts one view for this signed-in user.
  useEffect(() => {
    if (!reading || recorded.current.has(reading.id)) return;
    recorded.current.add(reading.id);
    void recordUpdateView(reading.id).then((total) => {
      if (total !== null) setLiveCounts((prev) => ({ ...prev, [reading.id]: total }));
    });
  }, [reading]);

  if (reading) {
    const cover = reading.cover_image_key ? covers[reading.cover_image_key] : undefined;
    const category = CATEGORY_LABEL[categoryOf(reading)];
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <div>
          <button
            type="button"
            onClick={() => setParams({})}
            className="inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-primary"
          >
            <Icon name="arrow_back" className="text-[18px]" />
            <span>Back to Updates</span>
          </button>
          {(
            <ShareButton url={`${window.location.origin}/share/u/${reading.id}`} title={reading.title} label="Share" className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-label text-label-md text-light-primary" />
          )}
        </div>

        <article className="flex flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
          {cover ? <img loading="lazy" decoding="async" src={cover} alt={reading.title} className="h-48 w-full object-cover" /> : null}
          <div className="flex flex-col gap-5 p-5">
            <div className="flex flex-col gap-2.5 border-b border-light-outline-variant/60 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-sky-tint px-2.5 py-0.5 font-label text-label-sm text-light-secondary">{category}</span>
                  <Badges update={reading} soft />
                </div>
                <div className="flex items-center gap-3">
                  <ViewCount count={countOf(reading)} />
                  <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant">{shortDate(reading.created_at)}</span>
                </div>
              </div>
              <h1 className="font-headline text-headline-md text-light-primary">{reading.title}</h1>
              {reading.event_at ? (
                <div className="flex items-center gap-2 rounded-xl bg-sky-tint/70 px-3 py-2 font-label text-label-sm text-light-secondary">
                  <Icon name="event" className="text-[16px]" />
                  <span>{eventDateTime(reading.event_at)}</span>
                </div>
              ) : null}
            </div>

            <RichText body={reading.body} />

            {reading.cta_label && reading.cta_url ? (
              <div className="border-t border-light-outline-variant/60 pt-3">
                <a
                  href={reading.cta_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-electric-blue py-3 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover"
                >
                  <span>{reading.cta_label}</span>
                  <Icon name="open_in_new" className="text-[18px]" />
                </a>
              </div>
            ) : null}
          </div>
        </article>
      </div>
    );
  }

  // Pinned updates stay first (newest pin first). Unpinning returns an update to its normal place.
  const items = (data ?? [])
    .filter((item) => tab === 'all' || categoryOf(item) === tab)
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
  const activeTab = TABS.find((t) => t.id === tab)!;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <section className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-md text-light-primary">Updates</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
          Campus announcements, departmental notices, guides, and events from Admin and HODs.
        </p>
      </section>

      <nav aria-label="Update categories" className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant/60 pb-3">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={tab === t.id ? TAB_ACTIVE : TAB_IDLE}>
            {t.label}
          </button>
        ))}
      </nav>

      <section aria-label="Published updates" className="flex flex-col gap-4">
        {isLoading ? <p className="text-sm text-light-on-surface-variant">Loading…</p> : null}
        {error ? <StateMessage icon="cloud_off" title="Could not load updates" description={error} actionLabel="Try again" onAction={reload} /> : null}
        {data && items.length === 0 ? <StateMessage icon="campaign" title={activeTab.empty} /> : null}

        {items.map((item) => {
          const cover = item.cover_image_key ? covers[item.cover_image_key] : undefined;
          return (
            <article key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
              {cover ? <img loading="lazy" decoding="async" src={cover} alt={item.title} className="h-44 w-full object-cover" /> : null}
              <div className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badges update={item} />
                  <div className="flex items-center gap-3">
                    <ViewCount count={countOf(item)} />
                    <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant">{shortDate(item.created_at)}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm uppercase tracking-wide text-electric-blue">{CATEGORY_LABEL[categoryOf(item)]}</span>
                  <h2 className="font-headline text-title-md leading-snug text-light-primary">{item.title}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">{previewText(item.body, 160)}</p>
                </div>

                {item.event_at ? (
                  <div className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-sky-tint/70 px-2.5 py-1 font-label text-label-sm text-light-secondary">
                    <Icon name="event" className="text-[15px]" />
                    <span>{eventDateTime(item.event_at)}</span>
                  </div>
                ) : null}

                <div className="flex items-center gap-2 border-t border-light-outline-variant/60 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setParams({ open: item.id })}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-electric-blue px-4 py-2.5 font-label text-label-md text-light-on-primary hover:bg-electric-blue-hover"
                  >
                    <span>Read</span>
                    <Icon name="arrow_forward" className="text-[16px]" />
                  </button>
                  {item.cta_label && item.cta_url ? (
                    <a
                      href={item.cta_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={item.cta_label ?? undefined}
                      className="inline-flex min-w-0 max-w-full flex-1 items-center justify-center gap-1.5 rounded-xl bg-light-surface-container-low px-3 py-2.5 font-label text-label-md text-light-primary hover:bg-light-surface-container"
                    >
                      <span className="min-w-0 truncate">{item.cta_label}</span>
                      <Icon name="open_in_new" className="text-[15px]" />
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
