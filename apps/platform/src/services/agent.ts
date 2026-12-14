import { db, supabase } from '@fustechhub/shared';
import { notifyAdminOfListing } from './notifyFunctions';
import { resizeListingPhoto } from '../lib/resizeImage';
import { MAX_VIDEO_MB, MAX_VIDEO_SECONDS } from '../lib/accommodation';
import { uploadMedia } from './media';

export const MIN_PASSWORD_LENGTH = 8;
const PENDING_EMAIL_KEY = 'fustechhub-agent-pending-email';

export interface AgentAccount {
  id: string;
  name: string;
  agency_name: string | null;
  phone: string | null;
  email: string;
}

/** Thrown when the email is not verified yet, so the page can show the verification screen. */
export class EmailNotVerifiedError extends Error {
  constructor() {
    super('Please verify your email first. Check your inbox for the link.');
  }
}

function dbError(error: { message: string }): never {
  throw new Error(error.message);
}

export function rememberPendingEmail(email: string): void {
  try { sessionStorage.setItem(PENDING_EMAIL_KEY, email); } catch { /* storage may be unavailable */ }
}
export function getPendingEmail(): string {
  try { return sessionStorage.getItem(PENDING_EMAIL_KEY) ?? ''; } catch { return ''; }
}

const verifyRedirect = () => `${window.location.origin}/agent/login?verified=1`;

export async function registerAgent(input: {
  fullName: string; agency: string; email: string; phone: string; password: string;
}): Promise<void> {
  const { error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        account_type: 'agent',
        full_name: input.fullName.trim(),
        agency_name: input.agency.trim(),
        phone: input.phone.trim(),
      },
      emailRedirectTo: verifyRedirect(),
    },
  });
  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('already')) throw new Error('An account with this email already exists. Try signing in instead.');
    if (lower.includes('password')) throw new Error('Your password does not meet the requirements. Please choose a stronger one.');
    throw new Error('We could not create your account. Please try again.');
  }
  rememberPendingEmail(input.email.trim());
}

export async function resendVerification(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: verifyRedirect() },
  });
  if (error) throw new Error('We could not send the email. Please wait a minute and try again.');
}

/** Loads (and on first verified login creates) the agent record. The database checks the email is verified. */
export async function loadAgentAccount(): Promise<AgentAccount> {
  const { data, error } = await db.rpc('ensure_agent_profile');
  if (error) {
    if (error.message.includes('Verify your email')) throw new EmailNotVerifiedError();
    dbError(error);
  }
  return data as AgentAccount;
}

export async function signInAgent(email: string, password: string): Promise<AgentAccount> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) {
    if (error?.message.toLowerCase().includes('email not confirmed')) {
      rememberPendingEmail(email.trim());
      throw new EmailNotVerifiedError();
    }
    throw new Error('Incorrect email or password.');
  }
  try {
    const { data: status } = await db.rpc('agent_account_status');
    if (status === 'suspended') throw new Error('Your agent account has been suspended. Please contact the admin.');
    return await loadAgentAccount();
  } catch (caught) {
    await supabase.auth.signOut();
    if (caught instanceof EmailNotVerifiedError) {
      rememberPendingEmail(email.trim());
      throw caught;
    }
    if (caught instanceof Error && caught.message.includes('not an agent')) {
      throw new Error('This email belongs to a student account. Use the student sign-in, or register a separate agent account.');
    }
    throw caught;
  }
}

export async function sendAgentPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/agent/reset-password`,
  });
  if (error) throw new Error('We could not send a reset email. Please try again.');
}

export async function signOutAgent(): Promise<void> {
  await supabase.auth.signOut();
}

export async function updateAgentAccount(input: { name: string; agency: string; phone: string }): Promise<AgentAccount> {
  const { data, error } = await db.rpc('agent_update_account', {
    p_name: input.name, p_agency: input.agency, p_phone: input.phone,
  });
  if (error) dbError(error);
  return data as AgentAccount;
}

export async function changeAgentPassword(email: string, current: string, next: string): Promise<void> {
  const check = await supabase.auth.signInWithPassword({ email, password: current });
  if (check.error) throw new Error('Your current password is not correct.');
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) throw new Error('We could not update your password. Please try again.');
}

/** Supabase sends a confirmation link to the new address; the change applies once it is confirmed. */
export async function changeAgentEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${window.location.origin}/agent/login` });
  if (error) throw new Error('We could not change your email. Please try again.');
}

// ------------------------------------------------------------------ listings
export type DisplayStatus =
  | 'published' | 'pending' | 'edit_pending' | 'deletion_pending'
  | 'changes_not_approved' | 'rejected' | 'removed';

export interface ListingFields {
  title: string;
  area: string;
  address: string;
  annual_price_naira: number;
  max_capacity: number;
  short_description: string;
  description: string;
  facilities: string[];
  image_keys: string[];
  video_key: string | null;
}

export interface AgentListing extends ListingFields {
  id: string;
  created_at: string;
  status: string;
  display_status: DisplayStatus;
  rejection_note: string | null;
  last_rejection_note: string | null;
  pending_kind: 'edit' | 'delete' | null;
  pending_proposed: ListingFields | null;
}

export async function fetchAgentListings(): Promise<AgentListing[]> {
  const { data, error } = await db.rpc('agent_my_listings');
  if (error) dbError(error);
  return (data ?? []) as AgentListing[];
}

export interface AgentOverview { total: number; published: number; awaiting: number }

export async function fetchAgentOverview(): Promise<AgentOverview> {
  const { data, error } = await db.rpc('agent_overview');
  if (error) dbError(error);
  return data as AgentOverview;
}

export async function submitListing(fields: ListingFields): Promise<void> {
  const { data, error } = await db.rpc('agent_submit_listing', { p_listing: fields });
  if (error) dbError(error);
  if (typeof data === 'string') void notifyAdminOfListing('submitted', data);
}

/** Returns 'updated' (a listing that was never published) or 'requested' (needs admin approval). */
export async function requestListingEdit(id: string, fields: ListingFields): Promise<'updated' | 'requested'> {
  const { data, error } = await db.rpc('agent_request_edit', { p_listing_id: id, p_listing: fields });
  if (error) dbError(error);
  void notifyAdminOfListing('edited', id);
  return data as 'updated' | 'requested';
}

export async function requestListingDeletion(id: string): Promise<void> {
  const { error } = await db.rpc('agent_request_deletion', { p_listing_id: id });
  if (error) dbError(error);
  void notifyAdminOfListing('deleted', id);
}

export async function uploadListingPhoto(file: File, onProgress?: (percent: number) => void): Promise<string> {
  const resized = await resizeListingPhoto(file);
  return uploadMedia('listing-image', resized, onProgress);
}

// Reads the video length in the browser. Returns null when the browser cannot read it.
function readVideoSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (value: number | null) => { URL.revokeObjectURL(url); resolve(value); };
    video.preload = 'metadata';
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    window.setTimeout(() => done(null), 5000);
    video.src = url;
  });
}

export async function uploadListingVideo(file: File, onProgress?: (percent: number) => void): Promise<string> {
  if (!/^video\/(mp4|webm|quicktime)$/.test(file.type)) throw new Error('Use an MP4, WebM or MOV video.');
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
    throw new Error(`The video is ${(file.size / 1024 / 1024).toFixed(0)} MB. It must be ${MAX_VIDEO_MB} MB or smaller. Record at 720p, or keep it under ${MAX_VIDEO_SECONDS} seconds.`);
  }
  const seconds = await readVideoSeconds(file);
  if (seconds !== null && seconds > MAX_VIDEO_SECONDS) {
    throw new Error(`The video is ${Math.round(seconds)} seconds long. Keep it to ${MAX_VIDEO_SECONDS} seconds or less.`);
  }
  return uploadMedia('listing-video', file, onProgress);
}