import { formatNaira, supabase } from '@fustechhub/shared';
import { Icon } from '@fustechhub/ui';
import { Carousel } from '../../components/Carousel';
import { useAsyncData } from '../../hooks/useAsyncData';
import { CarouselSkeleton } from './CarouselSkeleton';

const MARKETPLACE_URL = 'https://market.fustechhub.com.ng';

type ProductType = 'physical' | 'digital_file' | 'ebook' | 'course';

interface MarketplaceProduct {
  id: string;
  title: string;
  type: ProductType;
  price: number;
  image_url: string;
  url: string;
}

const TYPE_LABEL: Record<ProductType, string> = {
  physical: 'Physical',
  digital_file: 'Digital',
  ebook: 'Ebook',
  course: 'Course',
};

async function loadProducts(): Promise<MarketplaceProduct[]> {
  const { data, error } = await supabase.functions.invoke<{ products: MarketplaceProduct[] }>(
    'marketplace-products',
    { method: 'GET' },
  );
  if (error) throw new Error('Marketplace products could not be loaded.');
  return data?.products ?? [];
}

function ProductCard({ product }: { product: MarketplaceProduct }) {
  return (
    <a
      href={product.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View ${product.title} on the Marketplace`}
      className="flex w-64 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
    >
      <img src={product.image_url} alt="" loading="lazy" decoding="async" className="h-40 w-full object-cover" />
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="font-label text-label-md text-electric-blue">{TYPE_LABEL[product.type] ?? 'Product'}</span>
        <h3 className="line-clamp-2 font-title text-title-md leading-tight text-light-primary">{product.title}</h3>
        <p className="mt-auto pt-1 font-title text-title-md tabular-nums text-light-primary">{formatNaira(product.price)}</p>
      </div>
    </a>
  );
}

export function MarketplaceSection() {
  const { data, error, isLoading } = useAsyncData(loadProducts);

  // Only products with an image and a link are shown. Anything else is hidden.
  const products = (data ?? []).filter((p) => p.image_url && p.url).slice(0, 8);
  const isLive = !isLoading && !error && products.length > 0;

  return (
    <section id="marketplace" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-headline text-headline-lg-mobile text-light-primary">Marketplace</h2>
        {!isLive && !isLoading ? (
          <span
            role="status"
            className="shrink-0 rounded-full bg-light-secondary-container px-3 py-1 font-label text-label-md text-light-on-secondary-container"
          >
            Coming Soon
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <CarouselSkeleton cardClassName="h-64 w-64" />
      ) : isLive ? (
        <>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Physical items, digital files, ebooks and courses from fellow students.
          </p>
          <Carousel>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </Carousel>
          <a
            href={MARKETPLACE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 self-start font-label text-label-lg text-electric-blue hover:text-electric-blue-hover"
          >
            <span>View all on the Marketplace</span>
            <Icon name="arrow_forward" className="text-[18px]" />
          </a>
        </>
      ) : (
        <a
          href={MARKETPLACE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit the FUSTECHHub Marketplace"
          className="flex items-center gap-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-low p-4 transition-colors duration-state-change hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
        >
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
        </a>
      )}
    </section>
  );
}