import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '@fustechhub/shared';
import { useSession } from '../../hooks/useSession';
import { EmailNotVerifiedError, loadAgentAccount, signOutAgent, type AgentAccount } from '../../services/agent';
import { primaryButton } from '../../lib/ui';

interface AgentContextValue {
  account: AgentAccount;
  refresh: () => Promise<void>;
  setAccount: (account: AgentAccount) => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

export function useAgent(): AgentContextValue {
  const value = useContext(AgentContext);
  if (!value) throw new Error('useAgent must be used inside RequireAgent.');
  return value;
}

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; account: AgentAccount }
  | { kind: 'unverified' }
  | { kind: 'student' }
  | { kind: 'error'; message: string };

// Only signed-in agents with a verified email get past this. The database repeats the check on every call.
export function RequireAgent({ children }: { children: ReactNode }) {
  const { session, isLoading } = useSession();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async () => {
    try {
      const account = await loadAgentAccount();
      setState({ kind: 'ready', account });
    } catch (caught) {
      if (caught instanceof EmailNotVerifiedError) setState({ kind: 'unverified' });
      else if (caught instanceof Error && caught.message.includes('not an agent')) setState({ kind: 'student' });
      else setState({ kind: 'error', message: caught instanceof Error ? caught.message : 'Something went wrong.' });
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    setState({ kind: 'loading' });
    void load();
  }, [userId, load]);

  if (isLoading) return <p className="px-5 py-10 text-sm text-light-on-surface-variant">Loading…</p>;
  if (!session) return <Navigate to="/agent/login" replace />;

  if (state.kind === 'loading') return <p className="px-5 py-10 text-sm text-light-on-surface-variant">Loading…</p>;
  if (state.kind === 'unverified') return <Navigate to="/agent/verify" replace />;

  if (state.kind === 'student' || state.kind === 'error') {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 px-5 py-16 text-center">
        <h1 className="font-headline text-headline-sm text-light-primary">
          {state.kind === 'student' ? 'This is a student account' : 'Something went wrong'}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {state.kind === 'student'
            ? 'The Agent Portal is for accommodation agents. Register a separate agent account with a different email address.'
            : state.message}
        </p>
        <button
          type="button"
          className={primaryButton}
          onClick={() => { void signOutAgent().then(() => { window.location.assign('/agent/login'); }); }}
        >
          Sign out
        </button>
      </div>
    );
  }

  return (
    <AgentContext.Provider
      value={{
        account: state.account,
        refresh: load,
        setAccount: (account) => setState({ kind: 'ready', account }),
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export async function signOutAndGo(): Promise<void> {
  await supabase.auth.signOut();
}
