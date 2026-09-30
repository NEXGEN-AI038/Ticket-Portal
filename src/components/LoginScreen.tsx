import { useState } from 'react';
import { Moon, Sun, LogIn, UserPlus, Building2, ChevronRight, AlertCircle } from 'lucide-react';
import { useApp } from '@/store';
import { GDLogo, DesignedBy } from '@/components/BrandLogo';

export function LoginScreen() {
  const { signIn, signUp, theme, toggleTheme } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    if (mode === 'signin') {
      const { error } = await signIn(email, password);
      if (error) setError(error);
    } else {
      if (!name.trim()) {
        setError('Please enter your name');
        setLoading(false);
        return;
      }
      const { error, needsConfirmation } = await signUp({ email, password, name: name.trim(), companyName: companyName.trim() });
      if (error) {
        setError(error);
      } else if (needsConfirmation) {
        setNotice('Account created. Check your email to confirm your address, then sign in.');
        setMode('signin');
        setPassword('');
        setName('');
        setCompanyName('');
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-brand-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="absolute right-6 top-6">
        <button onClick={toggleTheme} className="btn-secondary !p-2" aria-label="Toggle theme">
          {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
        </button>
      </div>

      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-12">
        {/* Logo */}
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex">
            <GDLogo className="h-24 w-24" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">SupportHub</h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400">
            Multi-tenant ticketing management for small companies
          </p>
        </div>

        {/* Auth card */}
        <div className="card w-full p-6">
          {/* Tabs */}
          <div className="mb-5 flex rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
            <button
              onClick={() => { setMode('signin'); setError(null); }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2 text-sm font-medium transition-all ${
                mode === 'signin' ? 'bg-white text-brand-600 shadow-sm dark:bg-gray-900 dark:text-brand-400' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
            <button
              onClick={() => { setMode('signup'); setError(null); }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2 text-sm font-medium transition-all ${
                mode === 'signup' ? 'bg-white text-brand-600 shadow-sm dark:bg-gray-900 dark:text-brand-400' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="label">Full Name</label>
                  <input
                    className="input"
                    placeholder="Jane Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Company Name <span className="font-normal text-gray-400">(leave blank if you were invited)</span></label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                      className="input pl-10"
                      placeholder="Acme Inc."
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}
            <div>
              <label className="label">Email</label>
              <input
                className="input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Password</label>
              <input
                className="input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {notice && (
              <div className="rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-700 dark:bg-green-950/30 dark:text-green-400">
                {notice}
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : mode === 'signin' ? (
                'Sign In'
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          {mode === 'signup' && (
            <p className="mt-3 text-center text-xs text-gray-400">
              You'll be the admin of your new company workspace.
            </p>
          )}
        </div>

        {/* Demo credentials — development builds only */}
        {import.meta.env.DEV && (
        <div className="mt-6 w-full rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900/50">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Demo Accounts (password: demo1234)
          </p>
          <div className="space-y-1">
            {[
              { email: 'sarah@acme.io', role: 'Admin — Acme Logistics' },
              { email: 'marcus@acme.io', role: 'Agent — Acme Logistics' },
              { email: 'tom.holland@gmail.com', role: 'Client — Acme Logistics' },
              { email: 'alex@brightwave.co', role: 'Admin — Brightwave Digital' },
              { email: 'emily.stone@gmail.com', role: 'Client — Brightwave Digital' },
            ].map((demo) => (
              <button
                key={demo.email}
                onClick={() => { setEmail(demo.email); setPassword('demo1234'); setMode('signin'); }}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <span className="text-gray-600 dark:text-gray-300">{demo.email}</span>
                <span className="text-gray-400">{demo.role}</span>
                <ChevronRight className="h-3 w-3 text-gray-300" />
              </button>
            ))}
          </div>
        </div>
        )}

        <DesignedBy className="mt-8" />
      </div>
    </div>
  );
}
