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
export async function createUpdate(input: UpdateInput): Promise<void> {
  const { error } = await db.from('updates').insert(toRow(input));
  if (error) throw new Error(readable(error.message));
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
