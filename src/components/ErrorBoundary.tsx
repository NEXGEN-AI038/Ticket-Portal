import { Component, type ReactNode } from 'react';

type State = { error: Error | null };

/** Shows the error on screen instead of a blank white page if something crashes while rendering. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('App crashed:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ maxWidth: 560, margin: '15vh auto', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Something went wrong</h1>
        <p style={{ color: '#555', marginBottom: 12 }}>The portal hit an unexpected error. Please reload the page.</p>
        <pre style={{ whiteSpace: 'pre-wrap', background: '#f3f4f6', padding: 12, borderRadius: 8, fontSize: 12 }}>
          {this.state.error.message}
        </pre>
      </div>
    );
  }
}
