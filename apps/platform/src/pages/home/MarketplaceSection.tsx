import { Icon } from '@fustechhub/ui';

// Static until the marketplace is built. No product data is shown.
export function MarketplaceSection() {
  return (
    <section id="marketplace" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-headline text-headline-lg-mobile text-light-primary">Marketplace</h2>
        <span
          role="status"
          className="shrink-0 rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md text-light-on-secondary-container"
        >
          Coming Soon
        </span>
      </div>

      <div className="flex items-center gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-low p-4">
        <span
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-sky-tint text-electric-blue"
        >
          <Icon name="storefront" className="text-[28px]" />
        </span>
        <div className="flex flex-col gap-1.5">
          <h3 className="font-title text-title-md text-light-primary">Student gear &amp; textbooks</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Discover calculators, lab coats, and room essentials from peers — launching soon.
          </p>
        </div>
      </div>
    </section>
  );
}