# E-mail, invitations and redirect URLs

The portal sends real e-mails (invitations, password reset) through Supabase Auth.
Supabase's built-in mailer is only for testing: **2 e-mails per hour, and only to members of your own
Supabase organisation**. Invitations to other people need your own SMTP service.

## 1. Allow the invited person to be created
Authentication -> Sign In / Providers -> **Allow new users to sign up = ON**, and Email provider **enabled**.
(The database still refuses any address that was not invited, so this does not open public sign-up.)

## 2. URL Configuration  (Authentication -> URL Configuration)
- **Site URL:** `https://ticketportal-xi.vercel.app`
- **Redirect URLs** (add each):
  - `https://ticketportal-xi.vercel.app`
  - `https://ticketportal-xi.vercel.app/**`
  - `http://localhost:5173`
  - `http://localhost:5173/**`
  - your own domain too, if you add one later (e.g. `https://support.yourcompany.com/**`)

## 3. Custom SMTP  (Authentication -> Emails -> SMTP Settings)
Turn on **Enable custom SMTP** and enter your provider's details, e.g.

| Provider | Host | Port | Username | Password |
|---|---|---|---|---|
| Resend | smtp.resend.com | 465 | `resend` | your Resend API key |
| Brevo | smtp-relay.brevo.com | 587 | your Brevo login | your Brevo SMTP key |
| Gmail / Google Workspace | smtp.gmail.com | 465 | full address | an App Password (needs 2-step verification) |

- **Sender e-mail:** an address on a domain you verified with the provider (e.g. `no-reply@yourdomain.com`).
- **Sender name:** `SupportHub`
- Verify the domain with the provider (SPF + DKIM DNS records) or mail will land in spam.
- Custom SMTP starts at about 30 e-mails/hour. Raise it under Authentication -> Rate Limits.

## 4. E-mail templates  (Authentication -> Emails -> Templates)
Templates can only be edited after custom SMTP is on. Paste the files from `supabase/email-templates/`:

| Supabase template | File | Suggested subject |
|---|---|---|
| Confirm sign up | `1-confirm-signup-and-invite.html` | You're invited to SupportHub |
| Magic Link | `2-magic-link.html` | Your SupportHub sign-in link |
| Reset Password | `3-reset-password.html` | Reset your SupportHub password |

"Confirm sign up" is the e-mail a **new invitee** receives. "Magic Link" is sent when an invitation is
re-sent to someone who already has a confirmed account.

## 5. Test
1. Company admin -> Users -> **Invite User** (use an address you can read).
2. The e-mail arrives; open the link; choose a password; you land in the company with the invited role.
3. If nothing arrives: Supabase -> Logs -> Auth shows the SMTP error.

## Good to know
- Some company mail systems "pre-click" links to scan them, which uses up the one-time link. If an invitee sees
  "link invalid or expired", use **Resend e-mail** under Pending invitations.
- Resending is limited to about once a minute per address.
