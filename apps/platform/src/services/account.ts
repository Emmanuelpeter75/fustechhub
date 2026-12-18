// apps/platform/src/services/account.ts (new)
import { supabase } from '@fustechhub/shared';
import type { ThemeMode } from '../lib/theme';

export interface BlockedStudent {
  id: string;
  fullName: string;
  username: string | null;
  avatarKey: string | null;
}

export interface ProfileDetailsInput {
  fullName: string;
  username: string;
  faculty: string;
  department: string;
  level: string;
  campus: string;
  bio: string;
  hobbies: string[];
  whatsappNumber: string; // E.164, for example +2348012345678
  avatarKey?: string; // only set when a new photo was uploaded
}

export async function getCurrentUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  return user.id;
}

export async function getWhatsappNumber(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('profile_contacts')
    .select('whatsapp_number')
    .eq('profile_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error('We could not load your WhatsApp number.');
  }

  return data?.whatsapp_number ?? '';
}

function toSaveError(error: { code?: string; message: string }, fallback: string): Error {
  if (error.code === '23505') {
    return new Error('That username is already taken. Please choose another.');
  }

  console.error(error);
  return new Error(fallback);
}

export async function updateProfileDetails(userId: string, input: ProfileDetailsInput): Promise<void> {
  const now = new Date().toISOString();

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      full_name: input.fullName,
      username: input.username,
      faculty: input.faculty,
      department: input.department,
      level: input.level,
      campus: input.campus,
      bio: input.bio,
      hobbies: input.hobbies,
      updated_at: now,
      ...(input.avatarKey ? { avatar_url: input.avatarKey } : {}),
    })
    .eq('id', userId);

  if (profileError) {
    throw toSaveError(profileError, 'We could not save your profile. Please try again.');
  }

  const { error: contactError } = await supabase.from('profile_contacts').upsert(
    {
      profile_id: userId,
      whatsapp_number: input.whatsappNumber,
      updated_at: now,
    },
    { onConflict: 'profile_id' },
  );

  if (contactError) {
    console.error(contactError);
    throw new Error('We could not save your WhatsApp number. Please try again.');
  }
}

export async function setWhatsappVisible(userId: string, visible: boolean): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ whatsapp_visible: visible, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    console.error(error);
    throw new Error('We could not update your WhatsApp connection. Please try again.');
  }
}

export async function setAnonymousMode(userId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ anonymous_mode: enabled, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    console.error(error);
    throw new Error('We could not update Anonymous Mode. Please try again.');
  }
}

export async function setThemePreference(userId: string, mode: ThemeMode): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ theme_preference: mode, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    console.error(error);
    throw new Error('We could not save your theme to your account.');
  }
}

/** Sends a confirmation link. The email changes only after the student confirms it. */
export async function changeEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email });

  if (error) {
    throw new Error(error.message || 'We could not update your email. Please try again.');
  }
}

/** Re-checks the current password before setting a new one. */
export async function changePassword(email: string, currentPassword: string, newPassword: string): Promise<void> {
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });

  if (signInError) {
    throw new Error('Your current password is incorrect.');
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });

  if (error) {
    throw new Error(error.message || 'We could not update your password. Please try again.');
  }
}

export async function listBlockedStudents(): Promise<BlockedStudent[]> {
  const { data, error } = await supabase.rpc('list_blocked_students');

  if (error) {
    console.error(error);
    throw new Error('We could not load your blocked accounts.');
  }

  const rows: {
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
  }[] = data ?? [];

  return rows.map((row) => ({
    id: row.id,
    fullName: row.full_name?.trim() || row.username || 'FUSTECH Student',
    username: row.username,
    avatarKey: row.avatar_url,
  }));
}

export async function unblockStudent(blockedId: string): Promise<void> {
  const userId = await getCurrentUserId();

  const { error } = await supabase
    .from('user_blocks')
    .delete()
    .eq('blocker_id', userId)
    .eq('blocked_id', blockedId);

  if (error) {
    console.error(error);
    throw new Error('We could not unblock this student. Please try again.');
  }
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error('We could not log you out. Please try again.');
  }
}