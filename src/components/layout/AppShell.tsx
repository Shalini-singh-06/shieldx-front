import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuth } from '@/auth/AuthProvider';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function AppShell() {
  return (
    <div className="flex min-h-screen bg-background">
      <ScrollToTop />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 px-3 py-4 sm:px-5 sm:py-5 lg:px-7">
          <div className="mx-auto w-full max-w-[1480px] space-y-4 sm:space-y-5">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-border/50 px-5 py-3 text-[10px] text-muted-foreground/70">
          ShieldX local control plane · tenant-scoped data only · no production traffic is processed.
        </footer>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, session } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  // Customers without an organisation, or with an unfinished first-run
  // journey, are routed through onboarding before reaching the workspace.
  const inOnboarding = location.pathname.startsWith('/onboarding');
  if (!inOnboarding) {
    if (!session?.organizationId) {
      return <Navigate to="/onboarding" replace />;
    }
    if (session.onboardingCompleted === false) {
      return <Navigate to="/onboarding" replace />;
    }
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/overview" replace />;
  }

  return <Outlet />;
}
