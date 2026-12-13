import { useEffect, useState } from 'react';
import { getMediaUrls } from '../services/avatars';

// Signed links for private media keys. Keys that cannot be shown are simply missing from the result.
export function useSignedUrls(keys: (string | null | undefined)[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const signature = [...new Set(keys.filter((key): key is string => Boolean(key)))].sort().join('|');

  useEffect(() => {
    if (!signature) {
      setUrls({});
      return;
    }
    let current = true;
    getMediaUrls(signature.split('|')).then((result) => {
      if (current) setUrls(result);
    });
    return () => {
      current = false;
    };
  }, [signature]);

  return urls;
}
