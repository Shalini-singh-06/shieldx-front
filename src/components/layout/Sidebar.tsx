import { Link, NavLink } from 'react-router-dom';
import { ChevronsUpDown, ShieldCheck, Sparkles } from 'lucide-react';
import { navGroups } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/overview"
      className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="ShieldX security overview"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-emerald-300 shadow-glow">
        <ShieldCheck className="h-5 w-5" />
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight text-white">ShieldX</span>
          <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Control plane
          </span>
        </span>
      ) : null}
    </Link>
  );
}

export function OrgSwitcher() {
  const { session } = useAuth();
  const organizationName = session?.organizationName ?? session?.organizationSlug ?? 'Workspace';
  const initials = organizationName
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-2.5 py-2 text-left transition-colors hover:bg-sidebar-accent">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-sky-400/30 to-emerald-400/20 text-[10px] font-semibold text-sky-200">
          {initials || 'WS'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-slate-200">
            {organizationName}
          </span>
          <span className="block truncate text-[10px] text-muted-foreground">
            {session?.organizationSlug ?? 'live'} · {session?.role ?? 'Member'}
          </span>
        </span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Organizations</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to="/settings/organization">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-sky-400/20 text-[9px] font-semibold text-sky-200">
              NS
            </span>
            <span className="flex flex-col">
              <span className="text-xs text-slate-200">{organizationName}</span>
              <span className="text-[10px] text-muted-foreground">Current workspace</span>
            </span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings/organization">
            <Sparkles className="h-3.5 w-3.5" />
            Manage organization
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/billing">
            <Sparkles className="h-3.5 w-3.5" />
            Plans and billing
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { can, loading } = usePermissions();
  const { session } = useAuth();
  const isPlatformAdmin = session?.platformRole === 'SUPER_ADMIN';
  const groups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.platformAdmin && !isPlatformAdmin) return false;
        return !item.permission || loading || can(item.permission);
      }),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 scrollbar-thin" aria-label="Primary">
      {groups.map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
            {group.label}
          </p>
          {group.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-white'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-white',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'absolute left-0 h-4 w-0.5 rounded-full bg-primary transition-opacity',
                      isActive ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <item.icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-slate-300',
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function SidebarFooter() {
  return (
    <div className="border-t border-sidebar-border px-3 py-3">
      <div className="flex items-center justify-between rounded-lg border border-sidebar-border bg-sidebar-accent/40 px-2.5 py-2">
        <div>
          <p className="text-[11px] font-medium text-slate-300">Local workspace</p>
          <p className="text-[10px] text-muted-foreground">Workspace data service</p>
        </div>
        <Badge variant="muted" className="text-[10px]">
          v0.2
        </Badge>
      </div>
      <p className="mt-2 px-1 text-[10px] leading-4 text-muted-foreground/70">
        No live WAF enforcement is configured in this build.
      </p>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <div className="flex h-14 items-center border-b border-sidebar-border px-4">
        <BrandMark />
      </div>
      <div className="px-3 pt-3">
        <OrgSwitcher />
      </div>
      <SidebarNav />
      <SidebarFooter />
    </aside>
  );
}
