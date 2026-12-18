import { supabase } from '@fustechhub/shared';
import type { Database } from '@fustechhub/shared';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export interface ProfileSetupInput {
  username: string;
  faculty: string;
  department: string;
  level: string;
  gender: string;
  campus: string;
  bio: string;
  hobbies: string[];
  avatarUrl: string; // holds the storage key, for example avatars/<user-id>/<file>.jpg
  whatsappNumber: string;
}

interface UploadResponse {
  uploadUrl: string;
  key: string;
}

export function normaliseUsername(value: string): string {
  return value.trim().replace(/^@+/, '').toLowerCase();
}

/** Builds an E.164 number such as +2348012345678. Returns null if invalid. */
export function buildWhatsappNumber(countryCode: string, localNumber: string): string | null {
  const countryDigits = countryCode.replace(/\D/g, '');
  const localDigits = localNumber.replace(/\D/g, '').replace(/^0+/, '');
  const e164 = `+${countryDigits}${localDigits}`;

  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_username_available', { candidate: username });

  if (error) {
    throw new Error('We could not check that username. Please try again.');
  }

  return Boolean(data);
}

export async function getMyProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error('We could not load your profile.');
  }

  return data;
}

/** Uploads a photo to the private bucket and returns its storage key. */
export async function uploadAvatar(file: File): Promise<string> {
  const { data, error } = await supabase.functions.invoke<UploadResponse>('media-upload-url', {
    body: {
      purpose: 'avatar',
      contentType: file.type,
      fileSize: file.size,
    },
  });

  if (error || !data) {
    throw new Error('We could not prepare your photo upload. Please try again.');
  }

  const response = await fetch(data.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });

  if (!response.ok) {
    throw new Error('Your photo could not be uploaded. Please try again.');
  }

  return data.key;
}

function toSaveError(error: { code?: string; message: string }): Error {
  if (error.code === '23505') {
    return new Error('That username is already taken. Please choose another.');
  }

  console.error(error);
  return new Error('We could not save your profile. Please try again.');
}

export async function saveProfileSetup(input: ProfileSetupInput): Promise<void> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const fullName = String(user.user_metadata?.full_name ?? '').trim() || input.username;
  const now = new Date().toISOString();

  // 1. Core profile (not marked complete yet)
  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      full_name: fullName,
      username: input.username,
      faculty: input.faculty,
      department: input.department,
      level: input.level,
      gender: input.gender,
      campus: input.campus,
      bio: input.bio,
      avatar_url: input.avatarUrl,
      hobbies: input.hobbies,
      whatsapp_visible: true,
      updated_at: now,
    },
    { onConflict: 'id' },
  );

  if (profileError) {
    throw toSaveError(profileError);
  }

  // 2. Private WhatsApp number
  const { error: contactError } = await supabase.from('profile_contacts').upsert(
    {
      profile_id: user.id,
      whatsapp_number: input.whatsappNumber,
      updated_at: now,
    },
    { onConflict: 'profile_id' },
  );

  if (contactError) {
    console.error(contactError);
    throw new Error('We could not save your WhatsApp number. Please try again.');
  }

  // 3. Mark setup complete last
  const { error: completeError } = await supabase
    .from('profiles')
    .update({ profile_completed_at: now })
    .eq('id', user.id);

  if (completeError) {
    throw toSaveError(completeError);
  }
}