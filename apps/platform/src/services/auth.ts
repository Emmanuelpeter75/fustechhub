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

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw new Error('We could not update your password. Please request a new reset link.');
  }
}