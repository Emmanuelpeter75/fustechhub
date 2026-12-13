import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase/client';

export { supabase };

// The same client, without the generated table types. The admin, HOD and updates tables and
// functions were added after the types were generated, so services that use them go through `db`.
export const db = supabase as unknown as SupabaseClient;
export type { Database } from './supabase/database.types';
export { formatNaira } from './utils/format';
export type { StudentSummary } from './types/student';
export type { AccommodationListing } from './types/accommodation';
export type { CampusPlace } from './types/campus';