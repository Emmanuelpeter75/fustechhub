import { supabase } from '@fustechhub/shared';
import { functionErrorMessage } from './functionError';

interface UploadResponse {
  uploadUrl: string;
  key: string;
}

type Purpose = 'update-cover' | 'listing-image' | 'listing-video';

// A phone video can be large, so give it a few minutes before giving up.
const UPLOAD_TIMEOUT_MS = 5 * 60 * 1000;

function putFile(url: string, file: File, onProgress?: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', file.type);
    request.timeout = UPLOAD_TIMEOUT_MS;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`The storage service refused the file (code ${request.status}). Please try again.`));
      }
    };
    request.onerror = () => reject(new Error('The file could not be sent. Check your internet connection and try again.'));
    request.ontimeout = () => reject(new Error('The upload took too long. Try a smaller file or a better connection.'));
    request.send(file);
  });
}

/** Uploads an image (or a listing video) to the private bucket and returns its storage key. */
export async function uploadMedia(purpose: Purpose, file: File, onProgress?: (percent: number) => void): Promise<string> {
  const { data, error } = await supabase.functions.invoke<UploadResponse>('media-upload-url', {
    body: { purpose, contentType: file.type, fileSize: file.size },
  });

  if (error || !data) {
    throw new Error(await functionErrorMessage(error, 'We could not prepare the upload. Please try again.'));
  }

  await putFile(data.uploadUrl, file, onProgress);
  return data.key;
}