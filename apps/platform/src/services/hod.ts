import { db } from '@fustechhub/shared';

export interface HodAppointment {
  faculty: string | null;
  department: string | null;
}

/** The signed-in student's active HOD appointment, or null. */
export async function fetchMyHodAppointment(): Promise<HodAppointment | null> {
  const { data, error } = await db
    .from('hod_appointments')
    .select('faculty, department')
    .eq('status', 'active')
    .maybeSingle();
  if (error) return null;
  return (data as HodAppointment | null) ?? null;
}

export interface HodInvitationInfo {
  student_name: string;
  level: string | null;
}

export async function fetchHodInvitation(token: string): Promise<HodInvitationInfo> {
  const { data, error } = await db.rpc('get_hod_invitation', { p_token: token });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    throw new Error('This invitation is invalid or has expired. Make sure you are signed in with the account the invitation was sent to.');
  }
  return row as HodInvitationInfo;
}

export async function acceptHodInvitation(token: string, faculty: string, department: string): Promise<void> {
  const { error } = await db.rpc('accept_hod_invitation', { p_token: token, p_faculty: faculty, p_department: department });
  if (error) throw new Error(error.message);
}
