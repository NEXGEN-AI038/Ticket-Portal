import { createClient } from '@supabase/supabase-js';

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
