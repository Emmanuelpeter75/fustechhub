import { AwsClient } from 'npm:aws4fetch@^1.0.20';

interface StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  keyId: string;
  applicationKey: string;
}

function storageConfig(): StorageConfig {
  const endpoint = Deno.env.get('B2_S3_ENDPOINT');
  const region = Deno.env.get('B2_REGION');
  const bucket = Deno.env.get('B2_BUCKET_NAME');
  const keyId = Deno.env.get('B2_KEY_ID');
  const applicationKey = Deno.env.get('B2_APPLICATION_KEY');

  if (!endpoint || !region || !bucket || !keyId || !applicationKey) {
    throw new Error('Storage is not configured.');
  }

  return { endpoint: endpoint.replace(/\/$/, ''), region, bucket, keyId, applicationKey };
}

async function presign(key: string, method: 'GET' | 'PUT', expiresSeconds: number): Promise<string> {
  const config = storageConfig();

  const client = new AwsClient({
    accessKeyId: config.keyId,
    secretAccessKey: config.applicationKey,
    service: 's3',
    region: config.region,
  });

  const url = new URL(`${config.endpoint}/${config.bucket}/${key}`);
  url.searchParams.set('X-Amz-Expires', String(expiresSeconds));

  const signed = await client.sign(url, { method, aws: { signQuery: true } });
  return signed.url;
}

/** Upload link for the browser. Valid for 10 minutes. */
export function createPresignedUploadUrl(key: string): Promise<string> {
  return presign(key, 'PUT', 600);
}

/** Read link for private objects. Valid for 1 hour. */
export function createPresignedReadUrl(key: string): Promise<string> {
  return presign(key, 'GET', 3600);
}

/**
 * Read link through the Cloudflare media proxy (free download path, see apps/media-proxy).
 * Signed with MEDIA_SIGNING_SECRET. The expiry is rounded up to a 6-hour boundary, so the same
 * link is reused for a while and phones can keep the photo. Always at least one hour valid.
 */
export async function createMediaUrl(key: string): Promise<string> {
  const base = Deno.env.get('MEDIA_PUBLIC_BASE');
  const secret = Deno.env.get('MEDIA_SIGNING_SECRET');
  if (!base || !secret) {
    throw new Error('Media is not configured.');
  }

  const now = Math.floor(Date.now() / 1000);
  const exp = Math.ceil((now + 3600) / 21600) * 21600;

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(`${key}\n${exp}`));
  const signature = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');

  const path = key.split('/').map(encodeURIComponent).join('/');
  return `${base.replace(/\/$/, '')}/${path}?exp=${exp}&sig=${signature}`;
}

