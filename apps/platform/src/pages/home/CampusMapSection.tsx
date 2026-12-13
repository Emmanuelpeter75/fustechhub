import { Link } from 'react-router-dom';
import { Icon, StateMessage } from '@fustechhub/ui';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchFeaturedCampusPlaces } from '../../services/campus';

// Icons for the place categories stored in the database. Unknown categories use a generic pin.
const categoryIcons: Record<string, string> = {
  transport: 'directions_bus',
  health: 'local_hospital',
  library: 'menu_book',
  campus: 'school',
};

export function CampusMapSection() {
  const { data, error, isLoading, reload } = useAsyncData(fetchFeaturedCampusPlaces);
  const places = data ?? [];

  return (
    <section id="campus-map" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-lg-mobile text-light-primary">Campus Map</h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Explore campus buildings and useful nearby places around Epe.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest">
        {isLoading ? (
          <p className="p-4 font-body text-body-sm text-light-on-surface-variant">Loading places…</p>
        ) : error ? (
          <div className="p-4">
            <StateMessage
              icon="cloud_off"
              title="We couldn't load campus places"
              description="Check your connection and try again."
              actionLabel="Try again"
              onAction={reload}
            />
          </div>
        ) : places.length === 0 ? (
          <div className="p-4">
            <StateMessage
              icon="map"
              title="No places yet"
              description="Featured campus places will appear here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-light-outline-variant/60">
            {places.map((place) => (
              <li key={place.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Icon
                    name={categoryIcons[place.category] ?? 'place'}
                    className="text-[18px] text-electric-blue"
                  />
                  <span className="truncate font-body text-body-md text-light-on-surface">{place.name}</span>
                </div>
                {place.walkTimeNote ? (
                  <span className="shrink-0 font-label text-label-md text-light-on-surface-variant">
                    {place.walkTimeNote}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link
        to="/campus-map"
        className="inline-flex items-center gap-1.5 self-start font-label text-label-lg text-electric-blue hover:text-electric-blue-hover"
      >
        <span>Explore Campus Map</span>
        <Icon name="arrow_forward" className="text-[18px]" />
      </Link>
    </section>
  );
}