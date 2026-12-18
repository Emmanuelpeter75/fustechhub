// apps/platform/src/services/adminFunction.ts (NEW)
import { supabase } from '@fustechhub/shared';
import { functionErrorMessage } from './functionError';

/** Calls an Edge Function with the signed-in admin's session and returns a plain-language error on failure. */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) throw new Error(await functionErrorMessage(error, 'The request failed. Check that the function is deployed.'));
  return data as T;
}
