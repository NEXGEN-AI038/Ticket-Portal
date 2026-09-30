# Database setup

Run the files in `migrations/` in the Supabase SQL Editor, one at a time, in this order:

1. `20260929120001_create_ticketing_schema.sql`
2. `20260929130000_fix_rls_signup_and_admin_rpcs.sql`
3. `20260930090000_invitations_and_production_hardening.sql`
4. `20260930120000_super_admin_and_invite_only.sql`

Then make yourself the platform owner (once, your email in lowercase):

```sql
insert into public.platform_admins (email) values ('you@example.com');
```

`seed/` holds demo data for development only. Never run it in production.

## Model
- **Platform admin** (`platform_admins`): creates/suspends companies, invites users. Sees counts, never ticket contents.
- **Company admin / agent / client**: work inside their own company only (enforced by RLS).
- **Sign-up is invitation-only.** A company admin (or the platform admin) invites an email; the person then
  signs up with that email and joins after confirming it.
