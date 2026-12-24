import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Braces,
  FileText,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Waypoints,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { SearchInput } from '@/components/common/SearchInput';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState } from '@/components/common/ErrorState';
import { SeverityBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import type { Severity } from '@/services/domain-types';
import { ApiError } from '@/services/api/client';
import {
  createApiReport,
  createApiRouteLimit,
  deleteApiRouteLimit,
  fetchApiEndpoint,
  fetchApiEndpoints,
  fetchApiFindings,
  fetchApiIncidents,
  fetchApiOverview,
  fetchApiPolicy,
  fetchApiReports,
  fetchApiRouteLimits,
  fetchApiSpecifications,
  importApiSpecification,
  updateApiFinding,
  updateApiPolicy,
  type ApiSecurityOverview,
  type ApiReportSummary,
  type LiveApiEndpoint,
  type LiveApiFinding,
  type LiveApiIncident,
  type LiveApiPolicy,
  type LiveApiReport,
  type LiveApiRouteLimit,
  type LiveApiSpecification,
} from '@/services/api/api-security';
import { formatNumber } from '@/lib/utils';
import { cn } from '@/lib/utils';

const methodTone: Record<string, string> = {
  GET: 'text-sky-300 border-sky-400/25 bg-sky-400/10',
  POST: 'text-emerald-300 border-emerald-400/25 bg-emerald-400/10',
  PUT: 'text-amber-300 border-amber-400/25 bg-amber-400/10',
  PATCH: 'text-violet-300 border-violet-400/25 bg-violet-400/10',
  DELETE: 'text-rose-300 border-rose-400/25 bg-rose-400/10',
};

const findingTypeLabel: Record<string, string> = {
  SCHEMA_VIOLATION: 'Schema violation',
  AUTH_ANOMALY: 'Authentication anomaly',
  EXCESSIVE_REQUESTS: 'Excessive requests',
  API_KEY_ABUSE: 'API key abuse',
  SENSITIVE_ENDPOINT: 'Sensitive endpoint',
  VERSION_DRIFT: 'Version drift',
  UNUSUAL_RESPONSE: 'Unusual response pattern',
};

const statusTone: Record<string, string> = {
  OPEN: 'text-rose-300 border-rose-400/30 bg-rose-400/10',
  ACKNOWLEDGED: 'text-amber-300 border-amber-400/30 bg-amber-400/10',
  RESOLVED: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10',
  FALSE_POSITIVE: 'text-slate-300 border-border bg-muted/40',
  OBSERVED: 'text-sky-300 border-sky-400/30 bg-sky-400/10',
};

function severityKey(value: string): Severity {
  const key = value.toLowerCase();
  return (['info', 'low', 'medium', 'high', 'critical'].includes(key) ? key : 'info') as Severity;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

interface WorkspaceState {
  overview: ApiSecurityOverview | null;
  endpoints: LiveApiEndpoint[];
  findings: LiveApiFinding[];
  policy: LiveApiPolicy | null;
  limits: LiveApiRouteLimit[];
  incidents: LiveApiIncident[];
  reports: LiveApiReport[];
  specifications: LiveApiSpecification[];
  loading: boolean;
  error: string | null;
}

function emptyState(): WorkspaceState {
  return {
    overview: null,
    endpoints: [],
    findings: [],
    policy: null,
    limits: [],
    incidents: [],
    reports: [],
    specifications: [],
    loading: true,
    error: null,
  };
}

export function ApiSecurityPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();
  const canRead = can('api_security:read');
  const canWrite = can('api_security:write');

  const [state, setState] = useState<WorkspaceState>(emptyState);
  const [tab, setTab] = useState('inventory');
  const [search, setSearch] = useState('');
  const [details, setDetails] = useState<{
    endpoint: LiveApiEndpoint;
    findings: LiveApiFinding[];
    recentEvents: ApiSecurityOverview['recentEvents'];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [policyDraft, setPolicyDraft] = useState<LiveApiPolicy | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importForm, setImportForm] = useState({ name: '', version: '1.0.0', document: '' });
  const [importing, setImporting] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [limitForm, setLimitForm] = useState({
    method: '*',
    pathPattern: '',
    threshold: 100,
    windowSeconds: 60,
    action: 'BLOCK' as 'LOG' | 'CHALLENGE' | 'BLOCK',
    keySource: 'IP' as 'IP' | 'API_KEY' | 'ROUTE',
  });
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ name: '', format: 'JSON' as 'PDF' | 'CSV' | 'JSON' });
  const [reportSummary, setReportSummary] = useState<ApiReportSummary | null>(null);
  const [creatingReport, setCreatingReport] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!organizationId) {
        setState({ ...emptyState(), loading: false });
        return;
      }
      setState((current) => ({ ...current, loading: true, error: null }));
      try {
        const [
          overview,
          endpoints,
          findings,
          policy,
          limits,
          incidents,
          reports,
          specifications,
        ] = await Promise.all([
          fetchApiOverview(organizationId, signal),
          fetchApiEndpoints(organizationId, signal),
          fetchApiFindings(organizationId, signal),
          fetchApiPolicy(organizationId, signal),
          fetchApiRouteLimits(organizationId, signal),
          fetchApiIncidents(organizationId, signal),
          fetchApiReports(organizationId, signal),
          fetchApiSpecifications(organizationId, signal),
        ]);
        setState({
          overview,
          endpoints: endpoints.items,
          findings: findings.items,
          policy,
          limits: limits.items,
          incidents: incidents.items,
          reports: reports.items,
          specifications: specifications.items,
          loading: false,
          error: null,
        });
        setPolicyDraft(policy);
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setState({
          ...emptyState(),
          loading: false,
          error:
            failure instanceof ApiError
              ? failure.message
              : 'The API security module could not be loaded.',
        });
      }
    },
    [organizationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const endpoints = state.endpoints;
  const overview = state.overview;

  const filteredEndpoints = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return endpoints;
    return endpoints.filter(
      (endpoint) =>
        endpoint.path.toLowerCase().includes(term) ||
        endpoint.method.toLowerCase().includes(term) ||
        endpoint.version.toLowerCase().includes(term),
    );
  }, [endpoints, search]);

  const stats = useMemo(() => {
    const total = endpoints.length;
    const sensitive = state.endpoints.filter((endpoint) => endpoint.sensitive).length;
    const schemaIssues = state.endpoints.filter(
      (endpoint) => endpoint.schemaStatus === 'INVALID',
    ).length;
    return {
      total,
      sensitive,
      schemaIssues,
      openFindings: overview?.findings.open ?? 0,
      limits: overview?.routeLimits.total ?? state.limits.length,
    };
  }, [endpoints, overview, state.endpoints, state.limits]);

  const openDetails = async (endpoint: LiveApiEndpoint) => {
    if (!organizationId) return;
    setDetailLoading(true);
    setDetails({ endpoint, findings: [], recentEvents: [] });
    try {
      setDetails(await fetchApiEndpoint(organizationId, endpoint.id));
    } catch (failure) {
      toast.error('Endpoint details could not be loaded', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
      setDetails(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const savePolicy = async () => {
    if (!organizationId || !policyDraft) return;
    setSavingPolicy(true);
    try {
      const updated = await updateApiPolicy(organizationId, {
        enabled: policyDraft.enabled,
        mode: policyDraft.mode,
        schemaValidation: policyDraft.schemaValidation,
        schemaAction: policyDraft.schemaAction,
        authAnomaly: policyDraft.authAnomaly,
        authThreshold: policyDraft.authThreshold,
        authWindowSeconds: policyDraft.authWindowSeconds,
        authAction: policyDraft.authAction,
        excessiveRequests: policyDraft.excessiveRequests,
        excessiveThreshold: policyDraft.excessiveThreshold,
        excessiveWindowSeconds: policyDraft.excessiveWindowSeconds,
        excessiveAction: policyDraft.excessiveAction,
        apiKeyAbuse: policyDraft.apiKeyAbuse,
        apiKeyThreshold: policyDraft.apiKeyThreshold,
        apiKeyWindowSeconds: policyDraft.apiKeyWindowSeconds,
        apiKeyMaxRoutes: policyDraft.apiKeyMaxRoutes,
        apiKeyAction: policyDraft.apiKeyAction,
        sensitiveMonitoring: policyDraft.sensitiveMonitoring,
        sensitiveAction: policyDraft.sensitiveAction,
        versionMonitoring: policyDraft.versionMonitoring,
        versionAction: policyDraft.versionAction,
        responsePatterns: policyDraft.responsePatterns,
        responseErrorRate: policyDraft.responseErrorRate,
        responseMinRequests: policyDraft.responseMinRequests,
        responseWindowSeconds: policyDraft.responseWindowSeconds,
        bodyInspectionEnabled: policyDraft.bodyInspectionEnabled,
        maxBodyBytes: policyDraft.maxBodyBytes,
      });
      setPolicyDraft(updated);
      toast.success('API policy saved', {
        description: 'The gateway receives it through the next published snapshot.',
      });
      void load();
    } catch (failure) {
      toast.error('API policy could not be saved', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleFindingStatus = async (finding: LiveApiFinding, status: LiveApiFinding['status']) => {
    if (!organizationId) return;
    try {
      await updateApiFinding(organizationId, finding.id, { status });
      toast.success('Finding updated', { description: `${finding.title} is now ${status.toLowerCase()}.` });
      void load();
    } catch (failure) {
      toast.error('Finding could not be updated', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    }
  };

  const handleImport = async () => {
    if (!organizationId) return;
    if (!importForm.name.trim() || !importForm.document.trim()) {
      toast.error('Name and OpenAPI document are required');
      return;
    }
    setImporting(true);
    try {
      const result = await importApiSpecification(organizationId, {
        name: importForm.name.trim(),
        version: importForm.version.trim() || '1.0.0',
        document: importForm.document,
      });
      toast.success('OpenAPI document imported', {
        description: `${result.endpointCount} endpoints added to the inventory.`,
      });
      setImportOpen(false);
      setImportForm({ name: '', version: '1.0.0', document: '' });
      void load();
    } catch (failure) {
      toast.error('Import failed', {
        description: failure instanceof ApiError ? failure.message : 'Check the document and try again.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleCreateLimit = async () => {
    if (!organizationId) return;
    if (!limitForm.pathPattern.trim().startsWith('/') && limitForm.pathPattern.trim() !== '*') {
      toast.error('Path pattern must start with “/”');
      return;
    }
    try {
      await createApiRouteLimit(organizationId, {
        method: limitForm.method,
        pathPattern: limitForm.pathPattern.trim(),
        threshold: limitForm.threshold,
        windowSeconds: limitForm.windowSeconds,
        action: limitForm.action,
        keySource: limitForm.keySource,
        priority: 100,
      });
      toast.success('Route limit created');
      setLimitOpen(false);
      setLimitForm({
        method: '*',
        pathPattern: '',
        threshold: 100,
        windowSeconds: 60,
        action: 'BLOCK',
        keySource: 'IP',
      });
      void load();
    } catch (failure) {
      toast.error('Route limit could not be created', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    }
  };

  const handleDeleteLimit = async (limit: LiveApiRouteLimit) => {
    if (!organizationId) return;
    try {
      await deleteApiRouteLimit(organizationId, limit.id);
      toast.success('Route limit deleted');
      void load();
    } catch (failure) {
      toast.error('Route limit could not be deleted', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    }
  };

  const handleCreateReport = async () => {
    if (!organizationId) return;
    const end = new Date();
    const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    setCreatingReport(true);
    try {
      const result = await createApiReport(organizationId, {
        name: reportForm.name.trim() || `API security report ${end.toISOString().slice(0, 10)}`,
        format: reportForm.format,
        rangeStart: start.toISOString(),
        rangeEnd: end.toISOString(),
      });
      setReportSummary(result.summary);
      toast.success('Report generated', {
        description: 'The report row and cached summary were stored in the control plane.',
      });
      setReportOpen(false);
      void load();
    } catch (failure) {
      toast.error('Report could not be generated', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    } finally {
      setCreatingReport(false);
    }
  };

  if (permissionsLoading) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="API Security"
          description="API inventory, schema validation and abuse findings for this organization."
        />
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Checking your access to API security…</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="API Security"
          description="API inventory, schema validation and abuse findings for this organization."
        />
        <Card>
          <CardContent className="p-4">
            {permissionsError ? (
              <ErrorState
                compact
                title="Access could not be verified"
                description={permissionsError}
                onRetry={refreshPermissions}
              />
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="API security hidden for your role"
                description="Reading API security data requires the api_security:read permission."
              />
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="API Security"
          description="API inventory, schema validation and abuse findings for this organization."
        />
        <ErrorState
          title="API security could not be loaded"
          description={state.error}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="API Security"
        description="Tenant-scoped API inventory, schema validation, per-route limits and abuse findings. Decisions run in the gateway from the cached policy snapshot."
        actions={
          <>
            <Badge variant="info">Live tenant data</Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
              disabled={!canWrite}
              title={canWrite ? undefined : 'Requires the api_security:write permission'}
            >
              <Braces className="h-4 w-4" />
              Import OpenAPI
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load()}
              disabled={state.loading}
            >
              <RefreshCw className={state.loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
              Refresh
            </Button>
          </>
        }
      />

      <p className="rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2 text-[11px] leading-5 text-sky-100/90">
        Request bodies are inspected in memory only for documented, non-sensitive routes and are never
        stored. Findings contain bounded metadata such as route, method, status and schema field names —
        never API keys or payload values.
      </p>

      <DataState
        loading={state.loading && !state.overview}
        error={state.error}
        onRetry={() => void load()}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="API endpoints" value={String(stats.total)} icon={Waypoints} tone="violet" hint="Documented operations in the inventory" />
          <StatCard label="Sensitive endpoints" value={String(stats.sensitive)} icon={KeyRound} tone="amber" hint="Auth, token, billing and admin routes" />
          <StatCard label="Open findings" value={String(stats.openFindings)} icon={ShieldAlert} tone={stats.openFindings > 0 ? 'rose' : 'emerald'} hint="Open or acknowledged API findings" />
          <StatCard label="Route limits" value={String(stats.limits)} icon={ShieldCheck} tone="sky" hint="Per-route budgets enforced by the gateway" />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="inventory">Inventory</TabsTrigger>
            <TabsTrigger value="findings">Findings</TabsTrigger>
            <TabsTrigger value="policy">Policy</TabsTrigger>
            <TabsTrigger value="limits">Route limits</TabsTrigger>
            <TabsTrigger value="incidents">Incidents</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="inventory">
            <Card>
              <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">API inventory</p>
                  <p className="text-[11px] text-muted-foreground">
                    {filteredEndpoints.length} endpoints · {state.specifications.length} imported specifications
                  </p>
                </div>
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search path, method or version…"
                  className="w-full sm:w-72"
                />
              </div>
              {filteredEndpoints.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={Waypoints}
                    title={endpoints.length === 0 ? 'No API endpoints yet' : 'No endpoints match this search'}
                    description={
                      endpoints.length === 0
                        ? 'Import an OpenAPI document to populate the API inventory.'
                        : 'Try a different path, method or version.'
                    }
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Version</TableHead>
                      <TableHead className="text-center">Auth</TableHead>
                      <TableHead className="text-center">Sensitive</TableHead>
                      <TableHead className="text-center">Schema</TableHead>
                      <TableHead className="text-right">Open findings</TableHead>
                      <TableHead className="text-right">Last status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEndpoints.map((endpoint) => (
                      <TableRow
                        key={endpoint.id}
                        className="cursor-pointer"
                        onClick={() => void openDetails(endpoint)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'inline-flex w-14 justify-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                                methodTone[endpoint.method] ?? 'border-border bg-muted/40 text-slate-300',
                              )}
                            >
                              {endpoint.method}
                            </span>
                            <span className="font-mono text-xs text-slate-200">{endpoint.path}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{endpoint.version}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={endpoint.authRequired ? 'default' : 'warning'}>
                            {endpoint.authRequired ? 'Required' : 'Open'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          {endpoint.sensitive ? <Badge variant="warning">Sensitive</Badge> : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant={
                              endpoint.schemaStatus === 'VALID'
                                ? 'default'
                                : endpoint.schemaStatus === 'INVALID'
                                  ? 'destructive'
                                  : 'muted'
                            }
                          >
                            {endpoint.schemaStatus.toLowerCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">
                          {formatNumber(endpoint.openFindings ?? 0)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">
                          {endpoint.lastStatus ?? '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>

            {state.specifications.length > 0 ? (
              <Card className="mt-4">
                <CardHeader>
                  <CardTitle>Imported specifications</CardTitle>
                  <CardDescription>OpenAPI documents stored in the control plane. Only schema shape is published to the gateway.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {state.specifications.map((specification) => (
                    <div key={specification.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                      <div>
                        <p className="text-xs font-medium text-slate-200">{specification.name}</p>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          v{specification.version} · {specification.endpointCount} endpoints · {specification.contentHash.slice(0, 12)}
                        </p>
                      </div>
                      <Badge variant="muted">simulated import</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </TabsContent>

          <TabsContent value="findings">
            <Card>
              <CardHeader>
                <CardTitle>Security findings</CardTitle>
                <CardDescription>Findings raised by API schema, authentication and abuse controls. Evidence is metadata only.</CardDescription>
              </CardHeader>
              {state.findings.length === 0 ? (
                <CardContent>
                  <EmptyState compact icon={ShieldCheck} title="No API findings" description="The gateway has not recorded any API security findings for this organization." />
                </CardContent>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Finding</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Occurrences</TableHead>
                      <TableHead>Last seen</TableHead>
                      <TableHead className="text-right">Triage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.findings.map((finding) => (
                      <TableRow key={finding.id}>
                        <TableCell>
                          <p className="text-xs font-medium text-slate-200">{finding.title}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {findingTypeLabel[finding.type] ?? finding.type}
                            {finding.endpoint ? ` · ${finding.endpoint.method} ${finding.endpoint.path}` : ''}
                          </p>
                        </TableCell>
                        <TableCell>
                          <SeverityBadge severity={severityKey(finding.severity)} />
                        </TableCell>
                        <TableCell>
                          <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-medium', statusTone[finding.status] ?? '')}>
                            {finding.status.replace('_', ' ').toLowerCase()}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-slate-300">{finding.occurrenceCount}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(finding.lastSeenAt)}</TableCell>
                        <TableCell className="text-right">
                          <Select
                            value={finding.status}
                            disabled={!canWrite}
                            onValueChange={(value) => void handleFindingStatus(finding, value as LiveApiFinding['status'])}
                          >
                            <SelectTrigger className="ml-auto h-7 w-36 text-[11px]" aria-label={`Set status for ${finding.title}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'FALSE_POSITIVE'] as const).map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status.replace('_', ' ').toLowerCase()}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="policy">
            <Card>
              <CardHeader>
                <CardTitle>API policy</CardTitle>
                <CardDescription>Organization-wide API controls. In monitor mode the gateway records findings but does not block.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {!policyDraft ? (
                  <EmptyState compact icon={ShieldCheck} title="Live policy needs the control API" description="The policy stays read-only until the control API is connected." />
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-xs text-slate-300">
                        <Switch
                          checked={policyDraft.enabled}
                          disabled={!canWrite}
                          onCheckedChange={(checked) => setPolicyDraft({ ...policyDraft, enabled: checked })}
                          aria-label="Enable API security"
                        />
                        API security enabled
                      </label>
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span>Mode</span>
                        <Select
                          value={policyDraft.mode}
                          disabled={!canWrite}
                          onValueChange={(value) => setPolicyDraft({ ...policyDraft, mode: value as LiveApiPolicy['mode'] })}
                        >
                          <SelectTrigger className="h-8 w-32 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="MONITOR">Monitor</SelectItem>
                            <SelectItem value="ENFORCE">Enforce</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-300">
                        <Switch
                          checked={policyDraft.bodyInspectionEnabled}
                          disabled={!canWrite}
                          onCheckedChange={(checked) =>
                            setPolicyDraft({ ...policyDraft, bodyInspectionEnabled: checked })
                          }
                          aria-label="Enable body inspection"
                        />
                        Inspect documented JSON bodies
                      </label>
                    </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      {(
                        [
                          {
                            key: 'schemaValidation',
                            title: 'Schema validation',
                            description: 'Validate top-level JSON shape for documented, non-sensitive routes.',
                          },
                          {
                            key: 'authAnomaly',
                            title: 'Authentication anomaly',
                            description: 'Detect repeated unauthenticated requests to protected routes.',
                          },
                          {
                            key: 'excessiveRequests',
                            title: 'Excessive API requests',
                            description: 'Detect high-volume request patterns across API routes.',
                          },
                          {
                            key: 'apiKeyAbuse',
                            title: 'API key abuse',
                            description: 'Detect one API key spreading across many routes.',
                          },
                          {
                            key: 'sensitiveMonitoring',
                            title: 'Sensitive endpoint monitoring',
                            description: 'Raise findings when sensitive routes are accessed.',
                          },
                          {
                            key: 'versionMonitoring',
                            title: 'Version monitoring',
                            description: 'Detect requests for undocumented API versions.',
                          },
                          {
                            key: 'responsePatterns',
                            title: 'Unusual response patterns',
                            description: 'Observe error-rate spikes after the response completes.',
                          },
                        ] as const
                      ).map((control) => (
                        <div key={control.key} className="rounded-lg border border-border/60 bg-muted/20 p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-medium text-slate-200">{control.title}</p>
                              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{control.description}</p>
                            </div>
                            <Switch
                              checked={Boolean(policyDraft[control.key])}
                              disabled={!canWrite}
                              onCheckedChange={(checked) =>
                                setPolicyDraft({ ...policyDraft, [control.key]: checked })
                              }
                              aria-label={control.title}
                            />
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                              Action
                              <Select
                                value={actionFor(policyDraft, control.key)}
                                disabled={!canWrite}
                                onValueChange={(value) =>
                                  setPolicyDraft({
                                    ...policyDraft,
                                    [actionKeyFor(control.key)]: value as LiveApiPolicy['schemaAction'],
                                  })
                                }
                              >
                                <SelectTrigger className="h-7 w-28 text-[11px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="LOG">Log</SelectItem>
                                  <SelectItem value="CHALLENGE">Challenge</SelectItem>
                                  <SelectItem value="BLOCK">Block</SelectItem>
                                </SelectContent>
                              </Select>
                            </span>
                            {control.key === 'authAnomaly' ? (
                              <NumberField
                                disabled={!canWrite}
                                label="Threshold / window"
                                value={policyDraft.authThreshold}
                                window={policyDraft.authWindowSeconds}
                                onValue={(value) => setPolicyDraft({ ...policyDraft, authThreshold: value })}
                                onWindow={(value) => setPolicyDraft({ ...policyDraft, authWindowSeconds: value })}
                              />
                            ) : null}
                            {control.key === 'excessiveRequests' ? (
                              <NumberField
                                disabled={!canWrite}
                                label="Threshold / window"
                                value={policyDraft.excessiveThreshold}
                                window={policyDraft.excessiveWindowSeconds}
                                onValue={(value) => setPolicyDraft({ ...policyDraft, excessiveThreshold: value })}
                                onWindow={(value) => setPolicyDraft({ ...policyDraft, excessiveWindowSeconds: value })}
                              />
                            ) : null}
                            {control.key === 'apiKeyAbuse' ? (
                              <NumberField
                                disabled={!canWrite}
                                label="Threshold / window"
                                value={policyDraft.apiKeyThreshold}
                                window={policyDraft.apiKeyWindowSeconds}
                                onValue={(value) => setPolicyDraft({ ...policyDraft, apiKeyThreshold: value })}
                                onWindow={(value) => setPolicyDraft({ ...policyDraft, apiKeyWindowSeconds: value })}
                              />
                            ) : null}
                            {control.key === 'responsePatterns' ? (
                              <NumberField
                                disabled={!canWrite}
                                label="Error % / min requests"
                                value={policyDraft.responseErrorRate}
                                window={policyDraft.responseMinRequests}
                                onValue={(value) => setPolicyDraft({ ...policyDraft, responseErrorRate: value })}
                                onWindow={(value) => setPolicyDraft({ ...policyDraft, responseMinRequests: value })}
                              />
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end">
                      <Button onClick={() => void savePolicy()} disabled={!canWrite || savingPolicy}>
                        {savingPolicy ? 'Saving…' : 'Save policy'}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="limits">
            <Card>
              <div className="flex items-center justify-between border-b border-border/60 p-4">
                <div>
                  <p className="text-sm font-semibold text-white">Per-route limits</p>
                  <p className="text-[11px] text-muted-foreground">API-specific budgets layered on top of generic rate limits.</p>
                </div>
                <Button size="sm" onClick={() => setLimitOpen(true)} disabled={!canWrite}>
                  <Plus className="h-4 w-4" />
                  Add limit
                </Button>
              </div>
              {state.limits.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    icon={ShieldCheck}
                    title="No route limits"
                    description="Add a per-route budget to protect expensive API routes."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Route</TableHead>
                      <TableHead className="text-right">Threshold</TableHead>
                      <TableHead className="text-right">Window</TableHead>
                      <TableHead>Key</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead className="text-center">Enabled</TableHead>
                      <TableHead className="text-right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.limits.map((limit) => (
                      <TableRow key={limit.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-muted-foreground">{limit.method}</span>
                            <span className="font-mono text-xs text-slate-200">{limit.pathPattern}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">{limit.threshold}</TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">{limit.windowSeconds}s</TableCell>
                        <TableCell className="font-mono text-[10px] text-muted-foreground">{limit.keySource}</TableCell>
                        <TableCell>
                          <Badge variant={limit.action === 'BLOCK' ? 'destructive' : limit.action === 'CHALLENGE' ? 'warning' : 'info'}>
                            {limit.action.toLowerCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch checked={limit.enabled} disabled aria-label={`Enabled for ${limit.pathPattern}`} className="mx-auto" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!canWrite}
                            onClick={() => void handleDeleteLimit(limit)}
                            aria-label={`Delete limit for ${limit.pathPattern}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="incidents">
            <Card>
              <CardHeader>
                <CardTitle>API incident history</CardTitle>
                <CardDescription>Persisted findings plus recent API security events. Observed events are not persisted as findings.</CardDescription>
              </CardHeader>
              {state.incidents.length === 0 ? (
                <CardContent>
                  <EmptyState compact icon={ShieldCheck} title="No API incidents" description="No API findings or API security events have been recorded." />
                </CardContent>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Incident</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead className="text-right">Occurrences</TableHead>
                      <TableHead className="text-right">Last seen</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.incidents.map((incident) => (
                      <TableRow key={`${incident.source}-${incident.id}`}>
                        <TableCell>
                          <p className="text-xs font-medium text-slate-200">{incident.title}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {incident.type ? findingTypeLabel[incident.type] ?? incident.type : 'API security event'} · {incident.description}
                          </p>
                        </TableCell>
                        <TableCell>
                          <SeverityBadge severity={severityKey(incident.severity)} />
                        </TableCell>
                        <TableCell>
                          <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-medium', statusTone[incident.status] ?? '')}>
                            {incident.status.replace('_', ' ').toLowerCase()}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{incident.source}</TableCell>
                        <TableCell className="text-right font-mono text-xs text-slate-300">{incident.occurrenceCount}</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">{formatDate(incident.timestamp)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="reports">
            <Card>
              <div className="flex items-center justify-between border-b border-border/60 p-4">
                <div>
                  <p className="text-sm font-semibold text-white">API security reports</p>
                  <p className="text-[11px] text-muted-foreground">Summaries are computed from control-plane findings and events in the selected range.</p>
                </div>
                <Button size="sm" onClick={() => setReportOpen(true)} disabled={!canWrite}>
                  <Plus className="h-4 w-4" />
                  New report
                </Button>
              </div>
              {reportSummary ? (
                <div className="border-b border-border/60 bg-muted/10 p-4 text-[11px] text-muted-foreground">
                  Latest summary: {reportSummary.endpoints} endpoints · {reportSummary.findings.total} findings ({reportSummary.findings.open} open) ·{' '}
                  {reportSummary.events.total} events ({reportSummary.events.blocked} blocked)
                </div>
              ) : null}
              {state.reports.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    icon={FileText}
                    title="No reports"
                    description="Generate a report to snapshot the current API security posture."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report</TableHead>
                      <TableHead>Format</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Range</TableHead>
                      <TableHead className="text-right">Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.reports.map((report) => (
                      <TableRow key={report.id}>
                        <TableCell className="text-xs text-slate-200">{report.name}</TableCell>
                        <TableCell>
                          <Badge variant="muted">{report.format}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{report.status.toLowerCase()}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(report.rangeStart)} → {formatDate(report.rangeEnd)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">{formatDate(report.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </DataState>

      {!canWrite ? (
        <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-5 text-amber-200/90">
          Your role can read API security data but not change it. Policy edits, imports, route
          limits, finding triage and report generation require the api_security:write permission.
        </p>
      ) : null}

      <p className="text-center text-[10px] text-muted-foreground">
        API decisions run in the gateway from the last known-good policy snapshot. This page shows
        control-plane inventory, policy and findings; no values are fabricated.
      </p>

      {/* endpoint details */}
      <Dialog open={Boolean(details)} onOpenChange={(open) => (open ? undefined : setDetails(null))}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm">
              {details?.endpoint.method} {details?.endpoint.path}
            </DialogTitle>
            <DialogDescription>
              {details?.endpoint.name || 'API endpoint'} · version {details?.endpoint.version}
            </DialogDescription>
          </DialogHeader>
          {detailLoading ? (
            <p className="text-xs text-muted-foreground">Loading endpoint details…</p>
          ) : details ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant={details.endpoint.authRequired ? 'default' : 'warning'}>
                  auth {details.endpoint.authRequired ? 'required' : 'not required'}
                </Badge>
                {details.endpoint.sensitive ? <Badge variant="warning">sensitive</Badge> : null}
                <Badge variant={details.endpoint.schemaStatus === 'VALID' ? 'info' : 'muted'}>
                  schema {details.endpoint.schemaStatus.toLowerCase()}
                </Badge>
                <Badge variant="muted">{details.endpoint.requestCount} requests</Badge>
                <Badge variant={details.endpoint.errorCount > 0 ? 'destructive' : 'muted'}>
                  {details.endpoint.errorCount} errors
                </Badge>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Recent findings</p>
                {details.findings.length === 0 ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">No findings recorded for this endpoint.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {details.findings.slice(0, 8).map((finding) => (
                      <li key={finding.id} className="flex items-center justify-between gap-2 rounded border border-border/60 bg-muted/20 px-2 py-1.5 text-[11px]">
                        <span className="text-slate-200">{finding.title}</span>
                        <span className="font-mono text-muted-foreground">{finding.occurrenceCount}×</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Recent API events</p>
                {details.recentEvents.length === 0 ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">No recent API security events for this route.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {details.recentEvents.slice(0, 8).map((event) => (
                      <li key={event.id} className="flex items-center justify-between gap-2 rounded border border-border/60 bg-muted/20 px-2 py-1.5 text-[11px]">
                        <span className="font-mono text-slate-200">{event.ruleId}</span>
                        <span className="text-muted-foreground">
                          {event.action} · {formatDate(event.occurredAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetails(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* OpenAPI import */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import OpenAPI specification</DialogTitle>
            <DialogDescription>
              Paste an OpenAPI 3.x (or Swagger 2.0) JSON document. Only bounded field descriptors are
              retained; examples and default values are ignored.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="spec-name">Name</Label>
                <Input
                  id="spec-name"
                  value={importForm.name}
                  onChange={(event) => setImportForm({ ...importForm, name: event.target.value })}
                  placeholder="Customer API"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="spec-version">Document version</Label>
                <Input
                  id="spec-version"
                  value={importForm.version}
                  onChange={(event) => setImportForm({ ...importForm, version: event.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="spec-document">OpenAPI JSON</Label>
              <Textarea
                id="spec-document"
                value={importForm.document}
                onChange={(event) => setImportForm({ ...importForm, document: event.target.value })}
                placeholder='{"openapi":"3.0.0","info":{"title":"Example","version":"1.0.0"},"paths":{}}'
                className="min-h-52 font-mono text-[11px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleImport()} disabled={importing}>
              {importing ? 'Importing…' : 'Import'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* route limit */}
      <Dialog open={limitOpen} onOpenChange={setLimitOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add route limit</DialogTitle>
            <DialogDescription>
              Create a per-route budget. The gateway enforces it from the next published snapshot.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="limit-method">Method</Label>
              <Select value={limitForm.method} onValueChange={(value) => setLimitForm({ ...limitForm, method: value })}>
                <SelectTrigger id="limit-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['*', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="limit-pattern">Path pattern</Label>
              <Input
                id="limit-pattern"
                value={limitForm.pathPattern}
                onChange={(event) => setLimitForm({ ...limitForm, pathPattern: event.target.value })}
                placeholder="/api/v1/*"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="limit-threshold">Threshold</Label>
              <Input
                id="limit-threshold"
                type="number"
                min={1}
                value={limitForm.threshold}
                onChange={(event) =>
                  setLimitForm({ ...limitForm, threshold: Math.max(1, Number(event.target.value) || 1) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="limit-window">Window (seconds)</Label>
              <Input
                id="limit-window"
                type="number"
                min={1}
                value={limitForm.windowSeconds}
                onChange={(event) =>
                  setLimitForm({ ...limitForm, windowSeconds: Math.max(1, Number(event.target.value) || 1) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="limit-action">Action</Label>
              <Select
                value={limitForm.action}
                onValueChange={(value) => setLimitForm({ ...limitForm, action: value as typeof limitForm.action })}
              >
                <SelectTrigger id="limit-action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOG">Log</SelectItem>
                  <SelectItem value="CHALLENGE">Challenge</SelectItem>
                  <SelectItem value="BLOCK">Block</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="limit-key">Key source</Label>
              <Select
                value={limitForm.keySource}
                onValueChange={(value) => setLimitForm({ ...limitForm, keySource: value as typeof limitForm.keySource })}
              >
                <SelectTrigger id="limit-key">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IP">IP</SelectItem>
                  <SelectItem value="API_KEY">API key</SelectItem>
                  <SelectItem value="ROUTE">Route</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLimitOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleCreateLimit()}>Add limit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* report */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New API security report</DialogTitle>
            <DialogDescription>
              Generate a summary for the last seven days from persisted findings and events.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="report-name">Name</Label>
              <Input
                id="report-name"
                value={reportForm.name}
                onChange={(event) => setReportForm({ ...reportForm, name: event.target.value })}
                placeholder="Weekly API security"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-format">Format</Label>
              <Select
                value={reportForm.format}
                onValueChange={(value) => setReportForm({ ...reportForm, format: value as typeof reportForm.format })}
              >
                <SelectTrigger id="report-format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="JSON">JSON</SelectItem>
                  <SelectItem value="CSV">CSV</SelectItem>
                  <SelectItem value="PDF">PDF</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleCreateReport()} disabled={creatingReport}>
              {creatingReport ? 'Generating…' : 'Generate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function actionKeyFor(key: string): keyof LiveApiPolicy {
  switch (key) {
    case 'authAnomaly':
      return 'authAction';
    case 'excessiveRequests':
      return 'excessiveAction';
    case 'apiKeyAbuse':
      return 'apiKeyAction';
    case 'sensitiveMonitoring':
      return 'sensitiveAction';
    case 'versionMonitoring':
      return 'versionAction';
    default:
      return 'schemaAction';
  }
}

function actionFor(policy: LiveApiPolicy, key: string): string {
  const value = policy[actionKeyFor(key)];
  return typeof value === 'string' ? value : 'LOG';
}

function NumberField({
  label,
  value,
  window,
  disabled,
  onValue,
  onWindow,
}: {
  label: string;
  value: number;
  window: number;
  disabled?: boolean;
  onValue: (value: number) => void;
  onWindow: (value: number) => void;
}) {
  return (
    <span className="flex items-center gap-1.5">
      {label}
      <Input
        type="number"
        min={1}
        value={value}
        disabled={disabled}
        onChange={(event) => onValue(Math.max(1, Number(event.target.value) || 1))}
        className="h-7 w-20 text-[11px]"
        aria-label={`${label} value`}
      />
      <Input
        type="number"
        min={1}
        value={window}
        disabled={disabled}
        onChange={(event) => onWindow(Math.max(1, Number(event.target.value) || 1))}
        className="h-7 w-20 text-[11px]"
        aria-label={`${label} window`}
      />
    </span>
  );
}
