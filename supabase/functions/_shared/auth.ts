import { createClient, type User } from 'https://esm.sh/@supabase/supabase-js@2';

// Returns the signed-in user for the request's bearer token, or null.
export async function getAuthenticatedUser(req: Request): Promise<User | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const env = (globalThis as unknown as {
    Deno: { env: { get(name: string): string | undefined } };
  }).Deno.env;

  const client = createClient(
    env.get('SUPABASE_URL') ?? '',
    env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  return data.user;
}
