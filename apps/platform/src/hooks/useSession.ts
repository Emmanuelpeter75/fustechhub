// apps/platform/src/hooks/useSession.ts
import { useEffect, useState } from 'react';
import { supabase } from '@fustechhub/shared';

export type AppSession = Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'];

export function useSession() {
  const [session, setSession] = useState<AppSession>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return { session, isLoading };
}