import { useEffect, useState } from 'react';
import { Moon, Sun, LogIn, UserPlus, ChevronRight, AlertCircle } from 'lucide-react';
import { useApp } from '@/store';
import { GDLogo, DesignedBy } from '@/components/BrandLogo';
import { HeroBackground, HeroControls, useHeroCarousel } from '@/components/HeroCarousel';
import { DigitalClock } from '@/components/DigitalClock';
import { initialAuthLinkError } from '@/lib/supabase';

export function LoginScreen() {
  const { signIn, signUp, requestPasswordReset, theme, toggleTheme } = useApp();
  const carousel = useHeroCarousel();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(
    initialAuthLinkError
      ? `${initialAuthLinkError.replace(/\+/g, ' ').replace(/\.?$/, '.')} Ask your administrator to resend the invitation, or use "Forgot password?".`
      : null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Remove the error parameters of an expired link from the address bar
  useEffect(() => {
    if (initialAuthLinkError) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    if (mode === 'forgot') {
      const { error } = await requestPasswordReset(email);
      if (error) setError(error);
      else setNotice('If an account exists for this address, a password reset link is on its way. Please check your inbox.');
    } else if (mode === 'signin') {
      const { error } = await signIn(email, password);
      if (error) setError(error);
    } else {
      if (!name.trim()) {
        setError('Please enter your name');
        setLoading(false);
        return;
      }
      const { error, needsConfirmation } = await signUp({ email, password, name: name.trim() });
      if (error) {
        setError(error);
      } else if (needsConfirmation) {
        setNotice('Account created. Check your email to confirm your address, then sign in.');
        setMode('signin');
        setPassword('');
        setName('');
      }
    }
    setLoading(false);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gray-900">
      <HeroBackground index={carousel.index} reduced={carousel.reduced} />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <GDLogo variant="light" className="h-11 w-11" />
            <div className="leading-tight text-white">
              <p className="text-lg font-bold tracking-tight">SupportHub</p>
              <p className="text-xs text-white/70">Ticketing Portal</p>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className="btn-secondary !border-white/30 !bg-white/15 !p-2 !text-white backdrop-blur hover:!bg-white/25"
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </button>
        </header>

        <main className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-8 px-5 pb-6 sm:px-8 lg:grid-cols-[1fr_minmax(0,28rem)] lg:gap-16">
          {/* Welcome + clock */}
          <section className="text-white">
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">Welcome to SupportHub</h1>
            <p className="mt-3 max-w-lg text-white/75">Multi-tenant ticketing management for small companies</p>
            <div className="mt-6">
              <DigitalClock />
            </div>
          </section>

          {/* Sign-in panel */}
          <div className="w-full">
        <div className="card w-full p-6 !bg-white/90 shadow-2xl backdrop-blur-xl dark:!bg-gray-900/85">
          {/* Tabs */}
          <div className="mb-5 flex rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
            <button
              onClick={() => { setMode('signin'); setError(null); setNotice(null); }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2 text-sm font-medium transition-all ${
                mode !== 'signup' ? 'bg-white text-brand-600 shadow-sm dark:bg-gray-900 dark:text-brand-400' : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
            <button
              onClick={() => { setMode('signup'); setError(null); setNotice(null); }}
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
                <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700 dark:bg-brand-950/30 dark:text-brand-300">
                  Sign-up is by invitation only. Use the same email address your administrator invited.
                </p>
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
            {mode !== 'forgot' && (
              <div>
                <label className="label">Password</label>
                <input
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === 'signup' ? 8 : undefined}
                />
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(null); setNotice(null); }}
                    className="mt-1.5 text-xs text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
            )}
            {mode === 'forgot' && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Enter your email address and we will send you a link to choose a new password.
              </p>
            )}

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
              ) : mode === 'forgot' ? (
                'Send reset link'
              ) : mode === 'signin' ? (
                'Sign In'
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          {mode === 'signup' && (
            <p className="mt-3 text-center text-xs text-gray-400">
              You'll be added to the company that invited you. Invited by e-mail? Just open the link in your invitation instead.
            </p>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(null); setNotice(null); }}
              className="mt-3 w-full text-center text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400"
            >
              ← Back to sign in
            </button>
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

          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 px-5 pb-5 sm:px-8">
          <DesignedBy light />
          <HeroControls carousel={carousel} />
        </footer>
      </div>
    </div>
  );
}
