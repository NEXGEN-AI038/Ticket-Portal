import { useState } from 'react';
import { AlertCircle, KeyRound } from 'lucide-react';
import { useApp } from '@/store';
import { GDLogo, DesignedBy } from '@/components/BrandLogo';

/** Shown after someone opens an invitation or password-reset link. */
export function SetPasswordScreen() {
  const { completePasswordSetup, signOut, profile, session } = useApp();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const email = profile?.email ?? (session?.user as { email?: string } | undefined)?.email ?? '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Please use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setSaving(true);
    const { error: err } = await completePasswordSetup(password);
    setSaving(false);
    if (err) setError(err);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-brand-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-12">
        <div className="mb-6 text-center">
          <div className="mb-4 inline-flex"><GDLogo className="h-20 w-20" /></div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Set your password</h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            {email ? <>Welcome, <span className="font-medium text-gray-700 dark:text-gray-200">{email}</span>. </> : null}
            Choose a password to finish setting up your account.
          </p>
        </div>

        <form onSubmit={submit} className="card w-full space-y-4 p-6">
          <div>
            <label className="label">New password</label>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Confirm password</label>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" disabled={saving} className="btn-primary w-full">
            <KeyRound className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save password and continue'}
          </button>
          <button type="button" onClick={signOut} className="w-full text-center text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            Cancel and sign out
          </button>
        </form>

        <DesignedBy className="mt-8" />
      </div>
    </div>
  );
}
