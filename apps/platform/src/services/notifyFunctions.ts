// apps/platform/src/services/notifyFunctions.ts (NEW)
// Fire-and-forget calls. A failed email or push never blocks the action the user just took.
import { supabase } from '@fustechhub/shared';

export async function notifyAdminOfListing(action: 'submitted' | 'edited' | 'deleted', listingId: string): Promise<void> {
  try {
    await supabase.functions.invoke('agent-notify', { body: { action, listingId } });
  } catch {
    // Ignored on purpose.
  }
}

export async function notifyStudentsOfUpdate(updateId: string): Promise<void> {
  try {
    await supabase.functions.invoke('notify-update', { body: { updateId } });
  } catch {
    // Ignored on purpose.
  }
}
