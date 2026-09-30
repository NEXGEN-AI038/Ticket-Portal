import { type ReactNode } from 'react';
import { TicketCheck, Moon, Sun, LogOut, Building2, ChevronDown } from 'lucide-react';
import { GDLogo, DesignedBy } from '@/components/BrandLogo';
import { useApp } from '@/store';
import { Avatar } from '@/components/Avatar';

export function AppLayout({
  navItems,
  activeView,
  onNavigate,
  children,
}: {
  navItems: { id: string; label: string; icon: typeof TicketCheck }[];
  activeView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
}) {
  const { profile: currentUser, company: currentCompany, theme, toggleTheme, signOut: logout } = useApp();

  if (!currentUser || !currentCompany) return null;

  const roleLabel =
    currentUser.role === 'admin'
      ? 'Company Admin'
      : currentUser.role === 'agent'
        ? 'Support Agent'
        : 'Customer';

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 md:flex md:flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center gap-2.5 border-b border-gray-200 px-5 dark:border-gray-800">
          <GDLogo className="h-9 w-9" />
          <div>
            <p className="text-sm font-bold text-gray-900 dark:text-white">SupportHub</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Ticketing Portal</p>
          </div>
        </div>

        {/* Company info */}
        <div className="border-b border-gray-200 px-4 py-4 dark:border-gray-800">
          <div className="flex items-center gap-2.5 rounded-lg bg-gray-50 px-3 py-2.5 dark:bg-gray-800/50">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${currentCompany.logo_color} text-xs font-bold text-white`}
            >
              {currentCompany.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                {currentCompany.name}
              </p>
              <p className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                <Building2 className="h-3 w-3" />
                {currentCompany.plan} plan
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/30'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Credit */}
        <div className="border-t border-gray-200 px-3 py-3 dark:border-gray-800">
          <DesignedBy />
        </div>

        {/* User */}
        <div className="border-t border-gray-200 p-3 dark:border-gray-800">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <Avatar user={currentUser} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                {currentUser.name}
              </p>
              <p className="truncate text-xs text-gray-500 dark:text-gray-400">{roleLabel}</p>
            </div>
            <button
              onClick={logout}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600 dark:hover:bg-gray-800 dark:hover:text-red-400"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white/80 px-4 backdrop-blur-md dark:border-gray-800 dark:bg-gray-900/80 md:px-6">
          <div className="flex items-center gap-3 md:hidden">
            <GDLogo className="h-8 w-8" />
            <span className="text-sm font-bold text-gray-900 dark:text-white">SupportHub</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Mobile nav */}
            <div className="flex gap-1 md:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onNavigate(item.id)}
                    className={`rounded-lg p-2 ${
                      isActive
                        ? 'bg-brand-600 text-white'
                        : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>

            <button
              onClick={toggleTheme}
              className="btn-ghost !p-2"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </button>

            <div className="hidden items-center gap-2 sm:flex">
              <Avatar user={currentUser} size="sm" />
              <div className="flex items-center gap-1">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                  {currentUser.name.split(' ')[0]}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
