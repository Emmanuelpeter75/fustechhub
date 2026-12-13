import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchMyHodAppointment } from '../services/hod';
import { useSession } from './useSession';

// Tells the app whether the signed-in student is an active HOD. Checked again on every page change,
// so accepting or losing an appointment shows up in the sidebar straight away.
export function useHodAccess() {
  const { session, isLoading: sessionLoading } = useSession();
  const { pathname } = useLocation();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<{ isLoading: boolean; department: string | null; isHod: boolean }>({
    isLoading: true, department: null, isHod: false,
  });

  useEffect(() => {
    if (sessionLoading) return;
    if (!userId) {
      setState({ isLoading: false, department: null, isHod: false });
      return;
    }
    let current = true;
    fetchMyHodAppointment().then((appointment) => {
      if (current) {
        setState({ isLoading: false, department: appointment?.department ?? null, isHod: Boolean(appointment) });
      }
    });
    return () => {
      current = false;
    };
  }, [userId, sessionLoading, pathname]);

  return state;
}
