import { supabase } from '@fustechhub/shared';
import { resizeListingPhoto } from '../lib/resizeImage';

// Talks to the "campusly-chat" Edge Function. No AI key is ever used in the browser:
// the browser only sends the student's own sign-in token.

/** The server enforces the real limit (an admin setting). This is only the default until the page learns it. */
export const DEFAULT_MAX_UPLOAD_MB = 4;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export interface PreparedAttachment {
  name: string;
  mime: string;
  base64: string;
  isImage: boolean;
  /** Shown in the preview and in the message bubble. Lives only in this browser tab. */
  previewUrl: string | null;
}

export interface UpdateCard {
  id: string;
  title: string;
  summary: string;
  date: string;
  link: string;
}

export interface SourceChip {
  title: string;
  url: string;
  trust: 'official' | 'external' | 'platform';
  internal: boolean;
}

export interface ChatMeta {
  sources: SourceChip[];
  updates: UpdateCard[];
  noReliable: boolean;
  smallTalk?: boolean;
  quota?: Quota;
}

export interface Quota {
  used: number;
  limit: number;
  /** false when an administrator has switched Campusly AI off. */
  enabled?: boolean;
  maintenance?: string | null;
  maxUploadMb?: number;
}

export interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface StreamHandlers {
  onStatus: (text: string) => void;
  onDelta: (text: string) => void;
  onMeta: (meta: ChatMeta) => void;
}

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.readAsDataURL(file);
  });
}

/** Checks the file, shrinks photos, and returns something ready to send. Nothing is uploaded here. */
export async function prepareAttachment(file: File, maxMb: number = DEFAULT_MAX_UPLOAD_MB): Promise<PreparedAttachment> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Attach a JPG, PNG, WebP or PDF file.');
  const isImage = file.type.startsWith('image/');
  let toSend: File = file;
  if (isImage) {
    try {
      toSend = await resizeListingPhoto(file);
    } catch {
      throw new Error('That image could not be prepared. Please try another one.');
    }
  }
  if (toSend.size > maxMb * 1024 * 1024) throw new Error(`That file is too large. The limit is ${maxMb} MB.`);
  return {
    name: file.name,
    mime: toSend.type || file.type,
    base64: await fileToBase64(toSend),
    isImage,
    previewUrl: isImage ? URL.createObjectURL(toSend) : null,
  };
}

export class CampuslyRequestError extends Error {}

/** How many questions the student has used today. Does not use one up. */
export async function fetchQuota(): Promise<Quota | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  try {
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/campusly-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
      body: JSON.stringify({ action: 'quota' }),
    });
    if (!response.ok) return null;
    return (await response.json()) as Quota;
  } catch {
    return null;
  }
}

export async function streamCampusly(
  body: { message: string; history: HistoryTurn[]; attachment: PreparedAttachment | null },
  handlers: StreamHandlers,
  signal: AbortSignal,
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new CampuslyRequestError('Please sign in again to use Campusly AI.');

  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/campusly-chat`, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        message: body.message,
        history: body.history,
        attachment: body.attachment
          ? { mime: body.attachment.mime, name: body.attachment.name, base64: body.attachment.base64 }
          : undefined,
      }),
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new CampuslyRequestError('Could not reach Campusly AI. Check your internet connection and try again.');
  }

  if (!response.ok || !response.body) {
    let message = 'Campusly AI is having trouble right now. Please try again in a moment.';
    try {
      const json = (await response.json()) as { error?: string };
      if (json.error) message = json.error;
    } catch {
      /* keep the default message */
    }
    throw new CampuslyRequestError(message);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const handle = (block: string) => {
    let event = 'message';
    let payload = '';
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) payload += line.slice(5).trim();
    }
    if (!payload) return;
    const json = JSON.parse(payload) as Record<string, unknown>;
    if (event === 'status') handlers.onStatus(String(json.text ?? ''));
    else if (event === 'delta') handlers.onDelta(String(json.text ?? ''));
    else if (event === 'meta') handlers.onMeta(json as unknown as ChatMeta);
    else if (event === 'error') throw new CampuslyRequestError(String(json.message ?? 'Something went wrong. Please try again.'));
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let split: number;
    while ((split = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, split);
      buffer = buffer.slice(split + 2);
      handle(block);
    }
  }
  if (buffer.trim()) handle(buffer);
}