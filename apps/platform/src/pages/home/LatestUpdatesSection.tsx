import { Link } from 'react-router-dom';
import { Icon } from '@fustechhub/ui';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useSignedUrls } from '../../hooks/useSignedUrls';
import { previewText } from '../../lib/richText';
import { formatDate } from '../../lib/ui';
import { fetchUpdates, PUBLISHER_LABEL } from '../../services/updates';

const NEW_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const loadLatest = () => fetchUpdates(undefined, 6);

// Newest updates from the admin and HODs. Hidden when there is nothing to show.
export function LatestUpdatesSection() {
  const { data } = useAsyncData(loadLatest);
  const covers = useSignedUrls((data ?? []).map((item) => item.cover_image_key));

  if (!data || data.length === 0) return null;

  return (
    <section aria-labelledby="latest-updates-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="latest-updates-title" className="font-headline text-headline-lg-mobile text-light-primary">
          Latest Updates
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Fresh announcements from the admin and your department heads.
        </p>
      </div>

      <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2">
        {data.map((item) => {
          const isNew = Date.now() - new Date(item.created_at).getTime() < NEW_WINDOW_MS;
          const cover = item.cover_image_key ? covers[item.cover_image_key] : undefined;
          return (
            <Link
              key={item.id}
              to={`/updates?open=${item.id}`}
              className="flex w-64 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
            >
              {cover ? <img loading="lazy" decoding="async" src={cover} alt="" className="h-28 w-full object-cover" /> : null}
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <div className="flex items-center gap-2">
                  {isNew ? <span className="rounded-full bg-electric-blue px-2 py-0.5 font-label text-label-sm text-light-on-primary">New</span> : null}
                  <span className="font-label text-label-sm text-light-on-surface-variant">{formatDate(item.created_at)}</span>
                </div>
                <h3 className="line-clamp-2 font-title text-title-md leading-tight text-light-primary">{item.title}</h3>
                <p className="line-clamp-2 font-body text-body-sm text-light-on-surface-variant">{previewText(item.body, 100)}</p>
                <p className="mt-auto truncate pt-1 font-label text-label-sm text-electric-blue">
                  {item.publisher_name} · {PUBLISHER_LABEL[item.publisher_role]}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      <Link to="/updates" className="inline-flex items-center gap-1.5 self-start font-label text-label-lg text-electric-blue hover:text-electric-blue-hover">
        <span>See all updates</span>
        <Icon name="arrow_forward" className="text-[18px]" />
      </Link>
    </section>
  );
}
