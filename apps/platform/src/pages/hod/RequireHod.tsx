import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useHodAccess } from '../../hooks/useHodAccess';

// Only active HODs see the dashboard. The database enforces the same rule on every write.
export function RequireHod({ children }: { children: ReactNode }) {
  const { isHod, isLoading } = useHodAccess();
  if (isLoading) return <p className="px-1 py-10 text-sm text-light-on-surface-variant">Loading…</p>;
  if (!isHod) return <Navigate to="/" replace />;
  return <>{children}</>;
}
