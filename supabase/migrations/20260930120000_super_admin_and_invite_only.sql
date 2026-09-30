/*
# Platform super admin + invite-only sign-up

1. `platform_admins` – allow-list of platform owners (by email). Managed only via SQL.
2. `companies.status` – 'active' | 'suspended'. A suspended company loses all data access:
   every company-scoped RLS policy goes through current_company_id(), which now returns NULL
   for suspended companies.
3. Sign-up is closed to the public. An email may register only if it has a pending
   invitation or is on the platform_admins allow-list. Nobody can create a company by signing up.
4. Platform RPCs (all check is_platform_admin()):
   platform_list_companies, platform_list_users, platform_list_invitations,
   platform_create_company, platform_invite_user, platform_set_company_status,
   platform_revoke_invitation.
   Platform admins see company/user metadata and ticket COUNTS only, never ticket contents.

After running this file, add yourself as platform admin (see bottom of the file).
*/

-- ============================================================
-- 1. Platform admin allow-list
-- ============================================================
CREATE TABLE IF NOT EXISTS public.platform_admins (
  email       text PRIMARY KEY CHECK (email = lower(email)),
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_admins FROM anon, authenticated;
-- Intentionally no policies: only SECURITY DEFINER functions and the SQL editor touch this table.

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins pa
    JOIN auth.users u ON lower(u.email) = pa.email
    WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL
  )
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- ============================================================
-- 2. Company status + suspension enforced through the helper functions
-- ============================================================
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'suspended'));

CREATE OR REPLACE FUNCTION public.current_company_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.company_id
  FROM public.profiles p
  JOIN public.companies c ON c.id = p.company_id
  WHERE p.id = auth.uid() AND c.status = 'active'
$$;

CREATE OR REPLACE FUNCTION public.is_company_admin(p_company_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.companies c ON c.id = p.company_id
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND p.company_id = p_company_id
      AND c.status = 'active'
  )
$$;

-- ============================================================
-- 3. Shared invite logic (internal – not callable from the API)
-- ============================================================
CREATE OR REPLACE FUNCTION public.invite_to_company(
  p_company uuid, p_email text, p_role text, p_invited_by uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(p_email));
  v_user_id uuid;
  v_user_company uuid;
  v_confirmed boolean;
BEGIN
  IF p_role NOT IN ('client', 'agent', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;
  IF v_email IS NULL OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address';
  END IF;

  SELECT id, company_id INTO v_user_id, v_user_company
  FROM public.profiles WHERE lower(email) = v_email;

  IF FOUND THEN
    IF v_user_company IS NOT NULL THEN
      RAISE EXCEPTION 'This user already belongs to a company';
    END IF;

    SELECT (email_confirmed_at IS NOT NULL) INTO v_confirmed FROM auth.users WHERE id = v_user_id;
    IF COALESCE(v_confirmed, false) THEN
      UPDATE public.profiles SET company_id = p_company, role = p_role WHERE id = v_user_id;
      RETURN 'added';
    END IF;
  END IF;

  INSERT INTO public.invitations (company_id, email, role, invited_by)
  VALUES (p_company, v_email, p_role, p_invited_by)
  ON CONFLICT ((lower(email))) DO UPDATE
    SET role = EXCLUDED.role, invited_by = EXCLUDED.invited_by
    WHERE public.invitations.company_id = EXCLUDED.company_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This email already has a pending invitation from another company';
  END IF;

  RETURN 'invited';
END;
$$;

REVOKE ALL ON FUNCTION public.invite_to_company(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;

-- Company admins keep inviting into their own company, now through the shared logic.
CREATE OR REPLACE FUNCTION public.admin_invite_user(p_email text, p_role text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_company uuid := public.current_company_id();
BEGIN
  IF v_company IS NULL OR NOT public.is_company_admin(v_company) THEN
    RAISE EXCEPTION 'Only company admins can invite users';
  END IF;
  RETURN public.invite_to_company(v_company, p_email, p_role, auth.uid());
END;
$$;

REVOKE ALL ON FUNCTION public.admin_invite_user(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_invite_user(text, text) TO authenticated;

-- ============================================================
-- 4. Invite-only sign-up (no company creation from the sign-up form)
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_name text := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.invitations WHERE lower(email) = lower(NEW.email))
     AND NOT EXISTS (SELECT 1 FROM public.platform_admins WHERE email = lower(NEW.email)) THEN
    RAISE EXCEPTION 'Sign-up is by invitation only';
  END IF;

  INSERT INTO public.profiles (id, email, name, initials, avatar_color, company_id, role)
  VALUES (
    NEW.id,
    NEW.email,
    v_name,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'initials', ''), UPPER(SUBSTRING(v_name, 1, 2))),
    CASE
      WHEN NEW.raw_user_meta_data->>'avatar_color' IN
        ('bg-brand-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-violet-600')
      THEN NEW.raw_user_meta_data->>'avatar_color'
      ELSE 'bg-brand-600'
    END,
    NULL,
    'client'
  );

  -- Email already confirmed at creation (e.g. "Confirm email" is off): apply invitation now.
  IF NEW.email_confirmed_at IS NOT NULL THEN
    PERFORM public.apply_invitation(NEW.id, NEW.email);
  END IF;

  RETURN NEW;
END;
$$;

-- ============================================================
-- 5. Platform RPCs
-- ============================================================
CREATE OR REPLACE FUNCTION public.platform_list_companies()
RETURNS TABLE (
  id uuid, name text, status text, plan text, created_at timestamptz,
  user_count bigint, ticket_count bigint, open_ticket_count bigint, admin_emails text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    c.id, c.name, c.status, c.plan, c.created_at,
    (SELECT count(*) FROM public.profiles p WHERE p.company_id = c.id),
    (SELECT count(*) FROM public.tickets t WHERE t.company_id = c.id),
    (SELECT count(*) FROM public.tickets t
       WHERE t.company_id = c.id AND t.status IN ('Open', 'In Progress', 'Waiting on Customer')),
    (SELECT string_agg(p.email, ', ' ORDER BY p.email)
       FROM public.profiles p WHERE p.company_id = c.id AND p.role = 'admin')
  FROM public.companies c
  WHERE public.is_platform_admin()
  ORDER BY c.created_at DESC
$$;

CREATE OR REPLACE FUNCTION public.platform_list_users(p_company uuid)
RETURNS TABLE (id uuid, name text, email text, role text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.name, p.email, p.role, p.created_at
  FROM public.profiles p
  WHERE public.is_platform_admin() AND p.company_id = p_company
  ORDER BY p.created_at
$$;

CREATE OR REPLACE FUNCTION public.platform_list_invitations()
RETURNS TABLE (id uuid, company_id uuid, company_name text, email text, role text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT i.id, i.company_id, c.name, i.email, i.role, i.created_at
  FROM public.invitations i
  JOIN public.companies c ON c.id = i.company_id
  WHERE public.is_platform_admin()
  ORDER BY i.created_at DESC
$$;

CREATE OR REPLACE FUNCTION public.platform_create_company(
  p_name text, p_admin_email text, p_plan text DEFAULT 'Starter'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_colors text[] := ARRAY['bg-brand-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-violet-600'];
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Company name is required';
  END IF;
  IF p_plan NOT IN ('Starter', 'Pro', 'Enterprise') THEN
    RAISE EXCEPTION 'Invalid plan';
  END IF;

  INSERT INTO public.companies (name, plan, logo_color)
  VALUES (trim(p_name), p_plan, v_colors[1 + floor(random() * 5)::int])
  RETURNING id INTO v_id;

  -- If this fails (bad email, already in another company) the whole call rolls back.
  PERFORM public.invite_to_company(v_id, p_admin_email, 'admin', auth.uid());

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_invite_user(p_company uuid, p_email text, p_role text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_company) THEN
    RAISE EXCEPTION 'Company not found';
  END IF;
  RETURN public.invite_to_company(p_company, p_email, p_role, auth.uid());
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_set_company_status(p_company uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF p_status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;
  UPDATE public.companies SET status = p_status WHERE id = p_company;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Company not found';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_revoke_invitation(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  DELETE FROM public.invitations WHERE id = p_id;
END;
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'platform_list_companies()',
    'platform_list_users(uuid)',
    'platform_list_invitations()',
    'platform_create_company(text, text, text)',
    'platform_invite_user(uuid, text, text)',
    'platform_set_company_status(uuid, text)',
    'platform_revoke_invitation(uuid)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', fn);
  END LOOP;
END $$;

/*
============================================================
AFTER RUNNING THIS FILE – add yourself as platform admin
(run once, in the SQL editor, with YOUR email in lowercase):

  insert into public.platform_admins (email) values ('you@example.com');

The account must exist with a confirmed email. To use a brand-new dedicated account, sign it up
on the portal first (allow-listed emails are allowed to register), confirm the email, then log in.
============================================================
*/
