import { db, supabase } from '@fustechhub/shared';
import { signInWithEmail } from './auth';

/** True only when this browser session has also passed the Admin Key check. */
export async function isAdminSession(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  const { data: result, error } = await db.rpc('is_admin');
  return !error && result === true;
}

// Signs in, then checks the Admin Key on the server. Every failure gives the same message.
export async function adminSignIn(email: string, password: string, adminKey: string): Promise<void> {
  const generic = new Error('The details you entered are not valid.');
  try {
    await signInWithEmail(email, password);
  } catch {
    throw generic;
  }

  const { data, error } = await db.rpc('verify_admin_key', { p_key: adminKey });
  if (error || data !== true) {
    await supabase.auth.signOut();
    throw generic;
  }
}

export async function adminSignOut(): Promise<void> {
  await db.rpc('admin_logout');
  await supabase.auth.signOut();
}

export async function changeAdminKey(current: string, next: string): Promise<void> {
  const { error } = await db.rpc('change_admin_key', { p_current: current, p_new: next });
  if (error) throw new Error(error.message);
}
