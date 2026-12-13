import { db, type AccommodationListing } from '@fustechhub/shared';
import { getMediaUrls } from './avatars';

const HOMEPAGE_LISTING_LIMIT = 8;

export async function fetchFeaturedAccommodation(): Promise<AccommodationListing[]> {
  const { data, error } = await db
    .from('accommodation_listings')
    .select('id, title, property_type, area, travel_note, annual_price_naira, cover_image_url, features, image_keys')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(HOMEPAGE_LISTING_LIMIT);

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as Array<Record<string, any>>;
  // Listings submitted with private photos have no public cover address, so sign the first photo.
  const firstKeys = rows.filter((r) => !r.cover_image_url && r.image_keys?.[0]).map((r) => r.image_keys[0] as string);
  const signed = firstKeys.length > 0 ? await getMediaUrls(firstKeys) : {};

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    propertyType: row.property_type,
    area: row.area,
    travelNote: row.travel_note,
    annualPriceNaira: row.annual_price_naira,
    coverImageUrl: row.cover_image_url ?? (row.image_keys?.[0] ? signed[row.image_keys[0]] ?? null : null),
    features: row.features,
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
