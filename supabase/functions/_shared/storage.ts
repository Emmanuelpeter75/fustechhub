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