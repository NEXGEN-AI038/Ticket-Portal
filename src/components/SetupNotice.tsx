export function SetupNotice() {
  return (
    <div style={{ maxWidth: 560, margin: '12vh auto', padding: 24, fontFamily: 'system-ui, sans-serif', lineHeight: 1.5 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Supabase is not configured</h1>
      <p style={{ color: '#444' }}>
        Create a file named <code>.env</code> in the project root (next to <code>package.json</code>) with:
      </p>
      <pre style={{ background: '#f3f4f6', padding: 12, borderRadius: 8, fontSize: 13, overflowX: 'auto' }}>
{`VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key`}
      </pre>
      <p style={{ color: '#444' }}>
        Find both values in Supabase under <b>Project Settings → API</b>. Then stop and restart <code>npm run dev</code>.
        On a hosting service such as Vercel, add the same two variables in the project settings and redeploy.
      </p>
    </div>
  );
}
