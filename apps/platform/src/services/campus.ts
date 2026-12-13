// apps/platform/src/services/campus.ts
import type { CampusPlace } from '@fustechhub/shared';

/**
 * campus_places was removed because it is not in the approved schema.
 * Returns an empty list until the Campus Map task defines its data source.
 */
export async function fetchFeaturedCampusPlaces(): Promise<CampusPlace[]> {
  return [];
}