import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/auth/AuthProvider';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Dashboard root element was not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <AuthProvider>
      <TooltipProvider delayDuration={200}>
        <App />
        <Toaster
          theme="dark"
          position="bottom-right"
          closeButton
          toastOptions={{
            classNames: {
              toast:
                'border border-border bg-card text-slate-200 shadow-panel',
              description: 'text-muted-foreground',
            },
          }}
        />
      </TooltipProvider>
    </AuthProvider>
  </StrictMode>,
);
