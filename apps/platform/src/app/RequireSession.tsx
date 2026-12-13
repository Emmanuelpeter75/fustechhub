import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useIsAgent } from '../hooks/useIsAgent';
import { useSession } from '../hooks/useSession';

interface RequireSessionProps {
  children: ReactNode;
}

export function RequireSession({ children }: RequireSessionProps) {
  const { session, isLoading } = useSession();
  const location = useLocation();
  const accountType = useIsAgent(session?.user.id ?? null);

  if (isLoading) {
    return <p className="px-5 py-10 text-sm text-gray-600">Loading…</p>;
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  // Agents are not students. They are sent to the Agent Portal and never see student pages.
  if (accountType === 'unknown') {
    return <p className="px-5 py-10 text-sm text-gray-600">Loading…</p>;
  }
  if (accountType === 'agent') {
    return <Navigate to="/agent" replace />;
  }

  return <>{children}</>;
}