/*
# Multi-Tenant Ticketing Management Portal — Full Schema

## Overview
This migration creates the complete database schema for a multi-tenant ticketing
management portal ("SupportHub"). Each company gets an isolated workspace. Users
belong to a company and have one of three roles: client, agent, or admin. Tickets
are created within a company and can only be seen by members of that company.
Comments are threaded conversations on tickets.

## New Tables

### 1. profiles
- `id` (uuid, PK, references auth.users ON DELETE CASCADE) — matches the auth user
- `company_id` (uuid, FK to companies ON DELETE CASCADE) — which company this user belongs to
- `name` (text, not null) — display name
- `email` (text, not null) — email address (mirrors auth.users)
- `role` (text, not null, default 'client') — one of 'client', 'agent', 'admin'
- `avatar_color` (text, not null, default 'bg-brand-600') — Tailwind class for avatar
- `initials` (text, not null) — 2-letter initials for avatar
- `created_at` (timestamptz, default now())

### 2. companies
- `id` (uuid, PK) — unique company identifier
- `name` (text, not null) — company display name
- `logo_color` (text, not null, default 'bg-brand-600') — Tailwind class for branding
- `plan` (text, not null, default 'Starter') — subscription tier (Starter, Pro, Enterprise)
- `created_at` (timestamptz, default now())

### 3. tickets
- `id` (uuid, PK) — unique ticket identifier
- `company_id` (uuid, FK to companies ON DELETE CASCADE) — company this ticket belongs to
- `title` (text, not null) — ticket title
- `description` (text, not null) — detailed description
- `priority` (text, not null, default 'Medium') — Low, Medium, High, Urgent
- `status` (text, not null, default 'Open') — Open, In Progress, Waiting on Customer, Resolved, Closed
- `category` (text, not null, default 'General Inquiry') — ticket category
- `created_by` (uuid, FK to profiles ON DELETE SET NULL) — user who created the ticket
- `assigned_to` (uuid, FK to profiles ON DELETE SET NULL) — agent assigned to the ticket (nullable)
- `created_at` (timestamptz, default now())
- `updated_at` (timestamptz, default now()) — last modification timestamp

### 4. ticket_comments
- `id` (uuid, PK) — unique comment identifier
- `ticket_id` (uuid, FK to tickets ON DELETE CASCADE) — ticket this comment belongs to
- `author_id` (uuid, FK to profiles ON DELETE SET NULL) — user who wrote the comment
- `content` (text, not null) — comment body
- `created_at` (timestamptz, default now())

### 5. ticket_attachments
- `id` (uuid, PK) — unique attachment identifier
- `ticket_id` (uuid, FK to tickets ON DELETE CASCADE) — ticket this attachment belongs to
- `filename` (text, not null) — file name
- `file_size` (text, not null) — human-readable file size (mock)

## Security — Row Level Security

All tables have RLS enabled. Access is scoped by company membership:
a user can only see/modify data within their own company.

- **profiles**: users can read all profiles in their company; can update their own profile.
- **tickets**: users can CRUD tickets within their company. Any company member can insert.
- **ticket_comments**: users can read/add comments on tickets in their company.
- **ticket_attachments**: users can read attachments on tickets in their company.
- **companies**: users can read their own company's info.

## Indexes
- `tickets.company_id` — filter tickets by company
- `tickets.assigned_to` — filter tickets by assignee
- `tickets.status` — filter by status (Kanban board)
- `ticket_comments.ticket_id` — load comments for a ticket
- `profiles.company_id` — find users in a company

## Important Notes
1. The `profiles` table is linked to `auth.users` via a trigger that auto-creates
   a profile row when a new auth user signs up.
2. Company membership is determined by `profiles.company_id` — all RLS policies
   check that the requesting user's profile has the same `company_id` as the row.
3. The `updated_at` column on tickets is auto-maintained by a trigger.
4. Tables are created in dependency order: profiles first (no FK to companies
   initially), then companies, then add the FK from profiles to companies.
*/

-- ============================================================
-- 1. PROFILES TABLE (created first, FK to companies added later)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id uuid,  -- FK added after companies table exists
  name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'agent', 'admin')),
  avatar_color text NOT NULL DEFAULT 'bg-brand-600',
  initials text NOT NULL DEFAULT 'U',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can read all profiles within their own company
DROP POLICY IF EXISTS "read_company_profiles" ON profiles;
CREATE POLICY "read_company_profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    company_id IS NOT NULL
    AND company_id IN (
      SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
    )
  );

-- Users can update their own profile (name, avatar)
DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users can insert their own profile (during signup flow)
DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Admins can update profiles within their company (role changes, etc.)
DROP POLICY IF EXISTS "admin_update_company_profiles" ON profiles;
CREATE POLICY "admin_update_company_profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles admin_p
      WHERE admin_p.id = auth.uid()
      AND admin_p.role = 'admin'
      AND admin_p.company_id = profiles.company_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles admin_p
      WHERE admin_p.id = auth.uid()
      AND admin_p.role = 'admin'
      AND admin_p.company_id = profiles.company_id
    )
  );

-- Admins can delete profiles within their company
DROP POLICY IF EXISTS "admin_delete_company_profiles" ON profiles;
CREATE POLICY "admin_delete_company_profiles"
  ON profiles FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles admin_p
      WHERE admin_p.id = auth.uid()
      AND admin_p.role = 'admin'
      AND admin_p.company_id = profiles.company_id
    )
  );

-- ============================================================
-- 2. COMPANIES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo_color text NOT NULL DEFAULT 'bg-brand-600',
  plan text NOT NULL DEFAULT 'Starter' CHECK (plan IN ('Starter', 'Pro', 'Enterprise')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

-- Users can read their own company
DROP POLICY IF EXISTS "read_own_company" ON companies;
CREATE POLICY "read_own_company"
  ON companies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.company_id = companies.id
    )
  );

-- Add FK from profiles to companies now that companies exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'profiles_company_id_fkey'
    AND table_name = 'profiles'
  ) THEN
    ALTER TABLE profiles
    ADD CONSTRAINT profiles_company_id_fkey
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ============================================================
-- 3. TICKETS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  priority text NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Waiting on Customer', 'Resolved', 'Closed')),
  category text NOT NULL DEFAULT 'General Inquiry' CHECK (category IN ('General Inquiry', 'Bug Report', 'Feature Request', 'Billing', 'Technical Issue', 'Account')),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- Company members can read tickets in their company
DROP POLICY IF EXISTS "read_company_tickets" ON tickets;
CREATE POLICY "read_company_tickets"
  ON tickets FOR SELECT
  TO authenticated
  USING (
    company_id IN (
      SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
    )
  );

-- Company members can create tickets in their company
DROP POLICY IF EXISTS "insert_company_ticket" ON tickets;
CREATE POLICY "insert_company_ticket"
  ON tickets FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IN (
      SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
    )
  );

-- Company members can update tickets in their company
DROP POLICY IF EXISTS "update_company_tickets" ON tickets;
CREATE POLICY "update_company_tickets"
  ON tickets FOR UPDATE
  TO authenticated
  USING (
    company_id IN (
      SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
    )
  )
  WITH CHECK (
    company_id IN (
      SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
    )
  );

-- Company members can delete tickets in their company
DROP POLICY IF EXISTS "delete_company_tickets" ON tickets;
CREATE POLICY "delete_company_tickets"
  ON tickets FOR DELETE
  TO authenticated
  USING (
    company_id IN (
      SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
    )
  );

-- ============================================================
-- 4. TICKET_COMMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS ticket_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ticket_comments ENABLE ROW LEVEL SECURITY;

-- Company members can read comments on tickets in their company
DROP POLICY IF EXISTS "read_company_comments" ON ticket_comments;
CREATE POLICY "read_company_comments"
  ON ticket_comments FOR SELECT
  TO authenticated
  USING (
    ticket_id IN (
      SELECT t.id FROM tickets t
      WHERE t.company_id IN (
        SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
      )
    )
  );

-- Company members can add comments on tickets in their company
DROP POLICY IF EXISTS "insert_company_comment" ON ticket_comments;
CREATE POLICY "insert_company_comment"
  ON ticket_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    ticket_id IN (
      SELECT t.id FROM tickets t
      WHERE t.company_id IN (
        SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
      )
    )
  );

-- Company members can delete their own comments
DROP POLICY IF EXISTS "delete_own_comment" ON ticket_comments;
CREATE POLICY "delete_own_comment"
  ON ticket_comments FOR DELETE
  TO authenticated
  USING (author_id = auth.uid());

-- ============================================================
-- 5. TICKET_ATTACHMENTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS ticket_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  filename text NOT NULL,
  file_size text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ticket_attachments ENABLE ROW LEVEL SECURITY;

-- Company members can read attachments on tickets in their company
DROP POLICY IF EXISTS "read_company_attachments" ON ticket_attachments;
CREATE POLICY "read_company_attachments"
  ON ticket_attachments FOR SELECT
  TO authenticated
  USING (
    ticket_id IN (
      SELECT t.id FROM tickets t
      WHERE t.company_id IN (
        SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
      )
    )
  );

-- Company members can add attachments to tickets in their company
DROP POLICY IF EXISTS "insert_company_attachment" ON ticket_attachments;
CREATE POLICY "insert_company_attachment"
  ON ticket_attachments FOR INSERT
  TO authenticated
  WITH CHECK (
    ticket_id IN (
      SELECT t.id FROM tickets t
      WHERE t.company_id IN (
        SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
      )
    )
  );

-- Company members can delete attachments in their company
DROP POLICY IF EXISTS "delete_company_attachments" ON ticket_attachments;
CREATE POLICY "delete_company_attachments"
  ON ticket_attachments FOR DELETE
  TO authenticated
  USING (
    ticket_id IN (
      SELECT t.id FROM tickets t
      WHERE t.company_id IN (
        SELECT p.company_id FROM profiles p WHERE p.id = auth.uid()
      )
    )
  );

-- ============================================================
-- 6. INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_tickets_company_id ON tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_ticket_comments_ticket_id ON ticket_comments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_profiles_company_id ON profiles(company_id);
CREATE INDEX IF NOT EXISTS idx_ticket_attachments_ticket_id ON ticket_attachments(ticket_id);

-- ============================================================
-- 7. TRIGGER: Auto-create profile on signup
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, initials, avatar_color)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'initials', UPPER(SUBSTRING(COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)), 1, 2))),
    COALESCE(NEW.raw_user_meta_data->>'avatar_color', 'bg-brand-600')
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 8. TRIGGER: Auto-update updated_at on tickets
-- ============================================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tickets_updated_at ON tickets;
CREATE TRIGGER tickets_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
