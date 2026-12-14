import { supabase } from '@/lib/supabase';

function friendly(message: string): string {
  if (/rate limit|security purposes|too many|only request this once/i.test(message)) {
    return 'Too many e-mails were requested. Please wait a minute and try again.';
  }
  if (/signups? not allowed|signup is disabled/i.test(message)) {
    return 'New sign-ups are switched off in Supabase. Turn on "Allow new users to sign up" (Authentication → Sign In / Providers).';
  }
  if (/error sending|smtp|mail/i.test(message)) {
    return 'The e-mail could not be sent. Check the SMTP settings in Supabase (Authentication → Emails → SMTP Settings).';
  }
  return message;
}

/**
 * Sends the invitation e-mail. The invitation itself (who may join which company, with which role)
 * is already stored in the database by admin_invite_user / platform_* functions; this only delivers the link.
 *
 * Supabase creates the account for the invited address and e-mails a one-time link. Opening the link confirms
 * the address (which attaches the person to the company) and asks them to choose a password.
 */
export async function sendInviteEmail(
  email: string,
  opts: { companyName: string; role: string; name?: string },
): Promise<{ error: string | null }> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: {
      shouldCreateUser: true,
      emailRedirectTo: window.location.origin,
      data: {
        ...(opts.name?.trim() ? { name: opts.name.trim() } : {}),
        company_name: opts.companyName,
        invited_role: opts.role,
      },
    },
  });
  return { error: error ? friendly(error.message) : null };
}
