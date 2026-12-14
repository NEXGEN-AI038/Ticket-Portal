import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sendInviteEmail } from '@/lib/invite';
import { supabase, initialAuthLinkType, type Profile, type Company, type Ticket, type TicketComment, type TicketAttachment } from '@/lib/supabase';
import type { Priority, TicketStatus, Category, Role } from '@/types';

export type UserProfile = Profile & {
  company?: Company | null;
};

export type ClosureDetails = {
  service_category: string;
  service_subcategory: string;
  closure_type: string;
  resolution_notes: string;
  time_spent_minutes: number;
  user_confirmed: string;
};

export type TicketWithRelations = Ticket & {
  comments: TicketComment[];
  attachments: TicketAttachment[];
};

interface AppContextValue {
  session: Session | null;
  profile: UserProfile | null;
  company: Company | null;
  loading: boolean;
  theme: 'light' | 'dark';
  selectedTicketId: string | null;
  tickets: TicketWithRelations[];
  companyUsers: Profile[];
  isPlatformAdmin: boolean;
  /** True when the person arrived from an invite / reset e-mail and still has to choose a password. */
  needsPassword: boolean;
  completePasswordSetup: (password: string) => Promise<{ error: string | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  companyAgents: Profile[];
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (data: { email: string; password: string; name: string }) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  toggleTheme: () => void;
  selectTicket: (ticketId: string | null) => void;
  createTicket: (data: {
    title: string;
    description: string;
    priority: Priority;
    category: Category;
    attachments: { filename: string; size: string }[];
    onBehalfOf?: { name: string; email?: string };
  }) => Promise<string | null>;
  updateTicketStatus: (ticketId: string, status: TicketStatus, closure?: ClosureDetails) => Promise<{ error: string | null }>;
  updateTicketPriority: (ticketId: string, priority: Priority) => Promise<void>;
  assignTicket: (ticketId: string, agentId: string | null) => Promise<void>;
  addComment: (ticketId: string, content: string) => Promise<void>;
  addUser: (data: { email: string; role: Role; name?: string }) => Promise<{ error: string | null; result?: 'added' | 'invited'; emailError?: string | null }>;
  removeUser: (userId: string) => Promise<void>;
  getUserById: (userId: string | null) => Profile | null;
  refreshTickets: () => Promise<void>;
  refreshCompanyUsers: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_KEY = 'supporthub-theme';

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 'light';
  });
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [tickets, setTickets] = useState<TicketWithRelations[]>([]);
  const [companyUsers, setCompanyUsers] = useState<Profile[]>([]);
  const [companyAgents, setCompanyAgents] = useState<Profile[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const userIdRef = useRef<string | null>(null);
  const linkHandledRef = useRef(false);

  // Theme effect
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }, []);

  // Auth state listener
  useEffect(() => {
    let mounted = true;

    // Arriving from an invite / password-reset e-mail: the person must choose a password first.
    const flagPasswordSetup = (s: Session | null, event?: string) => {
      if (!s || linkHandledRef.current) return;
      const t = initialAuthLinkType;
      if (event === 'PASSWORD_RECOVERY' || t === 'recovery') {
        linkHandledRef.current = true;
        setNeedsPassword(true);
      } else if (t === 'invite' || t === 'magiclink' || t === 'signup') {
        linkHandledRef.current = true;
        if (s.user.user_metadata?.password_set !== true) setNeedsPassword(true);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      userIdRef.current = data.session?.user.id ?? null;
      setSession(data.session);
      flagPasswordSetup(data.session);
      if (!data.session) setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;
      flagPasswordSetup(newSession, event);
      const newId = newSession?.user.id ?? null;

      // Token refreshes and tab re-focus re-fire "signed in" for the SAME user.
      // Keep the session fresh but do not reload the account (that caused an endless spinner).
      if (newId === userIdRef.current) {
        if (newSession) setSession(newSession);
        return;
      }

      userIdRef.current = newId;
      setSession(newSession);
      if (newSession) {
        setLoading(true);
      } else {
        setProfile(null);
        setCompany(null);
        setTickets([]);
        setCompanyUsers([]);
        setCompanyAgents([]);
        setIsPlatformAdmin(false);
        setNeedsPassword(false);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Load profile + company (+ platform-admin flag) when the signed-in user changes
  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) return;
    let mounted = true;

    (async () => {
      setLoading(true);
      try {
        const [profRes, adminRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
          supabase.rpc('is_platform_admin'),
        ]);
        if (!mounted) return;

        if (profRes.error) console.error('Failed to load profile:', profRes.error.message);
        setIsPlatformAdmin(adminRes.data === true);

        const profData = profRes.data as Profile | null;
        if (profData) {
          let companyData: Company | null = null;
          if (profData.company_id) {
            const { data: comp } = await supabase
              .from('companies')
              .select('*')
              .eq('id', profData.company_id)
              .maybeSingle();
            companyData = comp as Company | null;
          }
          if (!mounted) return;
          setProfile({ ...profData, company: companyData });
          setCompany(companyData);
        } else {
          setProfile(null);
          setCompany(null);
        }
      } catch (err) {
        console.error('Failed to load account:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [session?.user?.id]);

  // Load tickets when profile changes
  const refreshTickets = useCallback(async () => {
    if (!profile?.company_id) return;
    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('company_id', profile.company_id)
      .order('updated_at', { ascending: false });

    if (error || !data) {
      setTickets([]);
      return;
    }

    // Fetch comments and attachments for all tickets in one batch
    const ticketIds = data.map((t) => t.id);
    let commentsMap: Record<string, TicketComment[]> = {};
    let attachmentsMap: Record<string, TicketAttachment[]> = {};

    if (ticketIds.length > 0) {
      const [{ data: comments }, { data: attachments }] = await Promise.all([
        supabase.from('ticket_comments').select('*').in('ticket_id', ticketIds).order('created_at', { ascending: true }),
        supabase.from('ticket_attachments').select('*').in('ticket_id', ticketIds),
      ]);

      if (comments) {
        commentsMap = comments.reduce((acc, c) => {
          const tc = c as TicketComment;
          if (!acc[tc.ticket_id]) acc[tc.ticket_id] = [];
          acc[tc.ticket_id].push(tc);
          return acc;
        }, {} as Record<string, TicketComment[]>);
      }
      if (attachments) {
        attachmentsMap = attachments.reduce((acc, a) => {
          const ta = a as TicketAttachment;
          if (!acc[ta.ticket_id]) acc[ta.ticket_id] = [];
          acc[ta.ticket_id].push(ta);
          return acc;
        }, {} as Record<string, TicketAttachment[]>);
      }
    }

    const ticketsWithRelations: TicketWithRelations[] = data.map((t) => ({
      ...(t as Ticket),
      comments: commentsMap[(t as Ticket).id] || [],
      attachments: attachmentsMap[(t as Ticket).id] || [],
    }));

    setTickets(ticketsWithRelations);
  }, [profile?.company_id]);

  // Load company users
  const refreshCompanyUsers = useCallback(async () => {
    if (!profile?.company_id) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('company_id', profile.company_id)
      .order('created_at', { ascending: true });

    if (data) {
      const users = data as Profile[];
      setCompanyUsers(users);
      setCompanyAgents(users.filter((u) => u.role === 'agent' || u.role === 'admin'));
    }
  }, [profile?.company_id]);

  useEffect(() => {
    if (profile?.company_id) {
      refreshTickets();
      refreshCompanyUsers();
    }
  }, [profile?.company_id, refreshTickets, refreshCompanyUsers]);

  // Realtime subscriptions
  useEffect(() => {
    if (!profile?.company_id) return;

    const ticketChannel = supabase
      .channel('tickets-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets', filter: `company_id=eq.${profile.company_id}` },
        () => refreshTickets()
      )
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_comments' },
        () => refreshTickets()
      )
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ticket_attachments' },
        () => refreshTickets()
      )
      .subscribe();

    const userChannel = supabase
      .channel('profiles-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `company_id=eq.${profile.company_id}` },
        () => refreshCompanyUsers()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ticketChannel);
      supabase.removeChannel(userChannel);
    };
  }, [profile?.company_id, refreshTickets, refreshCompanyUsers]);

  // Auth methods
  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }, []);

  const signUp = useCallback(async (data: { email: string; password: string; name: string }) => {
    const colors = ['bg-brand-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-violet-600'];
    const initials = data.name.split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase();

    // Sign-up is invitation-only: the database rejects emails that were not invited.
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          name: data.name,
          initials,
          avatar_color: colors[Math.floor(Math.random() * colors.length)],
          password_set: true,
        },
      },
    });

    if (authError) {
      if (/database error saving new user/i.test(authError.message)) {
        return { error: 'Sign-up is by invitation only. Please use the email address you were invited with, or ask your administrator to invite you.' };
      }
      return { error: authError.message };
    }
    if (!authData.user) {
      return { error: 'Failed to create account' };
    }
    if (authData.user.identities?.length === 0) {
      return { error: 'An account with this email already exists.' };
    }

    // No session means the project requires email confirmation first.
    return { error: null, needsConfirmation: !authData.session };
  }, []);

  const completePasswordSetup = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password, data: { password_set: true } });
    if (error) return { error: error.message };
    setNeedsPassword(false);
    // remove the one-time link parameters from the address bar
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return { error: null };
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    setIsPlatformAdmin(false);
    setSelectedTicketId(null);
    await supabase.auth.signOut();
  }, []);

  // Ticket methods
  const selectTicket = useCallback((ticketId: string | null) => {
    setSelectedTicketId(ticketId);
  }, []);

  const createTicket: AppContextValue['createTicket'] = useCallback(async (data) => {
    if (!profile?.company_id) return null;

    const { data: ticket, error } = await supabase
      .from('tickets')
      .insert({
        company_id: profile.company_id,
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: 'Open',
        category: data.category,
        created_by: profile.id,
        on_behalf_of_name: data.onBehalfOf?.name.trim() || null,
        on_behalf_of_email: data.onBehalfOf?.email?.trim() || null,
      })
      .select()
      .single();

    if (error || !ticket) {
      console.error('Could not create ticket:', error?.message);
      return null;
    }

    const newTicket = ticket as Ticket;

    // Add attachments
    if (data.attachments.length > 0) {
      await supabase.from('ticket_attachments').insert(
        data.attachments.map((a) => ({
          ticket_id: newTicket.id,
          filename: a.filename,
          file_size: a.size,
        })),
      );
    }

    await refreshTickets();
    return newTicket.id;
  }, [profile, refreshTickets]);

  const updateTicketStatus = useCallback(async (ticketId: string, status: TicketStatus, closure?: ClosureDetails) => {
    // SLA clock, resolved/closed timestamps and the "closure details required" rule are enforced by the database.
    const { error } = await supabase
      .from('tickets')
      .update({ status, ...(closure ?? {}) })
      .eq('id', ticketId);
    await refreshTickets();
    if (error) {
      const msg = error.message.startsWith('Closure details are required')
        ? error.message
        : `Could not update the ticket: ${error.message}`;
      return { error: msg };
    }
    return { error: null };
  }, [refreshTickets]);

  const updateTicketPriority = useCallback(async (ticketId: string, priority: Priority) => {
    await supabase.from('tickets').update({ priority }).eq('id', ticketId);
    await refreshTickets();
  }, [refreshTickets]);

  const assignTicket = useCallback(async (ticketId: string, agentId: string | null) => {
    await supabase.from('tickets').update({ assigned_to: agentId }).eq('id', ticketId);
    await refreshTickets();
  }, [refreshTickets]);

  const addComment = useCallback(async (ticketId: string, content: string) => {
    if (!profile?.id) return;
    await supabase.from('ticket_comments').insert({
      ticket_id: ticketId,
      author_id: profile.id,
      content,
    });
    await refreshTickets();
  }, [profile, refreshTickets]);

  const addUser: AppContextValue['addUser'] = useCallback(async (data) => {
    if (!profile?.company_id) return { error: 'No company context' };

    // 'added'   -> the person already had a confirmed account and joined immediately
    // 'invited' -> the invitation is stored; an e-mail with a sign-in link is sent below
    const { data: result, error } = await supabase.rpc('admin_invite_user', {
      p_email: data.email,
      p_role: data.role,
    });
    if (error) return { error: error.message };

    let emailError: string | null = null;
    if (result === 'invited') {
      const mail = await sendInviteEmail(data.email, {
        companyName: company?.name ?? 'your company',
        role: data.role,
        name: data.name,
      });
      emailError = mail.error;
    }

    await refreshCompanyUsers();
    return { error: null, result: result as 'added' | 'invited', emailError };
  }, [profile, company, refreshCompanyUsers]);

  const removeUser = useCallback(async (userId: string) => {
    // Detaches the user from the company (their auth account stays) and unassigns their tickets.
    const { error } = await supabase.rpc('admin_remove_user', { p_user_id: userId });
    if (error) console.error('Failed to remove user:', error.message);
    await Promise.all([refreshCompanyUsers(), refreshTickets()]);
  }, [refreshCompanyUsers, refreshTickets]);

  const getUserById = useCallback((userId: string | null): Profile | null => {
    if (!userId) return null;
    return companyUsers.find((u) => u.id === userId) ?? null;
  }, [companyUsers]);

  const value: AppContextValue = {
    session,
    profile,
    company,
    loading,
    theme,
    selectedTicketId,
    tickets,
    companyUsers,
    isPlatformAdmin,
    needsPassword,
    completePasswordSetup,
    requestPasswordReset,
    companyAgents,
    signIn,
    signUp,
    signOut,
    toggleTheme,
    selectTicket,
    createTicket,
    updateTicketStatus,
    updateTicketPriority,
    assignTicket,
    addComment,
    addUser,
    removeUser,
    getUserById,
    refreshTickets,
    refreshCompanyUsers,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
