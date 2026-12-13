import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAsyncData } from '../../hooks/useAsyncData';
import { isAdminSession } from '../../services/adminAuth';

// The check runs on the server (the database function is_admin). This only decides what to show.
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { data: allowed, isLoading } = useAsyncData(isAdminSession);
  if (isLoading) return <p className="px-5 py-10 text-sm text-gray-600">Loading…</p>;
  if (!allowed) return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}
