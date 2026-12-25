import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronsUpDown, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import { navGroups, type NavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { useApiResource } from '@/hooks/useApiResource';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fetchWebsites } from '@/services/api/websites';
import { fetchIncidentAnalytics } from '@/services/api/incidents';

const COLLAPSED_GROUPS_KEY = 'shieldx.nav.collapsed-groups';

function readCollapsedGroups(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const stored = window.localStorage.getItem(COLLAPSED_GROUPS_KEY);
    if (!stored) return {};
    const parsed = JSON.parse(stored) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, boolean>;
  } catch {
    return {};
  }
}

function groupDomId(label: string): string {
  return `nav-group-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

/**
 * A nav item is active when the current path matches it exactly, or when it is
 * a non-terminal item and the path is nested below it. Incident detail pages
 * (`/incidents/:id`) keep the queue item highlighted unless a more specific
 * incident item (reports, SLA) matches.
 */
function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.to === '/incidents') {
    const nested = pathname.startsWith('/incidents/');
    const specific = navGroups.some((group) =>
      group.items.some(
        (candidate) =>
          candidate.to.startsWith('/incidents/') &&
          candidate.to !== item.to &&
          (pathname === candidate.to || pathname.startsWith(`${candidate.to}/`)),
      ),
    );
    return pathname === item.to || (nested && !specific);
  }
  if (pathname === item.to) return true;
  if (item.end) return false;
  return pathname.startsWith(`${item.to}/`);
}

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

/**
 * Compact scope picker: jumps to the selected website's security view, which
 * already aggregates that property's events, incidents and posture.
 */
export function WebsiteSelector({ onNavigate }: { onNavigate?: () => void }) {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const navigate = useNavigate();
  const location = useLocation();
  const { can, loading: permissionsLoading } = usePermissions();
  const canRead = can('website:read');

  const websites = useApiResource(
    organizationId && canRead ? `${organizationId}:sidebar-websites` : null,
    (signal) => fetchWebsites(organizationId as string, { limit: 100 }, signal),
  );

  const items = websites.data?.items ?? [];
  const activeId = location.pathname.match(/^\/websites\/([^/]+)\/security/)?.[1];
  const activeWebsite = items.find((website) => website.id === activeId);
  const label = activeWebsite?.name ?? 'All websites';
  const hint = activeWebsite?.domain ?? 'Choose a property to scope';

  const select = (websiteId: string) => {
    navigate(`/websites/${websiteId}/security`);
    onNavigate?.();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-sidebar-accent/40 px-2.5 py-2 text-left transition-colors hover:bg-sidebar-accent"
        aria-label={`Website scope: ${label}`}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sky-400/10 text-sky-200">
          <Globe2 className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-slate-200">{label}</span>
          <span className="block truncate text-[10px] text-muted-foreground">{hint}</span>
        </span>
        <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Website scope</DropdownMenuLabel>
        {!canRead && !permissionsLoading ? (
          <p className="px-3 py-4 text-center text-[11px] text-muted-foreground">
            Your role cannot read websites.
          </p>
        ) : websites.loading && items.length === 0 ? (
          <p className="px-3 py-4 text-center text-[11px] text-muted-foreground">
            Loading websites…
          </p>
        ) : items.length === 0 ? (
          <p className="px-3 py-4 text-center text-[11px] text-muted-foreground">
            No protected websites yet.
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto">
            {items.map((website) => (
              <DropdownMenuItem
                key={website.id}
                onSelect={() => select(website.id)}
                className="flex items-center gap-2"
              >
                <Globe2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="flex min-w-0 flex-col">
                  <span
                    className={cn(
                      'truncate text-xs',
                      website.id === activeId ? 'font-semibold text-white' : 'text-slate-200',
                    )}
                  >
                    {website.name}
                  </span>
                  <span className="truncate text-[10px] text-muted-foreground">
                    {website.domain}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/websites" onClick={onNavigate} className="justify-center text-xs text-primary">
            Manage websites
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { can, loading } = usePermissions();
  const { session } = useAuth();
  const location = useLocation();
  const pathname = location.pathname;
  const isPlatformAdmin = session?.platformRole === 'SUPER_ADMIN';
  const organizationId = session?.organizationId;

  const [collapsedGroups, setCollapsedGroups] =
    useState<Record<string, boolean>>(readCollapsedGroups);

  const groups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.platformAdmin && !isPlatformAdmin) return false;
        return !item.permission || loading || can(item.permission);
      }),
    }))
    .filter((group) => group.items.length > 0);

  const activeGroupLabel = groups.find((group) =>
    group.items.some((item) => isNavItemActive(pathname, item)),
  )?.label;

  // Keep the section that owns the current page open, without fighting a user
  // who collapsed it while staying on the same page.
  useEffect(() => {
    if (!activeGroupLabel) return;
    setCollapsedGroups((current) =>
      current[activeGroupLabel] ? { ...current, [activeGroupLabel]: false } : current,
    );
  }, [activeGroupLabel, pathname]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_GROUPS_KEY, JSON.stringify(collapsedGroups));
    } catch {
      // Persisting the layout is a convenience; ignore unavailable storage.
    }
  }, [collapsedGroups]);

  const canReadIncidents = can('incident:read');
  const analytics = useApiResource(
    organizationId && canReadIncidents && !loading
      ? `${organizationId}:sidebar-open-incidents`
      : null,
    (signal) => fetchIncidentAnalytics(organizationId as string, {}, signal),
  );
  const refreshAnalytics = analytics.refresh;
  useEffect(() => {
    if (analytics.data || analytics.error) refreshAnalytics();
    // Refresh the badge whenever the user moves between pages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const openIncidents = analytics.data?.totals.active ?? 0;
  const toggleGroup = useCallback((label: string) => {
    setCollapsedGroups((current) => ({ ...current, [label]: !current[label] }));
  }, []);

  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 scrollbar-thin" aria-label="Primary">
      {groups.map((group) => {
        const isCollapsed = Boolean(collapsedGroups[group.label]);
        const hasActiveItem = group.label === activeGroupLabel;
        return (
          <div key={group.label} className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup(group.label)}
              aria-expanded={!isCollapsed}
              aria-controls={groupDomId(group.label)}
              className={cn(
                'flex w-full items-center justify-between rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                hasActiveItem ? 'text-slate-300' : 'text-muted-foreground/70',
              )}
            >
              <span>{group.label}</span>
              <ChevronDown
                className={cn('h-3 w-3 shrink-0 transition-transform', isCollapsed && '-rotate-90')}
                aria-hidden="true"
              />
            </button>
            <div id={groupDomId(group.label)} hidden={isCollapsed} className="space-y-1">
              {group.items.map((item) => {
                const active = isNavItemActive(pathname, item);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                        isActive || active
                          ? 'bg-sidebar-accent text-white'
                          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => {
                      const highlighted = isActive || active;
                      return (
                        <>
                          <span
                            className={cn(
                              'absolute left-0 h-4 w-0.5 rounded-full bg-primary transition-opacity',
                              highlighted ? 'opacity-100' : 'opacity-0',
                            )}
                          />
                          <item.icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              highlighted
                                ? 'text-primary'
                                : 'text-muted-foreground group-hover:text-slate-300',
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                          {item.to === '/incidents' && openIncidents > 0 ? (
                            <span
                              className="ml-auto shrink-0 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300"
                              aria-label={`${openIncidents} open incidents`}
                            >
                              {openIncidents > 99 ? '99+' : openIncidents}
                            </span>
                          ) : null}
                        </>
                      );
                    }}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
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
      <div className="space-y-2 px-3 pt-3">
        <OrgSwitcher />
        <WebsiteSelector />
      </div>
      <SidebarNav />
      <SidebarFooter />
    </aside>
  );
}
