import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SetupNotice } from './components/SetupNotice';
import { isSupabaseConfigured } from './lib/supabase';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>{isSupabaseConfigured ? <App /> : <SetupNotice />}</ErrorBoundary>
  </StrictMode>
);
