import { db, supabase } from '@fustechhub/shared';

/**
 * Signs the student out and returns true when their account is suspended.
 * Anything else (including a failed check) returns false and changes nothing.
 */
export async function signOutIfSuspended(): Promise<boolean> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return false;

  const { data, error } = await db.rpc('get_my_account_status');
  if (error || data !== 'suspended') return false;

  await supabase.auth.signOut();
  return true;
}
