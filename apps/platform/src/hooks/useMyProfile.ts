// apps/platform/src/hooks/useMyProfile.ts (replace)
import { useCallback, useEffect, useState } from 'react';
import { onProfileChanged } from '../lib/profileEvents';
import { getWhatsappNumber } from '../services/account';
import { getAvatarUrls } from '../services/avatars';
import { getMyProfile, type ProfileRow } from '../services/profiles';
import { useSession } from './useSession';

export function useMyProfile() {
  const { session, isLoading: isSessionLoading } = useSession();
  const userId = session?.user.id ?? null;

  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Reloads without showing the loading state, so open forms keep their input.
  const reload = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }

    try {
      const [row, number] = await Promise.all([getMyProfile(userId), getWhatsappNumber(userId)]);
      const urls = row?.avatar_url ? await getAvatarUrls([row.avatar_url]) : {};

      setProfile(row);
      setAvatarUrl(row?.avatar_url ? urls[row.avatar_url] ?? null : null);
      setWhatsappNumber(number);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not load your profile.');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!isSessionLoading) {
      void reload();
    }
  }, [isSessionLoading, reload]);

  // Keeps every copy of the profile (top bar and pages) in step after a change.
  useEffect(() => onProfileChanged(() => void reload()), [reload]);

  return {
    session,
    profile,
    avatarUrl,
    whatsappNumber,
    error,
    isLoading: isSessionLoading || isLoading,
    reload,
  };
}