// apps/platform/src/services/students.ts (replace)
import { supabase } from '@fustechhub/shared';
import type { Database, StudentSummary } from '@fustechhub/shared';
import { getAvatarUrls } from './avatars';

type DirectoryRow = Database['public']['Views']['student_directory']['Row'];

function toStudentSummary(row: DirectoryRow, avatarUrls: Record<string, string>): StudentSummary {
  return {
    id: row.id ?? '',
    username: row.username,
    fullName: row.full_name ?? 'Anonymous Student',
    avatarUrl: row.avatar_url ? avatarUrls[row.avatar_url] ?? null : null,
    faculty: row.faculty,
    department: row.department,
    level: row.level,
    bio: row.bio,
    gender: row.gender,
    campus: row.campus,
    hobbies: row.hobbies ?? [],
    isAnonymous: Boolean(row.anonymous_mode),
    whatsappAvailable: Boolean(row.whatsapp_available),
  };
}

export async function fetchFeaturedStudents(): Promise<StudentSummary[]> {
  const { data, error } = await supabase
    .from('student_directory')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(8);

  if (error) {
    throw new Error('Could not load students. Please try again.');
  }

  const rows = data ?? [];
  const keys = rows.map((row) => row.avatar_url).filter((key): key is string => Boolean(key));
  const avatarUrls = await getAvatarUrls(keys);

  return rows.map((row) => toStudentSummary(row, avatarUrls));
}