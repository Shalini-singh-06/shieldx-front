import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExternalLink, Globe2, MoreHorizontal, Pause, Play, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { PageSkeleton } from '@/components/common/DataState';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { WebsiteStatusBadge, EnvironmentBadge } from '@/components/common/Badges';
import { useClientTable } from '@/hooks/useClientTable';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { ApiError } from '@/services/api/client';
import {
  deleteWebsite as apiDeleteWebsite,
  fetchOrigins,
  fetchWebsites,
  updateWebsite as apiUpdateWebsite,
  type ApiOrigin,
  type ApiWebsite,
  type ApiWebsiteStatus,
} from '@/services/api/websites';
import { fetchSecurityOverview, type ApiProtectionState } from '@/services/api/security';
import { formatDateTime } from '@/lib/utils';

type StatusFilter = 'all' | 'protected' | 'monitoring' | 'paused';

function displayStatus(
  status: ApiWebsiteStatus,
  protection?: ApiProtectionState,
): 'protected' | 'monitoring' | 'paused' {
  if (status === 'PAUSED') return 'paused';
  if (protection) return protection.key === 'protected' ? 'protected' : 'monitoring';
  if (status === 'PROTECTED') return 'protected';
  return 'monitoring';
}

const protectionBadgeVariant: Record<
  ApiProtectionState['tone'],
  'default' | 'warning' | 'info' | 'destructive' | 'muted'
> = {
  emerald: 'default',
  amber: 'warning',
  sky: 'info',
  rose: 'destructive',
  slate: 'muted',
};

function ProtectionBadge({
  protection,
  fallbackStatus,
}: {
  protection?: ApiProtectionState;
  fallbackStatus: ApiWebsiteStatus;
}) {
  if (!protection) return <WebsiteStatusBadge status={displayStatus(fallbackStatus)} />;
  return (
    <Badge variant={protectionBadgeVariant[protection.tone] ?? 'muted'}>
      {protection.label}
    </Badge>
  );
}

function originLabel(origins: ApiOrigin[], websiteId: string): string {
  const origin = origins.find((entry) => entry.websiteId === websiteId);
  return origin ? `${origin.hostname}:${origin.port}` : '—';
}

export function WebsitesPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canWrite = can('website:write');
  const [searchParams, setSearchParams] = useSearchParams();
  const [websites, setWebsites] = useState<ApiWebsite[]>([]);
  const [origins, setOrigins] = useState<ApiOrigin[]>([]);
  const [protectionByWebsite, setProtectionByWebsite] = useState<
    Record<string, ApiProtectionState>
  >({});
  const [loading, setLoading] = useState(Boolean(organizationId));
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [region, setRegion] = useState('all');
  const [detail, setDetail] = useState<ApiWebsite | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiWebsite | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!organizationId) {
      setWebsites([]);
      setOrigins([]);
      setProtectionByWebsite({});
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [sitePage, originPage, overview] = await Promise.all([
          fetchWebsites(organizationId, { limit: 200 }, controller.signal),
          fetchOrigins(organizationId, { limit: 200 }, controller.signal),
          // Derived protection state (including gateway telemetry) so the list
          // never shows "Protected" for a website the detail page reports as
          // pending or offline. Falls back to the stored status if unavailable.
          fetchSecurityOverview(organizationId, { days: 7 }, controller.signal).catch(
            () => null,
          ),
        ]);
        setWebsites(sitePage.items);
        setOrigins(originPage.items);
        setProtectionByWebsite(
          Object.fromEntries(
            (overview?.websites ?? []).map((website) => [website.id, website.protection]),
          ),
        );
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setError(
          failure instanceof ApiError
            ? failure.message
            : 'Websites could not be loaded from the control API.',
        );
      } finally {
        setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [organizationId, reloadToken]);

  useEffect(() => {
    const siteId = searchParams.get('site');
    if (!siteId) return;
    const match = websites.find((site) => site.id === siteId);
    if (match) setDetail(match);
    setSearchParams({}, { replace: true });
  }, [websites, searchParams, setSearchParams]);

  const regions = useMemo(
    () => [...new Set(websites.map((site) => site.region))].sort(),
    [websites],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return websites.filter((site) => {
      const matchesSearch =
        !term ||
        site.domain.toLowerCase().includes(term) ||
        site.name.toLowerCase().includes(term) ||
        site.region.toLowerCase().includes(term);
      const matchesStatus =
        status === 'all' ||
        displayStatus(site.status, protectionByWebsite[site.id]) === status;
      const matchesRegion = region === 'all' || site.region === region;
      return matchesSearch && matchesStatus && matchesRegion;
    });
  }, [websites, protectionByWebsite, search, status, region]);

  const table = useClientTable(filtered, 8);

  const refresh = useCallback(() => setReloadToken((value) => value + 1), []);

  const applyStatus = useCallback(
    async (site: ApiWebsite, next: ApiWebsiteStatus) => {
      if (!organizationId) return;
      setMutatingId(site.id);
      try {
        const updated = await apiUpdateWebsite(organizationId, site.id, { status: next });
        setWebsites((current) =>
          current.map((entry) => (entry.id === updated.id ? updated : entry)),
        );
        setDetail((current) => (current && current.id === updated.id ? updated : current));
        toast.success(
          next === 'PAUSED' ? `${site.domain} paused` : `${site.domain} resumed`,
          {
            description:
              next === 'PAUSED'
                ? 'Traffic for this property is no longer evaluated.'
                : 'Protection state restored.',
          },
        );
      } catch (failure) {
        toast.error('Website could not be updated', {
          description:
            failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
        });
      } finally {
        setMutatingId(null);
      }
    },
    [organizationId],
  );

  const togglePause = (site: ApiWebsite) => {
    if (site.status === 'PAUSED') {
      const next: ApiWebsiteStatus =
        site.onboardingState === 'protected' ? 'PROTECTED' : 'MONITORING';
      void applyStatus(site, next);
    } else {
      void applyStatus(site, 'PAUSED');
    }
    setDetail((current) => (current && current.id === site.id ? null : current));
  };

  const removeWebsite = async () => {
    if (!pendingDelete || !organizationId) return;
    try {
      await apiDeleteWebsite(organizationId, pendingDelete.id);
      setWebsites((current) => current.filter((entry) => entry.id !== pendingDelete.id));
      setOrigins((current) =>
        current.filter((entry) => entry.websiteId !== pendingDelete.id),
      );
      toast.success(`${pendingDelete.domain} deleted`, {
        description: 'The website and its origins were removed from this organization.',
      });
      setPendingDelete(null);
    } catch (failure) {
      toast.error('Website could not be deleted', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    }
  };

  if (!organizationId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Websites and Domains"
          description="Manage the properties in your active organization."
        />
        <EmptyState
          icon={Globe2}
          title="Sign in to a workspace"
          description="Websites are scoped to an organization. Sign in to load the properties you can manage."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Websites and Domains"
        description="Properties stored in the control-plane database for your active organization."
        actions={
          canWrite ? (
            <Button asChild size="sm">
              <Link to="/websites/new">
                <Plus className="h-4 w-4" />
                Add website
              </Link>
            </Button>
          ) : (
            <Button
              size="sm"
              disabled
              title={
                permissionsLoading
                  ? 'Checking your permissions'
                  : 'Adding websites requires the website:write permission'
              }
            >
              <Plus className="h-4 w-4" />
              Add website
            </Button>
          )
        }
      />

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState
          title="Websites could not be loaded"
          description={error}
          onRetry={refresh}
        />
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <Tabs value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
              <TabsList>
                <TabsTrigger value="all">All websites</TabsTrigger>
                <TabsTrigger value="protected">Protected</TabsTrigger>
                <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
                <TabsTrigger value="paused">Paused</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search domain, name or region…"
                className="w-full sm:w-72"
              />
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger className="w-full sm:w-44" aria-label="Filter by region">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All regions</SelectItem>
                  {regions.map((entry) => (
                    <SelectItem key={entry} value={entry}>
                      {entry}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Globe2}
                title={websites.length === 0 ? 'No websites yet' : 'No websites match these filters'}
                description={
                  websites.length === 0
                    ? 'Onboard your first property with the guided add-website wizard.'
                    : 'Try a different region, status or search term.'
                }
                action={
                  websites.length === 0 ? undefined : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setStatus('all');
                        setRegion('all');
                      }}
                    >
                      Clear filters
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Website</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Environment</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Region</TableHead>
                    <TableHead>Origin</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.pageItems.map((site) => (
                    <TableRow key={site.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setDetail(site)}
                          className="flex flex-col items-start text-left"
                        >
                          <span className="font-medium text-slate-200 hover:text-primary">
                            {site.domain}
                          </span>
                          <span className="text-[11px] text-muted-foreground">{site.name}</span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <ProtectionBadge
                          protection={protectionByWebsite[site.id]}
                          fallbackStatus={site.status}
                        />
                      </TableCell>
                      <TableCell>
                        <EnvironmentBadge environment={site.environment} />
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={site.protectionMode === 'BLOCK' ? 'violet' : 'muted'}
                          className="capitalize"
                        >
                          {site.protectionMode === 'BLOCK' ? 'Enforce' : 'Monitor'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{site.region}</TableCell>
                      <TableCell className="font-mono text-[11px] text-slate-300">
                        {originLabel(origins, site.id)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(site.createdAt)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${site.domain}`}
                            >
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Website actions</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={() => setDetail(site)}>
                              <ExternalLink className="h-3.5 w-3.5" />
                              View details
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link to={`/websites/${site.id}/security`}>
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Security posture
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link to={`/waf?site=${site.id}`}>
                                <ExternalLink className="h-3.5 w-3.5" />
                                WAF rules
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={mutatingId === site.id || !canWrite}
                              onSelect={() => togglePause(site)}
                            >
                              {site.status === 'PAUSED' ? (
                                <>
                                  <Play className="h-3.5 w-3.5" />
                                  Resume protection
                                </>
                              ) : (
                                <>
                                  <Pause className="h-3.5 w-3.5" />
                                  Pause protection
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-rose-300 focus:text-rose-200"
                              disabled={!canWrite}
                              onSelect={() => window.setTimeout(() => setPendingDelete(site), 0)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete website
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={table.page}
                pageCount={table.pageCount}
                from={table.from}
                to={table.to}
                total={table.total}
                onPageChange={table.setPage}
                label="websites"
              />
            </>
          )}
        </Card>
      )}

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-xl">
          {detail ? (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle>{detail.domain}</DialogTitle>
                  <ProtectionBadge
                    protection={protectionByWebsite[detail.id]}
                    fallbackStatus={detail.status}
                  />
                </div>
                <DialogDescription>
                  {detail.name} · {detail.region}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2 rounded-lg border border-border/60 bg-muted/10 p-4 text-xs">
                {[
                  [
                    'Origin',
                    originLabel(origins, detail.id),
                  ],
                  [
                    'Protection mode',
                    detail.protectionMode === 'BLOCK' ? 'Enforce' : 'Monitor',
                  ],
                  ['Onboarding state', detail.onboardingState.replaceAll('_', ' ')],
                  ['Environment', detail.environment],
                  ['Region', detail.region],
                  ['Added', formatDateTime(detail.createdAt)],
                  ['Website ID', detail.id],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="text-right text-slate-200">{value}</span>
                  </div>
                ))}
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Close
                </Button>
                <Button
                  variant="secondary"
                  disabled={mutatingId === detail.id || !canWrite}
                  title={canWrite ? undefined : 'Requires the website:write permission'}
                  onClick={() => togglePause(detail)}
                >
                  {detail.status === 'PAUSED' ? (
                    <>
                      <Play className="h-4 w-4" /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" /> Pause
                    </>
                  )}
                </Button>
                <Button asChild variant="outline">
                  <Link to={`/websites/${detail.id}/security`}>
                    <ShieldCheck className="h-4 w-4" />
                    Security
                  </Link>
                </Button>
                <Button asChild>
                  <Link to={`/waf?site=${detail.id}`}>
                    <ExternalLink className="h-4 w-4" />
                    WAF rules
                  </Link>
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete website?"
        description={
          pendingDelete
            ? `${pendingDelete.domain} and its origins will be removed from the control-plane database. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete website"
        destructive
        onConfirm={() => void removeWebsite()}
      />
    </div>
  );
}
