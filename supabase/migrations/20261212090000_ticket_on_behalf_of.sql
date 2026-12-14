/*
# "Raised on behalf of"

A ticket can be logged by one person (created_by) for someone else, e.g. a customer or a
colleague who has no portal account. The person it is for is stored on the ticket as plain
contact details; they do not need to be a user of the portal.

  on_behalf_of_name   – required when the ticket is raised for someone else (2–120 chars)
  on_behalf_of_email  – optional contact email (must look like an email address)
*/

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS on_behalf_of_name  text,
  ADD COLUMN IF NOT EXISTS on_behalf_of_email text;

ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_on_behalf_check;
ALTER TABLE public.tickets ADD CONSTRAINT tickets_on_behalf_check CHECK (
  (on_behalf_of_name IS NULL OR char_length(btrim(on_behalf_of_name)) BETWEEN 2 AND 120)
  AND (
    on_behalf_of_email IS NULL
    OR (char_length(on_behalf_of_email) <= 200 AND on_behalf_of_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  )
  AND (on_behalf_of_email IS NULL OR on_behalf_of_name IS NOT NULL)
);
