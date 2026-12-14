import { useState, useEffect } from 'react';
import { Inbox, LayoutGrid, Users, BarChart3, ClipboardList, ShieldCheck } from 'lucide-react';
import { AppProvider, useApp } from '@/store';
import { LoginScreen } from '@/components/LoginScreen';
import { AppLayout } from '@/components/AppLayout';
import { TicketDetail } from '@/components/TicketDetail';
import { ClientView } from '@/views/ClientView';
import { AgentView } from '@/views/AgentView';
import { AdminView } from '@/views/AdminView';
import { PlatformView, PlatformShell } from '@/views/PlatformView';
import { SetPasswordScreen } from '@/components/SetPasswordScreen';

function AppContent() {
  const { profile: currentUser, company, isPlatformAdmin, needsPassword, session, loading, signOut, selectedTicketId } = useApp();
  const [activeView, setActiveView] = useState('main');

  // Reset view when user changes
  useEffect(() => {
    setActiveView('main');
  }, [currentUser?.id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  // Arrived from an invitation / reset e-mail: choose a password first
  if (needsPassword) {
    return <SetPasswordScreen />;
  }

  // Platform owners without a company get the standalone platform screen
  if (isPlatformAdmin && !currentUser?.company_id) {
    return (
      <PlatformShell>
        <PlatformView />
      </PlatformShell>
    );
  }

  // Signed in, but the profile is missing or not attached to a company yet
  if (!currentUser || !currentUser.company_id) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-4 text-center dark:bg-gray-950">
        <p className="text-lg font-semibold text-gray-900 dark:text-white">Your account isn't linked to a company yet</p>
        <p className="max-w-md text-sm text-gray-500 dark:text-gray-400">
          Ask your company administrator to invite you, then sign in again.
        </p>
        <button onClick={signOut} className="btn-primary">Sign out</button>
      </div>
    );
  }

  if (company?.status === 'suspended' && !isPlatformAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-4 text-center dark:bg-gray-950">
        <p className="text-lg font-semibold text-gray-900 dark:text-white">This company account is suspended</p>
        <p className="max-w-md text-sm text-gray-500 dark:text-gray-400">
          Access has been paused. Please contact your platform administrator to have it re-activated.
        </p>
        <button onClick={signOut} className="btn-primary">Sign out</button>
      </div>
    );
  }

  const role = currentUser.role;

  let navItems: { id: string; label: string; icon: typeof Inbox }[];
  let content: React.ReactNode;

  if (role === 'client') {
    navItems = [{ id: 'main', label: 'My Tickets', icon: Inbox }];
    content = <ClientView />;
  } else if (role === 'agent') {
    navItems = [{ id: 'main', label: 'Support Queue', icon: LayoutGrid }];
    content = <AgentView />;
  } else {
    navItems = [
      { id: 'main', label: 'Dashboard', icon: BarChart3 },
      { id: 'users', label: 'Users', icon: Users },
      { id: 'report', label: 'Engineer Report', icon: ClipboardList },
    ];
    content = <AdminView activeView={activeView} onNavigate={setActiveView} />;
  }

  // Platform owners who also belong to a company get an extra "Platform" entry
  if (isPlatformAdmin) {
    navItems = [...navItems, { id: 'platform', label: 'Platform', icon: ShieldCheck }];
    if (activeView === 'platform') content = <PlatformView />;
  }

  return (
    <>
      <AppLayout navItems={navItems} activeView={activeView} onNavigate={setActiveView}>
        {content}
      </AppLayout>
      {selectedTicketId && <TicketDetail ticketId={selectedTicketId} />}
    </>
  );
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
