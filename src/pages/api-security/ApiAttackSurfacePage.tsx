import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ChevronRight,
  FileSearch,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  Search,
  ServerCog,
  ShieldQuestion,
  Sparkles,
  Waypoints,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { useApiResource } from '@/hooks/useApiResource';
import { formatDateTime, formatNumber } from '@/lib/utils';
import {
  EVIDENCE_LABELS,
  EVIDENCE_VARIANTS,
  HTTP_METHODS,
  SOURCE_LABELS,
  SOURCE_ORDER,
  SOURCE_VARIANTS,
  STATUS_LABELS,
  STATUS_ORDER,
  STATUS_VARIANTS,
  sourceLabel,
  statusLabel,
} from '@/lib/api-attack-surface';
import {
  createManualApiEndpoint,
  fetchAttackSurfaceEndpoints,
  fetchAttackSurfaceOverview,
  syncAttackSurfaceTelemetry,
  type ApiDiscoverySource,
  type ApiEndpointStatus,
  type AttackSurfaceEndpoint,
  type AttackSurfaceEndpointQuery,
  type AttackSurfaceOverview,
} from '@/services/api/api-attack-surface';
import { fetchWebsites, type ApiWebsite } from '@/services/api/websites';

const ALL = 'ALL';

interface ManualFormState {
  method: string;
  path: string;
  version: string;
  websiteId: string;
  name: string;
  authRequired: boolean;
  authScheme: string;
  deprecated: boolean;
  queryParameters: string;
  pathParameters: string;
  requestContentTypes: string;
  responseContentTypes: string;
}

function emptyManualForm(): ManualFormState {
  return {
    method: 'GET',
    path: '/api/v1/',
    version: '',
    websiteId: '',
    name: '',
    authRequired: true,
    authScheme: '',
    deprecated: false,
    queryParameters: '',
    pathParameters: '',
    requestContentTypes: 'application/json',
    responseContentTypes: 'application/json',
  };
}

function splitNames(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function ApiAttackSurfacePage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canRead = can('api_security:read');
  const canWrite = can('api_security:write');

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [websiteFilter, setWebsiteFilter] = useState(ALL);
  const [methodFilter, setMethodFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApiEndpointStatus>(ALL);
  const [sourceFilter, setSourceFilter] = useState<'ALL' | ApiDiscoverySource>(ALL);
  const [versionFilter, setVersionFilter] = useState('');
  const [newlyDiscovered, setNewlyDiscovered] = useState(false);
  const [changedOnly, setChangedOnly] = useState(false);
  const [documentedOnly, setDocumentedOnly] = useState(false);
  const [observedOnly, setObservedOnly] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState<ManualFormState>(emptyManualForm);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncWebsiteId, setSyncWebsiteId] = useState(ALL);

  const query = useMemo<AttackSurfaceEndpointQuery>(
    () => ({
      websiteId: websiteFilter === ALL ? undefined : websiteFilter,
      method: methodFilter === ALL ? undefined : methodFilter,
      status: statusFilter === ALL ? undefined : statusFilter,
      source: sourceFilter === ALL ? undefined : sourceFilter,
      version: versionFilter.trim() || undefined,
      newlyDiscovered: newlyDiscovered || undefined,
      changed: changedOnly || undefined,
      documented: documentedOnly || undefined,
      observed: observedOnly || undefined,
      search: search || undefined,
      limit: 200,
    }),
    [
      websiteFilter,
      methodFilter,
      statusFilter,
      sourceFilter,
      versionFilter,
      newlyDiscovered,
      changedOnly,
      documentedOnly,
      observedOnly,
      search,
    ],
  );

  const overview = useApiResource<AttackSurfaceOverview>(
    organizationId ? `${organizationId}:attack-surface:overview` : null,
    (signal) => fetchAttackSurfaceOverview(organizationId as string, signal),
  );

  const endpoints = useApiResource(
    organizationId ? `${organizationId}:attack-surface:endpoints:${JSON.stringify(query)}` : null,
    (signal) => fetchAttackSurfaceEndpoints(organizationId as string, query, signal),
  );

  const websites = useApiResource<ApiWebsite[]>(
    organizationId ? `${organizationId}:attack-surface:websites` : null,
    async (signal) => (await fetchWebsites(organizationId as string, { limit: 200 }, signal)).items,
  );

  const refresh = useCallback(() => {
    overview.refresh();
    endpoints.refresh();
  }, [overview, endpoints]);

  const items = endpoints.data?.items ?? [];
  const summary = overview.data?.endpoints;

  async function handleManualSubmit() {
    if (!organizationId) return;
    if (!manual.path.trim().startsWith('/')) {
      toast.error('Path must start with /');
      return;
    }
    setSaving(true);
    try {
      const result = await createManualApiEndpoint(organizationId, {
        method: manual.method,
        path: manual.path.trim(),
        version: manual.version.trim() || undefined,
        websiteId: manual.websiteId || null,
        name: manual.name.trim() || undefined,
        authRequired: manual.authRequired,
        authScheme: manual.authScheme.trim() || null,
        deprecated: manual.deprecated,
        queryParameters: splitNames(manual.queryParameters),
        pathParameters: splitNames(manual.pathParameters),
        requestContentTypes: splitNames(manual.requestContentTypes),
        responseContentTypes: splitNames(manual.responseContentTypes),
      });
      toast.success(result.message);
      setManualOpen(false);
      setManual(emptyManualForm());
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Manual registration failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleSync() {
    if (!organizationId) return;
    setSyncing(true);
    try {
      const result = await syncAttackSurfaceTelemetry(organizationId, {
        websiteId: syncWebsiteId === ALL ? undefined : syncWebsiteId,
        days: 30,
      });
      toast.success(
        `Scanned ${formatNumber(result.scannedRequests)} recorded requests: ${result.discovered} discovered, ${result.updated} updated.`,
      );
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Telemetry sync failed');
    } finally {
      setSyncing(false);
    }
  }

  if (!permissionsLoading && !canRead) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="API Attack Surface"
          description="Inventory of documented and observed API endpoints."
        />
        <EmptyState
          icon={KeyRound}
          title="API inventory permission required"
          description="Your role does not include api_security:read, so the API inventory is hidden."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="API Attack Surface"
        description="Inventory of API endpoints discovered from authorized OpenAPI imports, reported gateway telemetry, the existing inventory and manual registration. Absence of traffic is not treated as removal, and risk indicators are review prompts — not confirmed vulnerabilities."
        meta={
          <Badge variant="outline">
            {formatNumber(summary?.total ?? 0)} endpoint{summary?.total === 1 ? '' : 's'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canWrite ? (
              <>
                <Select value={syncWebsiteId} onValueChange={setSyncWebsiteId}>
                  <SelectTrigger className="h-8 w-[170px] text-xs" aria-label="Telemetry sync website">
                    <SelectValue placeholder="All websites" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All websites</SelectItem>
                    {(websites.data ?? []).map((website) => (
                      <SelectItem key={website.id} value={website.id}>
                        {website.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing}>
                  <ServerCog className={`mr-1.5 h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  Sync telemetry
                </Button>
                <Button size="sm" onClick={() => setManualOpen(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Register endpoint
                </Button>
              </>
            ) : null}
            <Button variant="outline" size="sm" onClick={refresh} disabled={endpoints.loading}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${endpoints.loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      <DataState
        loading={overview.loading && !overview.data}
        error={overview.error}
        onRetry={overview.refresh}
      >
        {summary ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <StatCard
              label="Discovered endpoints"
              value={formatNumber(summary.total)}
              icon={Waypoints}
              tone="sky"
              hint={`${formatNumber(summary.uniquePaths)} unique path${summary.uniquePaths === 1 ? '' : 's'}`}
            />
            <StatCard
              label="Active"
              value={formatNumber(summary.active)}
              icon={Activity}
              tone="emerald"
              hint={`${formatNumber(summary.documented)} documented · ${formatNumber(summary.observed)} observed`}
            />
            <StatCard
              label="Newly discovered"
              value={formatNumber(summary.newlyDiscovered)}
              icon={Sparkles}
              tone="violet"
              hint={`First seen in the last ${overview.data?.windowDays ?? 30} days`}
            />
            <StatCard
              label="Changed"
              value={formatNumber(summary.changed)}
              icon={Layers}
              tone="amber"
              hint={`Last ${overview.data?.windowDays ?? 30} days`}
            />
            <StatCard
              label="Deprecated"
              value={formatNumber(summary.deprecated)}
              icon={ShieldQuestion}
              tone="slate"
              hint={`${formatNumber(summary.inactive)} inactive · ${formatNumber(summary.unverified)} unverified`}
            />
            <StatCard
              label="Documented without telemetry"
              value={formatNumber(summary.missingTelemetry)}
              icon={FileSearch}
              tone="slate"
              hint="Not evidence of removal"
            />
          </div>
        ) : null}
      </DataState>

      {overview.data ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Method distribution</CardTitle>
              <CardDescription>Endpoint records per HTTP method.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {overview.data.methods.length === 0 ? (
                <p className="text-xs text-muted-foreground">No endpoints recorded yet.</p>
              ) : (
                overview.data.methods.map((entry) => (
                  <Badge key={entry.method} variant="outline" className="font-mono">
                    {entry.method}
                    <span className="ml-1 text-muted-foreground">{entry.count}</span>
                  </Badge>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Website distribution</CardTitle>
              <CardDescription>Endpoints associated with each protected property.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {overview.data.websites.length === 0 ? (
                <p className="text-xs text-muted-foreground">No endpoints associated with a website yet.</p>
              ) : (
                overview.data.websites.map((entry) => (
                  <Badge key={entry.websiteId ?? 'unassigned'} variant="secondary">
                    {entry.name}
                    <span className="ml-1 text-muted-foreground">{entry.count}</span>
                  </Badge>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {overview.data ? (
        <div className="flex flex-wrap items-start gap-3 rounded-xl border border-sky-400/20 bg-sky-400/[0.05] p-4 text-xs leading-5 text-sky-100/85">
          <Activity className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p>{overview.data.telemetry.note}</p>
            <p className="text-sky-100/65">
              Last reported telemetry:{' '}
              {overview.data.telemetry.lastTelemetryAt
                ? formatDateTime(overview.data.telemetry.lastTelemetryAt)
                : 'none'}{' '}
              · Last schema change:{' '}
              {overview.data.changes.lastDetectedAt
                ? formatDateTime(overview.data.changes.lastDetectedAt)
                : 'none recorded'}
            </p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-base">Endpoint inventory</CardTitle>
            <CardDescription>
              Every row shows its discovery source and confidence. Documented, observed and unverified
              states are kept separate.
            </CardDescription>
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setSearch(searchInput.trim());
                }}
                placeholder="Search path, name or operation"
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Select value={websiteFilter} onValueChange={setWebsiteFilter}>
              <SelectTrigger className="h-8 text-xs" aria-label="Filter by website">
                <SelectValue placeholder="All websites" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All websites</SelectItem>
                {(websites.data ?? []).map((website) => (
                  <SelectItem key={website.id} value={website.id}>
                    {website.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger className="h-8 text-xs" aria-label="Filter by method">
                <SelectValue placeholder="All methods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All methods</SelectItem>
                {HTTP_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {method}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'ALL' | ApiEndpointStatus)}
            >
              <SelectTrigger className="h-8 text-xs" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                {STATUS_ORDER.map((status) => (
                  <SelectItem key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sourceFilter}
              onValueChange={(value) => setSourceFilter(value as 'ALL' | ApiDiscoverySource)}
            >
              <SelectTrigger className="h-8 text-xs" aria-label="Filter by discovery source">
                <SelectValue placeholder="All sources" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All sources</SelectItem>
                {SOURCE_ORDER.map((source) => (
                  <SelectItem key={source} value={source}>
                    {SOURCE_LABELS[source]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              value={versionFilter}
              onChange={(event) => setVersionFilter(event.target.value)}
              placeholder="Version (e.g. v1)"
              className="h-8 text-xs"
            />
            <div className="flex items-center gap-4 rounded-lg border border-border/70 px-3 py-1.5">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={newlyDiscovered} onCheckedChange={setNewlyDiscovered} />
                New
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={changedOnly} onCheckedChange={setChangedOnly} />
                Changed
              </label>
            </div>
            <div className="flex items-center gap-4 rounded-lg border border-border/70 px-3 py-1.5">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={documentedOnly} onCheckedChange={setDocumentedOnly} />
                Documented
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={observedOnly} onCheckedChange={setObservedOnly} />
                Observed
              </label>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <DataState
            loading={endpoints.loading && !endpoints.data}
            error={endpoints.error}
            onRetry={endpoints.refresh}
            skeleton={<div className="h-48 animate-pulse rounded-lg bg-muted/20" />}
          >
            {items.length === 0 ? (
              <EmptyState
                icon={Waypoints}
                title="No endpoints match these filters"
                description={
                  summary?.total === 0
                    ? 'Import an authorized OpenAPI document, sync stored gateway telemetry or register an endpoint manually to start the inventory.'
                    : 'Adjust the filters or clear the search to see more of the inventory.'
                }
                action={
                  canWrite ? (
                    <Button size="sm" onClick={() => setManualOpen(true)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Register endpoint
                    </Button>
                  ) : null
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Website</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead>Evidence</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Last observed</TableHead>
                      <TableHead className="w-8" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((endpoint) => (
                      <EndpointRow key={endpoint.id} endpoint={endpoint} />
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </DataState>
          {endpoints.data && endpoints.data.total > items.length ? (
            <p className="mt-3 text-[11px] text-muted-foreground">
              Showing {items.length} of {formatNumber(endpoints.data.total)} matching endpoints. Narrow
              the filters to review the rest.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <p className="text-[11px] leading-5 text-muted-foreground">
        {endpoints.data?.riskDisclaimer ??
          'Risk indicators are review recommendations derived from stored metadata, not confirmed vulnerabilities.'}
      </p>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Register an API endpoint</DialogTitle>
            <DialogDescription>
              Manual registration records the intended contract. It is labelled manual entry and is not
              presented as observed traffic. Do not include credentials, tokens or request bodies.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="manual-method">Method</Label>
              <Select
                value={manual.method}
                onValueChange={(value) => setManual((state) => ({ ...state, method: value }))}
              >
                <SelectTrigger id="manual-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HTTP_METHODS.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-version">Version</Label>
              <Input
                id="manual-version"
                value={manual.version}
                onChange={(event) => setManual((state) => ({ ...state, version: event.target.value }))}
                placeholder="Auto from path, e.g. v1"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="manual-path">Path</Label>
              <Input
                id="manual-path"
                value={manual.path}
                onChange={(event) => setManual((state) => ({ ...state, path: event.target.value }))}
                placeholder="/api/v1/customers/{id}"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="manual-name">Display name</Label>
              <Input
                id="manual-name"
                value={manual.name}
                onChange={(event) => setManual((state) => ({ ...state, name: event.target.value }))}
                placeholder="Read customer"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="manual-website">Website</Label>
              <Select
                value={manual.websiteId || 'NONE'}
                onValueChange={(value) =>
                  setManual((state) => ({ ...state, websiteId: value === 'NONE' ? '' : value }))
                }
              >
                <SelectTrigger id="manual-website">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Unassigned</SelectItem>
                  {(websites.data ?? []).map((website) => (
                    <SelectItem key={website.id} value={website.id}>
                      {website.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-query">Query parameter names</Label>
              <Input
                id="manual-query"
                value={manual.queryParameters}
                onChange={(event) =>
                  setManual((state) => ({ ...state, queryParameters: event.target.value }))
                }
                placeholder="page, limit"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-path-params">Path parameter names</Label>
              <Input
                id="manual-path-params"
                value={manual.pathParameters}
                onChange={(event) =>
                  setManual((state) => ({ ...state, pathParameters: event.target.value }))
                }
                placeholder="id"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-request-types">Request content types</Label>
              <Input
                id="manual-request-types"
                value={manual.requestContentTypes}
                onChange={(event) =>
                  setManual((state) => ({ ...state, requestContentTypes: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-response-types">Response content types</Label>
              <Input
                id="manual-response-types"
                value={manual.responseContentTypes}
                onChange={(event) =>
                  setManual((state) => ({ ...state, responseContentTypes: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-auth-scheme">Auth scheme (name only)</Label>
              <Input
                id="manual-auth-scheme"
                value={manual.authScheme}
                onChange={(event) =>
                  setManual((state) => ({ ...state, authScheme: event.target.value }))
                }
                placeholder="bearerAuth"
              />
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-6">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch
                  checked={manual.authRequired}
                  onCheckedChange={(checked) =>
                    setManual((state) => ({ ...state, authRequired: checked }))
                  }
                />
                Auth required
              </label>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch
                  checked={manual.deprecated}
                  onCheckedChange={(checked) =>
                    setManual((state) => ({ ...state, deprecated: checked }))
                  }
                />
                Deprecated
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleManualSubmit} disabled={saving}>
              {saving ? 'Registering…' : 'Register endpoint'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EndpointRow({ endpoint }: { endpoint: AttackSurfaceEndpoint }) {
  return (
    <TableRow>
      <TableCell>
        <Link
          to={`/api-security/attack-surface/${endpoint.id}`}
          className="group flex min-w-0 items-center gap-2"
        >
          <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
            {endpoint.method}
          </Badge>
          <span className="truncate font-mono text-xs text-slate-200 group-hover:text-white">
            {endpoint.path}
          </span>
        </Link>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{endpoint.name}</p>
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {endpoint.website?.name ?? 'Unassigned'}
      </TableCell>
      <TableCell className="font-mono text-xs text-muted-foreground">{endpoint.version}</TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={SOURCE_VARIANTS[endpoint.discoverySource]}>
            {sourceLabel(endpoint.discoverySource)}
          </Badge>
          <Badge variant={EVIDENCE_VARIANTS[endpoint.evidenceState]} className="text-[10px]">
            {EVIDENCE_LABELS[endpoint.evidenceState]}
          </Badge>
          <span className="text-[10px] text-muted-foreground">{endpoint.confidence}%</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant={STATUS_VARIANTS[endpoint.status]}>{statusLabel(endpoint.status)}</Badge>
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {endpoint.lastSeenAt ? formatDateTime(endpoint.lastSeenAt) : 'Never observed'}
      </TableCell>
      <TableCell>
        <Link
          to={`/api-security/attack-surface/${endpoint.id}`}
          aria-label={`Open ${endpoint.method} ${endpoint.path}`}
          className="text-muted-foreground hover:text-white"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </TableCell>
    </TableRow>
  );
}
