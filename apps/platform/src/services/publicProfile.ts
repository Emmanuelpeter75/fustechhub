// apps/platform/src/services/publicProfile.ts (new)
import { supabase } from '@fustechhub/shared';
import { getAvatarUrls } from './avatars';
import type { StudentPreview } from './studentDirectory';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PublicProfileRow {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  faculty: string | null;
  department: string | null;
  level: string | null;
  gender: string | null;
  campus: string | null;
  bio: string | null;
  hobbies: string[] | null;
  anonymous_mode: boolean | null;
  whatsapp_available: boolean | null;
  created_at: string | null;
}

/**
 * Returns null when the profile does not exist, is not complete,
 * or the two students have blocked each other. The view enforces this.
 */
export async function fetchPublicProfile(studentId: string): Promise<StudentPreview | null> {
  if (!UUID_PATTERN.test(studentId)) return null;

  const { data, error } = await supabase
    .from('student_directory')
    .select('*')
    .eq('id', studentId)
    .maybeSingle();

  if (error) {
    console.error(error);
    throw new Error('We could not load this profile. Please try again.');
  }

  const row = data as unknown as PublicProfileRow | null;
  if (!row) return null;

  const anonymous = row.anonymous_mode === true;
  const avatarKey = !anonymous ? row.avatar_url : null;
  const avatarUrls = avatarKey ? await getAvatarUrls([avatarKey]) : {};

  return {
    id: row.id,
    name: anonymous ? 'Anonymous Student' : row.full_name?.trim() || row.username || 'FUSTECH Student',
    username: anonymous ? null : row.username,
    avatarUrl: avatarKey ? avatarUrls[avatarKey] ?? null : null,
    faculty: row.faculty,
    department: anonymous ? null : row.department,
    level: row.level,
    gender: anonymous ? null : row.gender,
    campus: anonymous ? null : row.campus,
    bio: anonymous ? null : row.bio,
    hobbies: anonymous ? [] : row.hobbies ?? [],
    isAnonymous: anonymous,
    whatsappAvailable: !anonymous && row.whatsapp_available === true,
    createdAt: row.created_at ?? '',
  };
}