import { db } from '@fustechhub/shared';

export interface UpdateItem {
  id: string;
  title: string;
  body: string;
  cover_image_key: string | null;
  cta_label: string | null;
  cta_url: string | null;
  event_at: string | null;
  publisher_id: string | null;
  publisher_role: 'admin' | 'hod' | 'faculty_rep';
  publisher_name: string;
  publisher_department: string | null;
  created_at: string;
  updated_at: string;
  is_pinned: boolean;
  view_count: number;
}

export interface UpdateInput {
  title: string;
  body: string;
  coverImageKey: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  eventAt: string | null;
}

export const PUBLISHER_LABEL: Record<UpdateItem['publisher_role'], string> = {
  admin: 'Admin',
  hod: 'HOD',
  faculty_rep: 'Faculty Rep',
};

function toRow(input: UpdateInput) {
  return {
    title: input.title,
    body: input.body,
    cover_image_key: input.coverImageKey,
    cta_label: input.ctaLabel,
    cta_url: input.ctaUrl,
    event_at: input.eventAt,
  };
}

function readable(message: string): string {
  if (message.includes('row-level security')) return 'You are not allowed to do that.';
  return message;
}

export async function fetchUpdates(publisherId?: string, limit?: number): Promise<UpdateItem[]> {
  let query = db.from('updates').select('*').order('created_at', { ascending: false });
  if (publisherId) query = query.eq('publisher_id', publisherId);
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as UpdateItem[];
}

// The database assigns the publisher, so the caller never sends it.
export async function createUpdate(input: UpdateInput): Promise<string> {
  const { data, error } = await db.from('updates').insert(toRow(input)).select('id').single();
  if (error) throw new Error(readable(error.message));
  return (data as { id: string }).id;
}

// Counts one view per signed-in user. Repeat calls for the same update do not add to the count.
export async function recordUpdateView(id: string): Promise<number | null> {
  const { data, error } = await db.rpc('record_update_view', { p_update_id: id });
  if (error) return null;
  return typeof data === 'number' ? data : null;
}

export async function fetchPinnedUpdates(): Promise<UpdateItem[]> {
  const { data, error } = await db.from('updates').select('*').eq('is_pinned', true).order('pinned_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as UpdateItem[];
}

export async function setUpdatePinned(id: string, pinned: boolean): Promise<void> {
  const { error } = await db.rpc('admin_set_update_pinned', { p_update_id: id, p_pinned: pinned });
  if (error) throw new Error(error.message.includes('up to 3') ? error.message : 'The pin could not be changed. Please try again.');
}

export async function editUpdate(id: string, input: UpdateInput): Promise<void> {
  const { data, error } = await db.from('updates').update(toRow(input)).eq('id', id).select('id');
  if (error) throw new Error(readable(error.message));
  if (!data || data.length === 0) throw new Error('You are not allowed to edit this update.');
}

export async function deleteUpdate(id: string): Promise<void> {
  const { data, error } = await db.from('updates').delete().eq('id', id).select('id');
  if (error) throw new Error(readable(error.message));
  if (!data || data.length === 0) throw new Error('You are not allowed to delete this update.');
}
