import type { ReactNode } from 'react';

// Session and data providers are added with the authentication task.
export function Providers({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
