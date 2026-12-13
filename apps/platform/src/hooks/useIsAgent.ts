import { useEffect, useState } from 'react';
import { db } from '@fustechhub/shared';

// Asks the database whether the signed-in account is an accommodation agent.
// 'unknown' while loading. Signed-out visitors are never agents.
export function useIsAgent(userId: string | null): 'unknown' | 'agent' | 'other' {
  const [state, setState] = useState<'unknown' | 'agent' | 'other'>('unknown');

  useEffect(() => {
    if (!userId) {
      setState('other');
      return;
    }
    let active = true;
    setState('unknown');
    void db.rpc('is_agent').then(({ data, error }) => {
      if (active) setState(!error && data === true ? 'agent' : 'other');
    });
    return () => { active = false; };
  }, [userId]);

  return state;
}
