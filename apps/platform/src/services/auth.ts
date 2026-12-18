import { supabase } from '@fustechhub/shared';

export const MIN_PASSWORD_LENGTH = 8;

interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();

  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }

  if (lower.includes('password')) {
    return 'Your password does not meet the requirements. Please choose a stronger one.';
  }

  return 'We could not create your account. Please try again.';
}

export async function signUpWithEmail(input: SignUpInput): Promise<{ needsEmailConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { full_name: input.fullName.trim() },
      emailRedirectTo: `${window.location.origin}/profile-setup`,
    },
  });

  if (error) {
    throw new Error(friendlyAuthError(error.message));
  }

  return { needsEmailConfirmation: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<string> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    if (error?.message.toLowerCase().includes('email not confirmed')) {
      throw new Error('Please confirm your email first. Check your inbox for the link.');
    }
    throw new Error('Incorrect email or password.');
  }

  return data.user.id;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  if (error) {
    throw new Error('We could not send a reset email. Please try again.');
  }
}

// Turns a password-change failure into a message the person can act on.
export function passwordUpdateMessage(error: { code?: string; name?: string; message?: string; status?: number }): string {
  const code = error.code ?? '';
  if (code === 'same_password') return 'Your new password must be different from your old password. Please choose another one.';
  if (code === 'weak_password') return 'That password is too easy to guess or has appeared in a data leak. Please choose a stronger one with letters, numbers and a symbol.';
  if (error.name === 'AuthSessionMissingError' || code === 'session_not_found' || code === 'session_expired' || error.status === 401 || error.status === 403) {
    return 'This reset link has expired or was already used. Please request a new one from the sign-in page.';
  }
  if (code === 'over_request_rate_limit' || error.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return 'We could not update your password. Please try again, or request a new reset link.';
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw new Error(passwordUpdateMessage(error));
  }
}