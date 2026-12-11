/*
# Ticket SLA tracking, closure details and "On Hold" status

## New status
'On Hold' (alongside the existing 'Waiting on Customer'). Both PAUSE the SLA clock.

## SLA (resolution) – assumptions, change in sla_target_minutes() if needed
Calendar time (24x7), not business hours.
  Urgent 4h · High 8h · Medium 24h · Low 72h
sla_due_at = created_at + target + total time spent paused. The database maintains it:
it moves out when a pause ends and is recalculated if the priority changes (only while the
ticket is still open).

## Timestamps (maintained by trigger, cannot be edited from the app)
created_at (opened) · resolved_at · closed_at · closed_by · paused_at · sla_paused_seconds
Re-opening a ticket clears resolved_at / closed_at and the SLA clock resumes.

## Closure details (from the "Closure Log Template")
service_category, service_subcategory, closure_type, resolution_notes,
time_spent_minutes, user_confirmed.
The database REFUSES a move to Resolved/Closed unless all of them are filled in.

## Security
- Ticket / comment / attachment policies now go through current_company_id(), so a SUSPENDED
  company really loses access (the original policies queried profiles directly and did not).
- Only agents and admins can update tickets; only admins can delete them.
- New tickets must start as 'Open' and be created by the signed-in user.
*/

-- ============================================================
-- 1. Status list: add 'On Hold'
-- ============================================================
ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_status_check;
ALTER TABLE public.tickets
  ADD CONSTRAINT tickets_status_check
  CHECK (status IN ('Open', 'In Progress', 'On Hold', 'Waiting on Customer', 'Resolved', 'Closed'));

-- ============================================================
-- 2. New columns
-- ============================================================
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS sla_due_at          timestamptz,
  ADD COLUMN IF NOT EXISTS sla_paused_seconds  integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paused_at           timestamptz,
  ADD COLUMN IF NOT EXISTS resolved_at         timestamptz,
  ADD COLUMN IF NOT EXISTS closed_at           timestamptz,
  ADD COLUMN IF NOT EXISTS closed_by           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_category    text,
  ADD COLUMN IF NOT EXISTS service_subcategory text,
  ADD COLUMN IF NOT EXISTS closure_type        text,
  ADD COLUMN IF NOT EXISTS resolution_notes    text,
  ADD COLUMN IF NOT EXISTS time_spent_minutes  integer,
  ADD COLUMN IF NOT EXISTS user_confirmed      text;

ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_closure_type_check;
ALTER TABLE public.tickets ADD CONSTRAINT tickets_closure_type_check
  CHECK (closure_type IS NULL OR closure_type IN
    ('Resolved', 'Workaround provided', 'User guidance', 'Vendor resolved', 'Duplicate', 'Cancelled', 'No fault found'));

ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_user_confirmed_check;
ALTER TABLE public.tickets ADD CONSTRAINT tickets_user_confirmed_check
  CHECK (user_confirmed IS NULL OR user_confirmed IN ('Yes', 'No', 'Not applicable'));

ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_time_spent_check;
ALTER TABLE public.tickets ADD CONSTRAINT tickets_time_spent_check
  CHECK (time_spent_minutes IS NULL OR (time_spent_minutes >= 0 AND time_spent_minutes <= 100000));

ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_closure_text_length_check;
ALTER TABLE public.tickets ADD CONSTRAINT tickets_closure_text_length_check
  CHECK (
    (service_category IS NULL OR char_length(service_category) <= 100)
    AND (service_subcategory IS NULL OR char_length(service_subcategory) <= 100)
    AND (resolution_notes IS NULL OR char_length(resolution_notes) <= 5000)
  );

CREATE INDEX IF NOT EXISTS idx_tickets_sla_due ON public.tickets (company_id, sla_due_at);

-- ============================================================
-- 3. SLA targets (edit the numbers here to change your SLA)
-- ============================================================
CREATE OR REPLACE FUNCTION public.sla_target_minutes(p_priority text)
RETURNS integer
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE p_priority
    WHEN 'Urgent' THEN 240     --  4 hours
    WHEN 'High'   THEN 480     --  8 hours
    WHEN 'Medium' THEN 1440    -- 24 hours
    ELSE 4320                  -- 72 hours (Low)
  END
$$;

-- ============================================================
-- 4. Backfill existing tickets (user triggers off so updated_at is not touched)
-- ============================================================
ALTER TABLE public.tickets DISABLE TRIGGER USER;

UPDATE public.tickets
SET
  sla_due_at  = COALESCE(created_at, now()) + make_interval(mins => public.sla_target_minutes(priority)),
  resolved_at = CASE WHEN status IN ('Resolved', 'Closed') THEN COALESCE(updated_at, created_at, now()) END,
  closed_at   = CASE WHEN status = 'Closed' THEN COALESCE(updated_at, created_at, now()) END,
  paused_at   = CASE WHEN status IN ('On Hold', 'Waiting on Customer') THEN COALESCE(updated_at, now()) END
WHERE sla_due_at IS NULL;

ALTER TABLE public.tickets ENABLE TRIGGER USER;

-- ============================================================
-- 5. Trigger: SLA clock, timestamps and closure enforcement
-- ============================================================
CREATE OR REPLACE FUNCTION public.tickets_sla_and_closure()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_now         timestamptz := now();
  v_new_done    boolean;
  v_old_done    boolean;
  v_new_paused  boolean;
  v_old_paused  boolean;
BEGIN
  v_new_done   := NEW.status IN ('Resolved', 'Closed');
  v_new_paused := NEW.status IN ('On Hold', 'Waiting on Customer');

  -- ---------------------------------------------------------
  IF TG_OP = 'INSERT' THEN
    NEW.created_at          := COALESCE(NEW.created_at, v_now);
    NEW.sla_paused_seconds  := 0;
    NEW.paused_at           := CASE WHEN v_new_paused THEN NEW.created_at END;
    NEW.resolved_at         := CASE WHEN v_new_done THEN NEW.created_at END;
    NEW.closed_at           := CASE WHEN NEW.status = 'Closed' THEN NEW.created_at END;
    NEW.closed_by           := NULL;
    NEW.sla_due_at          := NEW.created_at + make_interval(mins => public.sla_target_minutes(NEW.priority));
    RETURN NEW;
  END IF;

  -- ---------------------------------------------------------
  -- UPDATE: system-managed columns can never be set directly
  v_old_done   := OLD.status IN ('Resolved', 'Closed');
  v_old_paused := OLD.status IN ('On Hold', 'Waiting on Customer');

  NEW.created_at         := OLD.created_at;
  NEW.sla_due_at         := OLD.sla_due_at;
  NEW.sla_paused_seconds := OLD.sla_paused_seconds;
  NEW.paused_at          := OLD.paused_at;
  NEW.resolved_at        := OLD.resolved_at;
  NEW.closed_at          := OLD.closed_at;
  NEW.closed_by          := OLD.closed_by;

  -- Pause accounting
  IF v_new_paused AND NOT v_old_paused THEN
    NEW.paused_at := v_now;
  ELSIF v_old_paused AND NOT v_new_paused THEN
    IF OLD.paused_at IS NOT NULL THEN
      NEW.sla_paused_seconds := OLD.sla_paused_seconds
        + GREATEST(0, floor(extract(epoch FROM (v_now - OLD.paused_at)))::integer);
    END IF;
    NEW.paused_at := NULL;
  END IF;

  -- Resolution / closure timestamps
  IF v_new_done AND NOT v_old_done THEN
    NEW.resolved_at := v_now;
    NEW.closed_by   := auth.uid();
  ELSIF NOT v_new_done AND v_old_done THEN
    NEW.resolved_at := NULL;   -- re-opened: the clock runs again
    NEW.closed_by   := NULL;
  END IF;

  IF NEW.status = 'Closed' AND OLD.status <> 'Closed' THEN
    NEW.closed_at := v_now;
  ELSIF NEW.status <> 'Closed' THEN
    NEW.closed_at := NULL;
  END IF;

  -- SLA due date follows priority and accumulated pause time while the ticket is open
  IF NOT v_new_done THEN
    NEW.sla_due_at := NEW.created_at
      + make_interval(mins => public.sla_target_minutes(NEW.priority))
      + make_interval(secs => NEW.sla_paused_seconds);
  END IF;

  -- Closure details are mandatory when a ticket is resolved or closed
  IF v_new_done AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.service_category IS NULL OR btrim(NEW.service_category) = ''
       OR NEW.service_subcategory IS NULL OR btrim(NEW.service_subcategory) = ''
       OR NEW.closure_type IS NULL
       OR char_length(btrim(COALESCE(NEW.resolution_notes, ''))) < 10
       OR NEW.time_spent_minutes IS NULL
       OR NEW.user_confirmed IS NULL THEN
      RAISE EXCEPTION 'Closure details are required: category, subcategory, closure type, resolution notes (min. 10 characters), time spent and user confirmation.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tickets_sla_and_closure ON public.tickets;
CREATE TRIGGER tickets_sla_and_closure
  BEFORE INSERT OR UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.tickets_sla_and_closure();

-- ============================================================
-- 6. Row level security: tickets, comments, attachments
--    (all through current_company_id(), so suspended companies lose access)
-- ============================================================
DROP POLICY IF EXISTS "read_company_tickets" ON public.tickets;
CREATE POLICY "read_company_tickets"
  ON public.tickets FOR SELECT TO authenticated
  USING (company_id = public.current_company_id());

DROP POLICY IF EXISTS "insert_company_ticket" ON public.tickets;
CREATE POLICY "insert_company_ticket"
  ON public.tickets FOR INSERT TO authenticated
  WITH CHECK (
    company_id = public.current_company_id()
    AND created_by = auth.uid()
    AND status = 'Open'
  );

DROP POLICY IF EXISTS "update_company_tickets" ON public.tickets;
CREATE POLICY "update_company_tickets"
  ON public.tickets FOR UPDATE TO authenticated
  USING (
    company_id = public.current_company_id()
    AND public.current_user_role() IN ('agent', 'admin')
  )
  WITH CHECK (
    company_id = public.current_company_id()
    AND public.current_user_role() IN ('agent', 'admin')
  );

DROP POLICY IF EXISTS "delete_company_tickets" ON public.tickets;
CREATE POLICY "delete_company_tickets"
  ON public.tickets FOR DELETE TO authenticated
  USING (
    company_id = public.current_company_id()
    AND public.current_user_role() = 'admin'
  );

DROP POLICY IF EXISTS "read_company_comments" ON public.ticket_comments;
CREATE POLICY "read_company_comments"
  ON public.ticket_comments FOR SELECT TO authenticated
  USING (ticket_id IN (SELECT t.id FROM public.tickets t WHERE t.company_id = public.current_company_id()));

DROP POLICY IF EXISTS "read_company_attachments" ON public.ticket_attachments;
CREATE POLICY "read_company_attachments"
  ON public.ticket_attachments FOR SELECT TO authenticated
  USING (ticket_id IN (SELECT t.id FROM public.tickets t WHERE t.company_id = public.current_company_id()));

DROP POLICY IF EXISTS "insert_company_attachment" ON public.ticket_attachments;
CREATE POLICY "insert_company_attachment"
  ON public.ticket_attachments FOR INSERT TO authenticated
  WITH CHECK (ticket_id IN (SELECT t.id FROM public.tickets t WHERE t.company_id = public.current_company_id()));

DROP POLICY IF EXISTS "delete_company_attachments" ON public.ticket_attachments;
CREATE POLICY "delete_company_attachments"
  ON public.ticket_attachments FOR DELETE TO authenticated
  USING (
    public.current_user_role() IN ('agent', 'admin')
    AND ticket_id IN (SELECT t.id FROM public.tickets t WHERE t.company_id = public.current_company_id())
  );

-- ============================================================
-- 7. Platform screen: "open" now means anything not Resolved/Closed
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
       WHERE t.company_id = c.id AND t.status NOT IN ('Resolved', 'Closed')),
    (SELECT string_agg(p.email, ', ' ORDER BY p.email)
       FROM public.profiles p WHERE p.company_id = c.id AND p.role = 'admin')
  FROM public.companies c
  WHERE public.is_platform_admin()
  ORDER BY c.created_at DESC
$$;

REVOKE ALL ON FUNCTION public.platform_list_companies() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_list_companies() TO authenticated;
