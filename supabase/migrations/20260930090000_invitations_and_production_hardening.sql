/*
# Invitations + production hardening

Replaces the old "admin creates an account with a shared password" flow.

Flow:
1. A company admin calls `admin_invite_user(email, role)`.
2. The invited person signs up on the portal with their OWN email + password
   (leaving "Company name" blank).
3. Once their email address is confirmed, the invitation is applied automatically and
   they become a member of the inviting company with the chosen role.

Invitations are only applied after the email is confirmed, so nobody can claim an
invitation for an address they do not own.

Also removes `admin_attach_user`, which belonged to the old flow.
*/

-- ============================================================
-- 1. Invitations table
-- ============================================================
CREATE TABLE IF NOT EXISTS public.invitations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  email       text NOT NULL,
  role        text NOT NULL CHECK (role IN ('client', 'agent', 'admin')),
  invited_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS invitations_email_unique ON public.invitations (lower(email));
CREATE INDEX IF NOT EXISTS invitations_company_idx ON public.invitations (company_id);

ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_read_invitations" ON public.invitations;
CREATE POLICY "admin_read_invitations"
  ON public.invitations FOR SELECT
  TO authenticated
  USING (public.is_company_admin(company_id));

DROP POLICY IF EXISTS "admin_delete_invitations" ON public.invitations;
CREATE POLICY "admin_delete_invitations"
  ON public.invitations FOR DELETE
  TO authenticated
  USING (public.is_company_admin(company_id));

-- No INSERT / UPDATE policies: invitations are created only through admin_invite_user().

-- ============================================================
-- 2. Apply an invitation to a user (internal, called by triggers only)
-- ============================================================
CREATE OR REPLACE FUNCTION public.apply_invitation(p_user_id uuid, p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_inv public.invitations%ROWTYPE;
BEGIN
  SELECT * INTO v_inv FROM public.invitations WHERE lower(email) = lower(p_email);
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.profiles
  SET company_id = v_inv.company_id, role = v_inv.role
  WHERE id = p_user_id AND company_id IS NULL;

  IF FOUND THEN
    DELETE FROM public.invitations WHERE id = v_inv.id;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_invitation(uuid, text) FROM PUBLIC, anon, authenticated;

-- ============================================================
-- 3. Sign-up trigger: create profile (+ company if a name was given),
--    and apply a pending invitation if the email is already confirmed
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
    CASE
      WHEN NEW.raw_user_meta_data->>'avatar_color' IN
        ('bg-brand-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-violet-600')
      THEN NEW.raw_user_meta_data->>'avatar_color'
      ELSE 'bg-brand-600'
    END,
    v_company_id,
    CASE WHEN v_company_id IS NULL THEN 'client' ELSE 'admin' END
  );

  -- Email already confirmed at creation (e.g. "Confirm email" is off): apply invitation now.
  IF v_company_id IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    PERFORM public.apply_invitation(NEW.id, NEW.email);
  END IF;

  RETURN NEW;
END;
$$;

-- Apply a pending invitation the moment the email address gets confirmed.
CREATE OR REPLACE FUNCTION public.handle_user_confirmed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public.apply_invitation(NEW.id, NEW.email);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_user_confirmed();

-- ============================================================
-- 4. Admin RPC: invite a user by email
-- ============================================================
CREATE OR REPLACE FUNCTION public.admin_invite_user(p_email text, p_role text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_company uuid := public.current_company_id();
  v_email text := lower(trim(p_email));
  v_user_id uuid;
  v_user_company uuid;
  v_confirmed boolean;
BEGIN
  IF v_company IS NULL OR NOT public.is_company_admin(v_company) THEN
    RAISE EXCEPTION 'Only company admins can invite users';
  END IF;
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
      -- Existing, confirmed account with no company: add them straight away.
      UPDATE public.profiles SET company_id = v_company, role = p_role WHERE id = v_user_id;
      RETURN 'added';
    END IF;
  END IF;

  -- No account yet (or not confirmed): store an invitation, applied after confirmation.
  INSERT INTO public.invitations (company_id, email, role, invited_by)
  VALUES (v_company, v_email, p_role, auth.uid())
  ON CONFLICT ((lower(email))) DO UPDATE
    SET role = EXCLUDED.role, invited_by = EXCLUDED.invited_by
    WHERE public.invitations.company_id = EXCLUDED.company_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This email already has a pending invitation from another company';
  END IF;

  RETURN 'invited';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_invite_user(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_invite_user(text, text) TO authenticated;

-- Old flow is gone.
DROP FUNCTION IF EXISTS public.admin_attach_user(uuid, text);

-- ============================================================
-- 5. Lock down anonymous access to the RPCs from the previous migration
-- ============================================================
REVOKE ALL ON FUNCTION public.admin_remove_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_user(uuid) TO authenticated;
