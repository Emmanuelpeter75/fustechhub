import { db, type AccommodationListing } from '@fustechhub/shared';
import { getMediaUrls } from './avatars';

// The homepage shows the 5 newest approved listings.
const HOMEPAGE_LISTING_LIMIT = 5;

export async function fetchFeaturedAccommodation(): Promise<AccommodationListing[]> {
  // Same approved-listings function the Accommodation page uses, so both always agree.
  const { data, error } = await db.rpc('public_list_accommodation');
  if (error) throw new Error(error.message);

  const rows = ((data ?? []) as Array<Record<string, any>>).slice(0, HOMEPAGE_LISTING_LIMIT);
  // Photos are private. A photo that cannot be signed leaves a placeholder instead of breaking the section.
  const firstKeys = rows.filter((r) => !r.cover_image_url && r.image_keys?.[0]).map((r) => r.image_keys[0] as string);
  const signed = firstKeys.length > 0 ? await getMediaUrls(firstKeys).catch(() => ({} as Record<string, string>)) : {};

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    propertyType: '',
    area: row.area,
    travelNote: null,
    annualPriceNaira: row.annual_price_naira,
    coverImageUrl: row.cover_image_url ?? (row.image_keys?.[0] ? signed[row.image_keys[0]] ?? null : null),
    features: row.facilities ?? [],
  }));
}

// ------------------------------------------------------------------ public Accommodation pages
// These work for signed-out visitors. The database only ever returns approved, published listings.
export interface PublicListing {
  id: string;
  title: string;
  area: string;
  annual_price_naira: number;
  max_capacity: number | null;
  short_description: string;
  facilities: string[];
  image_keys: string[];
  cover_image_url: string | null;
  created_at: string;
}

export interface PublicListingDetail extends PublicListing {
  address: string | null;
  description: string;
  video_key: string | null;
  agent: { name: string; agency_name: string | null; phone: string | null } | null;
}

export async function fetchPublicListings(): Promise<PublicListing[]> {
  const { data, error } = await db.rpc('public_list_accommodation');
  if (error) throw new Error(error.message);
  return (data ?? []) as PublicListing[];
}

export async function fetchPublicListing(id: string): Promise<PublicListingDetail | null> {
  const { data, error } = await db.rpc('public_get_listing', { p_id: id });
  if (error) throw new Error(error.message);
  return (data as PublicListingDetail | null) ?? null;
}
