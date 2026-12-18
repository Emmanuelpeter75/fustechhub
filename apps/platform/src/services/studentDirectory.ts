// apps/platform/src/services/studentDirectory.ts (replace)
import { db, supabase } from '@fustechhub/shared';
import { getAvatarUrls } from './avatars';

export const PAGE_SIZE = 20;

export type SortOption = 'recent' | 'az';

export interface StudentFilters {
  faculty: string;
  department: string;
  level: string;
  gender: string;
  campus: string;
  hobbies: string[];
}

export const EMPTY_FILTERS: StudentFilters = {
  faculty: '',
  department: '',
  level: '',
  gender: '',
  campus: '',
  hobbies: [],
};

export interface StudentPreview {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  faculty: string | null;
  department: string | null;
  level: string | null;
  gender: string | null;
  campus: string | null;
  bio: string | null;
  hobbies: string[];
  isAnonymous: boolean;
  whatsappAvailable: boolean;
  createdAt: string;
}

interface DirectoryRow {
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
  created_at: string;
  total_count: number;
}

const NETWORK_MESSAGE = 'Network error. Check your connection and try again.';

export function countActiveFilters(filters: StudentFilters): number {
  return (
    (filters.faculty ? 1 : 0) +
    (filters.department ? 1 : 0) +
    (filters.level ? 1 : 0) +
    (filters.gender ? 1 : 0) +
    (filters.campus ? 1 : 0) +
    filters.hobbies.length
  );
}

export function describeError(error: unknown): string {
  if (error instanceof TypeError) return NETWORK_MESSAGE;

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = String((error as { message: unknown }).message ?? '');
    if (/failed to fetch|network/i.test(message)) return NETWORK_MESSAGE;
    if (message) return message;
  }

  return 'Something went wrong. Please try again.';
}

function toPreview(row: DirectoryRow, avatarUrls: Record<string, string>): StudentPreview {
  const anonymous = row.anonymous_mode === true;

  return {
    id: row.id,
    name: anonymous ? 'Anonymous Student' : row.full_name?.trim() || row.username || 'FUSTECH Student',
    username: anonymous ? null : row.username,
    avatarUrl: !anonymous && row.avatar_url ? avatarUrls[row.avatar_url] ?? null : null,
    faculty: row.faculty,
    department: anonymous ? null : row.department,
    level: row.level,
    gender: anonymous ? null : row.gender,
    campus: anonymous ? null : row.campus,
    bio: anonymous ? null : row.bio,
    hobbies: anonymous ? [] : row.hobbies ?? [],
    isAnonymous: anonymous,
    whatsappAvailable: !anonymous && row.whatsapp_available === true,
    createdAt: row.created_at,
  };
}

export async function fetchStudentPage(args: {
  search: string;
  filters: StudentFilters;
  sort: SortOption;
  page: number;
}): Promise<{ students: StudentPreview[]; total: number; hasMore: boolean }> {
  const { data, error } = await supabase.rpc('search_student_directory', {
    p_search: args.search.trim() || undefined,
    p_faculty: args.filters.faculty || undefined,
    p_department: args.filters.department || undefined,
    p_level: args.filters.level || undefined,
    p_gender: args.filters.gender || undefined,
    p_campus: args.filters.campus || undefined,
    p_hobbies: args.filters.hobbies.length > 0 ? args.filters.hobbies : undefined,
    p_sort: args.sort,
    p_limit: PAGE_SIZE,
    p_offset: args.page * PAGE_SIZE,
  });
  if (error) throw error;

  const rows = (data ?? []) as unknown as DirectoryRow[];
  const total = rows.length > 0 ? Number(rows[0].total_count) : 0;

  const avatarKeys = rows
    .filter((row) => row.anonymous_mode !== true && row.avatar_url)
    .map((row) => row.avatar_url as string);

  // Never throws. Cards fall back to initials if a photo cannot be loaded.
  const avatarUrls = await getAvatarUrls(avatarKeys);
  const students = rows.map((row) => toPreview(row, avatarUrls));

  return { students, total, hasMore: args.page * PAGE_SIZE + students.length < total };
}

export interface HobbyOption {
  hobby: string;
  count: number;
}

// Popular hobbies when the query is empty, otherwise hobbies that contain the typed text. Always capped.
export async function searchHobbyOptions(query: string): Promise<HobbyOption[]> {
  const { data, error } = await db.rpc('search_hobby_options', { p_query: query || null, p_limit: query ? 20 : 12 });
  if (error) throw error;
  return ((data ?? []) as Array<{ hobby: string; student_count: number | string }>).map((row) => ({
    hobby: row.hobby,
    count: Number(row.student_count),
  }));
}

export async function blockStudent(targetId: string): Promise<void> {
  const { error } = await supabase.rpc('block_student', { target_id: targetId });
  if (error) throw error;
}

export async function getWhatsappLink(targetId: string): Promise<string> {
  const { data, error } = await supabase.rpc('get_whatsapp_contact', { target_id: targetId });
  if (error) throw error;

  const digits = typeof data === 'string' ? data.replace(/\D/g, '') : '';
  if (!digits) throw new Error('This student has not shared a WhatsApp contact.');

  return `https://wa.me/${digits}`;
}