import { Link } from 'react-router-dom';
import { formatNaira, type AccommodationListing } from '@fustechhub/shared';
import { Icon, StateMessage } from '@fustechhub/ui';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchFeaturedAccommodation } from '../../services/accommodation';
import { CarouselSkeleton } from './CarouselSkeleton';

function ListingCard({ listing }: { listing: AccommodationListing }) {
  const location = [listing.area, listing.travelNote].filter(Boolean).join(' · ');

  return (
    <article className="w-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-electric-blue">
      <Link to={`/accommodation/${listing.id}`} aria-label={`View details for ${listing.title}`} className="flex h-full flex-col rounded-2xl outline-none">
      {listing.coverImageUrl ? (
        <img src={listing.coverImageUrl} alt="" loading="lazy" decoding="async" className="h-40 w-full object-cover" />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-40 w-full items-center justify-center bg-sky-tint text-electric-blue"
        >
          <Icon name="apartment" className="text-[32px]" />
        </div>
      )}

      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {listing.propertyType ? <p className="font-label text-label-md text-electric-blue">{listing.propertyType}</p> : null}
            <h3 className="font-title text-title-md text-light-primary">{listing.title}</h3>
            {location ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">{location}</p>
            ) : null}
          </div>
          <span className="shrink-0 font-title text-title-md tabular-nums text-light-primary">
            {formatNaira(listing.annualPriceNaira)}/yr
          </span>
        </div>

        {listing.features.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {listing.features.map((feature) => (
              <li
                key={feature}
                className="rounded-full bg-light-surface-container-low px-2.5 py-0.5 font-label text-label-md text-light-on-surface"
              >
                {feature}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      </Link>
    </article>
  );
}

export function AccommodationSection() {
  const { data, error, isLoading, reload } = useAsyncData(fetchFeaturedAccommodation);
  const listings = data ?? [];

  return (
    <section id="accommodation" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-lg-mobile text-light-primary">Accommodation</h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Preview available student apartments around Epe without logging in.
        </p>
      </div>

      {isLoading ? (
        <CarouselSkeleton cardClassName="h-72 w-72" />
      ) : error ? (
        <StateMessage
          icon="cloud_off"
          title="We couldn't load listings"
          description="Check your connection and try again."
          actionLabel="Try again"
          onAction={reload}
        />
      ) : listings.length === 0 ? (
        <StateMessage
          icon="apartment"
          title="No listings yet"
          description="Available student apartments will appear here once they are listed."
        />
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}

      <Link
        to="/accommodation"
        className="inline-flex items-center gap-1.5 self-start font-label text-label-lg text-electric-blue hover:text-electric-blue-hover"
      >
        <span>Explore Accommodation</span>
        <Icon name="arrow_forward" className="text-[18px]" />
      </Link>
    </section>
  );
}