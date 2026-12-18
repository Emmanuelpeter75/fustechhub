// apps/platform/src/services/notifyFunctions.ts (UPDATED)
// Email and push calls. Admin notifications stay fire-and-forget. Update notifications return a result so the editor can report problems.
import { supabase } from '@fustechhub/shared';

export async function notifyAdminOfListing(action: 'submitted' | 'edited' | 'deleted', listingId: string): Promise<void> {
  try {
    await supabase.functions.invoke('agent-notify', { body: { action, listingId } });
  } catch {
    // Ignored on purpose.
  }
}

export interface UpdateNotifyResult {
  sent: number;
  failed: number;
  total: number;
  errors: string[];
}

/** Always resolves. Failures are reported in `errors` so the publisher can see them. */
export async function notifyStudentsOfUpdate(updateId: string): Promise<UpdateNotifyResult> {
  const failure = (message: string): UpdateNotifyResult => ({ sent: 0, failed: 0, total: 0, errors: [message] });
  try {
    const { data, error } = await supabase.functions.invoke<UpdateNotifyResult & { error?: string }>('notify-update', { body: { updateId } });
    if (error) {
      const context = (error as { context?: Response }).context;
      const serverMessage = context ? await context.json().then((b: { error?: string }) => b.error).catch(() => undefined) : undefined;
      return failure(serverMessage ?? 'The notification service could not be reached.');
    }
    if (!data) return failure('The notification service returned no result.');
    return data;
  } catch {
    return failure('The notification service could not be reached.');
  }
}

/** Plain-language summary shown to the publisher after publishing. */
export function describeNotifyResult(result: UpdateNotifyResult): string {
  if (result.total === 0 && result.errors.length === 0) return 'Update published. No students have turned on notifications yet, so no device was notified.';
  if (result.errors.length > 0 && result.sent === 0) return `Update published, but notifications failed: ${result.errors[0]}`;
  const problems = result.failed > 0 ? ` ${result.failed} device(s) could not be reached.` : '';
  return `Update published. Notification sent to ${result.sent} of ${result.total} device(s).${problems}`;
}
