/*
# Fix RLS recursion, signup flow, and admin user management

## Problems fixed
1. `profiles` policies queried `profiles` from inside their own policy expressions, which
   makes Postgres fail with "infinite recursion detected in policy for relation profiles".
   They now go through SECURITY DEFINER helper functions.
2. A user who is not yet attached to a company could not read their own profile.
3. `update_own_profile` let any user change their own `role` / `company_id`
   (self-promotion to admin of any company). Those columns are now locked for self-updates.
4. `companies` had no INSERT policy, so client-side sign-up could never create a company.
   The `handle_new_user` trigger now creates the company (and makes the user its admin)
   when sign-up metadata contains `company_name`.
5. Admin actions (add / remove a user) are exposed as RPCs that verify the caller is an
   admin of the same company.
6. Seeded demo auth users had NULL token columns / no identity rows, which can make
   password sign-in fail. They are normalised here.
7. Comment inserts now require `author_id = auth.uid()`.
8. Tables used by the app's realtime subscriptions are added to `supabase_realtime`.
*/

-- ============================================================
-- 1. Helper functions (bypass RLS, so policies do not recurse)
-- ============================================================
CREATE OR REPLACE FUNCTION public.current_company_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT company_id FROM public.profiles WHERE id = auth.uid() $$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT role FROM public.profiles WHERE id = auth.uid() $$;

CREATE OR REPLACE FUNCTION public.is_company_admin(p_company_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND company_id = p_company_id
  )
$$;

REVOKE ALL ON FUNCTION public.current_company_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_company_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_company_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_company_admin(uuid) TO authenticated;

-- ============================================================
-- 2. Profiles policies
-- ============================================================
DROP POLICY IF EXISTS "read_company_profiles" ON profiles;
CREATE POLICY "read_company_profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR (company_id IS NOT NULL AND company_id = public.current_company_id())
  );

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = public.current_user_role()
    AND company_id IS NOT DISTINCT FROM public.current_company_id()
  );

-- Profiles are created by the handle_new_user trigger only.
DROP POLICY IF EXISTS "insert_own_profile" ON profiles;

-- Replaced by the admin_* RPCs below.
DROP POLICY IF EXISTS "admin_update_company_profiles" ON profiles;

DROP POLICY IF EXISTS "admin_delete_company_profiles" ON profiles;
CREATE POLICY "admin_delete_company_profiles"
  ON profiles FOR DELETE
  TO authenticated
  USING (company_id IS NOT NULL AND public.is_company_admin(company_id));

-- ============================================================
-- 3. Comments: authors can only post as themselves
-- ============================================================
DROP POLICY IF EXISTS "insert_company_comment" ON ticket_comments;
CREATE POLICY "insert_company_comment"
  ON ticket_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND ticket_id IN (SELECT t.id FROM tickets t WHERE t.company_id = public.current_company_id())
  );

-- ============================================================
-- 4. Sign-up trigger: optionally create a company and make the user its admin
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_name text := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1));
  v_company_name text := NULLIF(trim(NEW.raw_user_meta_data->>'company_name'), '');
  v_company_color text;
  v_company_id uuid;
BEGIN
  IF v_company_name IS NOT NULL THEN
    v_company_color := CASE
      WHEN NEW.raw_user_meta_data->>'company_color' IN
        ('bg-brand-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-violet-600')
      THEN NEW.raw_user_meta_data->>'company_color'
      ELSE 'bg-brand-600'
    END;

    INSERT INTO public.companies (name, logo_color)
    VALUES (v_company_name, v_company_color)
    RETURNING id INTO v_company_id;
  END IF;

  INSERT INTO public.profiles (id, email, name, initials, avatar_color, company_id, role)
  VALUES (
    NEW.id,
    NEW.email,
    v_name,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'initials', ''), UPPER(SUBSTRING(v_name, 1, 2))),
    COALESCE(NEW.raw_user_meta_data->>'avatar_color', 'bg-brand-600'),
    v_company_id,
    CASE WHEN v_company_id IS NULL THEN 'client' ELSE 'admin' END
  );
  RETURN NEW;
END;
$$;

-- ============================================================
-- 5. Admin RPCs
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_attach_user(p_user_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_company uuid := public.current_company_id();
BEGIN
  IF p_role NOT IN ('client', 'agent', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;
  IF v_company IS NULL OR NOT public.is_company_admin(v_company) THEN
    RAISE EXCEPTION 'Only company admins can add users';
  END IF;

  UPDATE public.profiles
  SET company_id = v_company, role = p_role
  WHERE id = p_user_id AND company_id IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found or already belongs to a company';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_remove_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_company uuid := public.current_company_id();
BEGIN
  IF v_company IS NULL OR NOT public.is_company_admin(v_company) THEN
    RAISE EXCEPTION 'Only company admins can remove users';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot remove yourself';
  END IF;

  UPDATE public.tickets SET assigned_to = NULL
  WHERE company_id = v_company AND assigned_to = p_user_id;

  UPDATE public.profiles
  SET company_id = NULL, role = 'client'
  WHERE id = p_user_id AND company_id = v_company;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found in your company';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_attach_user(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_remove_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_attach_user(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_user(uuid) TO authenticated;

-- ============================================================
-- 6. Normalise seeded demo auth users (NULL token columns / missing identities)
-- ============================================================
DO $$
DECLARE
  col text;
BEGIN
  FOREACH col IN ARRAY ARRAY[
    'confirmation_token', 'recovery_token', 'email_change', 'email_change_token_new',
    'email_change_token_current', 'phone_change', 'phone_change_token', 'reauthentication_token'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = col
    ) THEN
      EXECUTE format(
        'UPDATE auth.users SET %1$I = '''' WHERE %1$I IS NULL AND email IN (SELECT email FROM public.profiles)',
        col
      );
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  SELECT
    gen_random_uuid(), u.id, u.id::text,
    jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
    'email', now(), now(), now()
  FROM auth.users u
  WHERE u.email IN (SELECT email FROM public.profiles)
    AND NOT EXISTS (SELECT 1 FROM auth.identities i WHERE i.user_id = u.id AND i.provider = 'email');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Skipped identity backfill: %', SQLERRM;
END $$;

-- ============================================================
-- 7. Realtime publication
-- ============================================================
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['tickets', 'ticket_comments', 'ticket_attachments', 'profiles']
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END $$;
