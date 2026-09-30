/*
# Seed Mock Data — Companies, Demo Users, and Sample Tickets

## Overview
Seeds 2 sample companies, 8 demo users (with auth accounts), and 5 sample tickets
with comments and attachments. All demo users share the password: demo1234

## Demo Users
Acme Logistics: sarah@acme.io (admin), marcus@acme.io (agent), diana@acme.io (agent),
  tom.holland@gmail.com (client), priya.patel@gmail.com (client)
Brightwave Digital: alex@brightwave.co (admin), jordan@brightwave.co (agent),
  emily.stone@gmail.com (client)
*/

-- ============================================================
-- 1. Create companies
-- ============================================================
INSERT INTO companies (id, name, logo_color, plan)
VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Acme Logistics', 'bg-brand-600', 'Pro'),
  ('a1000000-0000-0000-0000-000000000002', 'Brightwave Digital', 'bg-emerald-600', 'Enterprise')
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- 2. SECURITY DEFINER function to create demo auth users
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_demo_user(
  p_email text,
  p_password text,
  p_name text,
  p_initials text,
  p_avatar_color text,
  p_company_id uuid,
  p_role text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id uuid;
  v_existing uuid;
BEGIN
  SELECT id INTO v_existing FROM auth.users WHERE email = p_email;
  IF v_existing IS NOT NULL THEN
    UPDATE public.profiles
    SET company_id = p_company_id, role = p_role, name = p_name,
        initials = p_initials, avatar_color = p_avatar_color
    WHERE id = v_existing;
    RETURN v_existing;
  END IF;

  v_user_id := extensions.gen_random_uuid();

  INSERT INTO auth.users (
    id,
    instance_id,
    email,
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    raw_app_meta_data,
    raw_user_meta_data,
    aud,
    role
  ) VALUES (
    v_user_id,
    '00000000-0000-0000-0000-000000000000',
    p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    now(),
    now(),
    '{}'::jsonb,
    jsonb_build_object('name', p_name, 'initials', p_initials, 'avatar_color', p_avatar_color),
    'authenticated',
    'authenticated'
  );

  -- The handle_new_user trigger creates the profile, but it won't have company_id/role yet
  -- Wait a moment for the trigger, then update
  UPDATE public.profiles
  SET company_id = p_company_id, role = p_role, name = p_name,
      initials = p_initials, avatar_color = p_avatar_color
  WHERE id = v_user_id;

  RETURN v_user_id;
END;
$$;

-- ============================================================
-- 3. Create demo users
-- ============================================================
DO $$
DECLARE
  v_sarah uuid; v_marcus uuid; v_diana uuid; v_tom uuid; v_priya uuid;
  v_alex uuid; v_jordan uuid; v_emily uuid;
BEGIN
  SELECT public.create_demo_user('sarah@acme.io', 'demo1234', 'Sarah Chen', 'SC', 'bg-brand-600', 'a1000000-0000-0000-0000-000000000001', 'admin') INTO v_sarah;
  SELECT public.create_demo_user('marcus@acme.io', 'demo1234', 'Marcus Webb', 'MW', 'bg-emerald-600', 'a1000000-0000-0000-0000-000000000001', 'agent') INTO v_marcus;
  SELECT public.create_demo_user('diana@acme.io', 'demo1234', 'Diana Prince', 'DP', 'bg-rose-600', 'a1000000-0000-0000-0000-000000000001', 'agent') INTO v_diana;
  SELECT public.create_demo_user('tom.holland@gmail.com', 'demo1234', 'Tom Holland', 'TH', 'bg-amber-600', 'a1000000-0000-0000-0000-000000000001', 'client') INTO v_tom;
  SELECT public.create_demo_user('priya.patel@gmail.com', 'demo1234', 'Priya Patel', 'PP', 'bg-violet-600', 'a1000000-0000-0000-0000-000000000001', 'client') INTO v_priya;
  SELECT public.create_demo_user('alex@brightwave.co', 'demo1234', 'Alex Rivera', 'AR', 'bg-emerald-600', 'a1000000-0000-0000-0000-000000000002', 'admin') INTO v_alex;
  SELECT public.create_demo_user('jordan@brightwave.co', 'demo1234', 'Jordan Kim', 'JK', 'bg-brand-600', 'a1000000-0000-0000-0000-000000000002', 'agent') INTO v_jordan;
  SELECT public.create_demo_user('emily.stone@gmail.com', 'demo1234', 'Emily Stone', 'ES', 'bg-rose-600', 'a1000000-0000-0000-0000-000000000002', 'client') INTO v_emily;
END $$;

-- ============================================================
-- 4. Create tickets
-- ============================================================
DO $$
DECLARE
  v_tom uuid; v_priya uuid; v_marcus uuid; v_diana uuid; v_emily uuid; v_jordan uuid;
BEGIN
  SELECT id INTO v_tom FROM profiles WHERE email = 'tom.holland@gmail.com';
  SELECT id INTO v_priya FROM profiles WHERE email = 'priya.patel@gmail.com';
  SELECT id INTO v_marcus FROM profiles WHERE email = 'marcus@acme.io';
  SELECT id INTO v_diana FROM profiles WHERE email = 'diana@acme.io';
  SELECT id INTO v_emily FROM profiles WHERE email = 'emily.stone@gmail.com';
  SELECT id INTO v_jordan FROM profiles WHERE email = 'jordan@brightwave.co';

  INSERT INTO tickets (id, company_id, title, description, priority, status, category, created_by, assigned_to, created_at, updated_at)
  VALUES
    ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
     'Monthly shipping report fails with 500 error',
     'When attempting to generate the monthly shipping report for September, the system returns a 500 error page. This happens consistently when the date range is set to the full month. Shorter ranges (1-2 weeks) work fine.',
     'High', 'In Progress', 'Bug Report', v_tom, v_marcus,
     now() - interval '28 hours', now() - interval '20 hours'),
    ('b1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001',
     'Bulk assign shipments to drivers',
     'As a dispatcher, I need to be able to select multiple shipments at once and assign them to a driver, rather than assigning each one individually. This would save our team a lot of time during peak hours.',
     'Medium', 'Open', 'Feature Request', v_priya, v_diana,
     now() - interval '3 days', now() - interval '2 days'),
    ('b1000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000001',
     'Double charged for October subscription',
     'I was charged twice for my October subscription — once on Oct 1 and again on Oct 3. The amounts are identical ($49.00). I''d like a refund for the duplicate charge.',
     'Urgent', 'Resolved', 'Billing', v_tom, v_marcus,
     now() - interval '8 hours', now() - interval '3 hours'),
    ('b1000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000002',
     'API rate limit too aggressive for our integration',
     'Our integration hits the API rate limit after about 200 requests per minute. We need to be able to make at least 1,000 requests per minute to sync our catalog in real-time. Is there a higher tier we can upgrade to?',
     'High', 'Waiting on Customer', 'Technical Issue', v_emily, v_jordan,
     now() - interval '1 day', now() - interval '10 hours'),
    ('b1000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000002',
     'Cannot access admin panel after password reset',
     'After resetting my password, I can log in but when I click on the admin panel link, I get redirected back to the dashboard. I''ve cleared my cache and tried different browsers.',
     'Medium', 'Open', 'Account', v_emily, NULL,
     now() - interval '4 hours', now() - interval '4 hours')
  ON CONFLICT (id) DO NOTHING;
END $$;

-- ============================================================
-- 5. Create comments
-- ============================================================
DO $$
DECLARE
  v_tom uuid; v_marcus uuid; v_priya uuid; v_diana uuid;
BEGIN
  SELECT id INTO v_tom FROM profiles WHERE email = 'tom.holland@gmail.com';
  SELECT id INTO v_marcus FROM profiles WHERE email = 'marcus@acme.io';
  SELECT id INTO v_priya FROM profiles WHERE email = 'priya.patel@gmail.com';
  SELECT id INTO v_diana FROM profiles WHERE email = 'diana@acme.io';

  INSERT INTO ticket_comments (ticket_id, author_id, content, created_at)
  VALUES
    ('b1000000-0000-0000-0000-000000000001', v_tom,
     'Hi, I''m getting a 500 error when I try to generate the monthly shipping report. It started yesterday.',
     now() - interval '28 hours'),
    ('b1000000-0000-0000-0000-000000000001', v_marcus,
     'Thanks for reporting this, Tom. I''ve been able to reproduce the issue — it looks like a database timeout when the report spans more than 90 days. I''m working on a fix now.',
     now() - interval '24 hours'),
    ('b1000000-0000-0000-0000-000000000001', v_tom,
     'Great, thank you for the quick response! Let me know if you need any more info from my end.',
     now() - interval '20 hours'),
    ('b1000000-0000-0000-0000-000000000002', v_priya,
     'We''d love to be able to bulk-assign shipments to drivers from the dashboard. Right now we have to do it one by one.',
     now() - interval '3 days'),
    ('b1000000-0000-0000-0000-000000000002', v_diana,
     'Great suggestion, Priya! I''ve added this to our roadmap and we''ll scope it out this sprint. I''ll keep you posted.',
     now() - interval '2 days'),
    ('b1000000-0000-0000-0000-000000000003', v_tom,
     'I was double-charged for my October subscription. Can you look into this?',
     now() - interval '8 hours'),
    ('b1000000-0000-0000-0000-000000000003', v_marcus,
     'I see the duplicate charge in our system. I''ve issued a refund for the duplicate — you should see it in 3-5 business days.',
     now() - interval '5 hours'),
    ('b1000000-0000-0000-0000-000000000003', v_tom,
     'Thank you! That''s great news.',
     now() - interval '3 hours')
  ON CONFLICT DO NOTHING;
END $$;

-- ============================================================
-- 6. Create attachments
-- ============================================================
INSERT INTO ticket_attachments (ticket_id, filename, file_size)
VALUES
  ('b1000000-0000-0000-0000-000000000001', 'error-log.txt', '12 KB'),
  ('b1000000-0000-0000-0000-000000000004', 'screenshot.png', '340 KB')
ON CONFLICT DO NOTHING;

-- ============================================================
-- 7. Clean up helper function
-- ============================================================
DROP FUNCTION IF EXISTS public.create_demo_user(text, text, text, text, text, uuid, text);
