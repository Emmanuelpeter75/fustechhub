import { db, supabase } from '@fustechhub/shared';
import { functionErrorMessage } from './functionError';

function fail(error: { message: string }): never {
  throw new Error(error.message);
}

export interface ActivityItem {
  key: string;
  kind: string;
  name: string | null;
  at: string;
}

export interface AdminOverview {
  students: number;
  listings: number;
  updates: number;
  hods: number;
  pending_listings: number;
}

export async function fetchOverview(): Promise<AdminOverview> {
  const { data, error } = await db.rpc('admin_overview');
  if (error) fail(error);
  return data as AdminOverview;
}

export interface AdminStudent {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  email: string | null;
  faculty: string | null;
  department: string | null;
  level: string | null;
  status: 'active' | 'suspended';
  is_hod: boolean;
  hod_department: string | null;
}

export async function fetchStudents(search: string): Promise<AdminStudent[]> {
  const { data, error } = await db.rpc('admin_list_students', { p_search: search || null, p_limit: 100, p_offset: 0 });
  if (error) fail(error);
  return (data ?? []) as AdminStudent[];
}

export async function setStudentStatus(studentId: string, status: 'active' | 'suspended'): Promise<void> {
  const { error } = await db.rpc('admin_set_student_status', { p_student_id: studentId, p_status: status });
  if (error) fail(error);
}

export interface AdminHod {
  appointment_id: string;
  student_id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  level: string | null;
  faculty: string | null;
  department: string | null;
  status: 'pending' | 'accepted' | 'expired';
  invited_at: string;
  expires_at: string | null;
}

export async function fetchHods(): Promise<AdminHod[]> {
  const { data, error } = await db.rpc('admin_list_hods');
  if (error) fail(error);
  return (data ?? []) as AdminHod[];
}

// Creates the invitation and emails it. Also used to send a new one after expiry.
export async function inviteHod(studentId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('hod-invite', { body: { studentId } });
  if (error) throw new Error(await functionErrorMessage(error, 'The invitation could not be sent.'));
}

export async function updateHodAssignment(appointmentId: string, faculty: string, department: string): Promise<void> {
  const { error } = await db.rpc('admin_update_hod_assignment', {
    p_appointment_id: appointmentId, p_faculty: faculty, p_department: department,
  });
  if (error) fail(error);
}

export async function revokeHod(appointmentId: string): Promise<void> {
  const { error } = await db.rpc('admin_revoke_hod', { p_appointment_id: appointmentId });
  if (error) fail(error);
}

export interface AdminListing {
  id: string;
  title: string;
  area: string;
  address: string | null;
  property_type: string;
  annual_price_naira: number;
  description: string | null;
  short_description: string | null;
  max_capacity: number | null;
  facilities: string[];
  image_keys: string[];
  video_key: string | null;
  cover_image_url: string | null;
  is_published: boolean;
  status: 'pending' | 'published' | 'rejected';
  rejection_note: string | null;
  created_at: string;
  approved_at: string | null;
  agent_id: string | null;
  agent_name: string | null;
  agent_agency: string | null;
  agent_phone: string | null;
  agent_email: string | null;
}

export async function fetchAdminListings(): Promise<AdminListing[]> {
  const { data, error } = await db.rpc('admin_list_accommodation');
  if (error) fail(error);
  return (data ?? []) as AdminListing[];
}

export async function approveListing(id: string): Promise<void> {
  const { error } = await db.rpc('admin_approve_listing', { p_listing_id: id });
  if (error) fail(error);
}

export async function rejectListing(id: string, note: string): Promise<void> {
  const { error } = await db.rpc('admin_reject_listing', { p_listing_id: id, p_note: note });
  if (error) fail(error);
}

export async function deleteListing(id: string): Promise<void> {
  const { error } = await db.rpc('admin_delete_listing', { p_listing_id: id });
  if (error) fail(error);
}

export interface ListingSnapshot {
  id?: string;
  title: string;
  area: string;
  address: string | null;
  annual_price_naira: number;
  max_capacity: number | null;
  short_description: string | null;
  description: string | null;
  facilities: string[];
  image_keys: string[];
  video_key: string | null;
}

export interface ChangeRequest {
  id: string;
  kind: 'edit' | 'delete';
  created_at: string;
  proposed: ListingSnapshot | null;
  listing: ListingSnapshot & { id: string };
  agent: { id: string; name: string; agency_name: string | null; phone: string | null; email: string | null };
}

export async function fetchChangeRequests(): Promise<ChangeRequest[]> {
  const { data, error } = await db.rpc('admin_list_change_requests');
  if (error) fail(error);
  return (data ?? []) as ChangeRequest[];
}

export async function reviewChangeRequest(id: string, approve: boolean, note: string | null): Promise<void> {
  const { error } = await db.rpc('admin_review_change_request', { p_request_id: id, p_approve: approve, p_note: note });
  if (error) fail(error);
}

// ------------------------------------------------------------------ recent activity
export async function fetchRecentActivity(): Promise<ActivityItem[]> {
  const { data, error } = await db.rpc('admin_recent_activity', { p_days: 31 });
  if (error) fail(error);
  return (data ?? []) as ActivityItem[];
}

export async function dismissActivity(keys: string[]): Promise<void> {
  const { error } = await db.rpc('admin_dismiss_activity', { p_keys: keys });
  if (error) fail(error);
}
