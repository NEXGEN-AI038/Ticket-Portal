import { createClient } from '@supabase/supabase-js';

// Read the e-mail link parameters BEFORE the client starts (it removes them from the URL).
// Links from Supabase e-mails look like  #access_token=...&type=invite|signup|magiclink|recovery
// or, when the link is expired,           #error=access_denied&error_description=...
const linkParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '');
export const initialAuthLinkType: string | null = linkParams.get('type');
export const initialAuthLinkError: string | null = linkParams.get('error')
  ? (linkParams.get('error_description') ?? 'This link is invalid or has expired.')
  : null;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** False when the .env values are missing; main.tsx then shows a setup message instead of a blank page. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || 'http://localhost:54321',
  supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'implicit',
    },
  },
);

export type Profile = {
  id: string;
  company_id: string | null;
  name: string;
  email: string;
  role: 'client' | 'agent' | 'admin';
  avatar_color: string;
  initials: string;
  created_at: string;
};

export type Company = {
  id: string;
  name: string;
  logo_color: string;
  plan: string;
  status: 'active' | 'suspended';
  created_at: string;
};

export type Ticket = {
  id: string;
  company_id: string;
  title: string;
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Open' | 'In Progress' | 'On Hold' | 'Waiting on Customer' | 'Resolved' | 'Closed';
  category: string;
  created_by: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  // SLA + closure (maintained / enforced by the database)
  sla_due_at: string | null;
  sla_paused_seconds: number;
  paused_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  closed_by: string | null;
  service_category: string | null;
  service_subcategory: string | null;
  closure_type: string | null;
  resolution_notes: string | null;
  time_spent_minutes: number | null;
  user_confirmed: string | null;
  on_behalf_of_name: string | null;
  on_behalf_of_email: string | null;
};

export type TicketComment = {
  id: string;
  ticket_id: string;
  author_id: string | null;
  content: string;
  created_at: string;
};

export type TicketAttachment = {
  id: string;
  ticket_id: string;
  filename: string;
  file_size: string;
  created_at: string;
};
