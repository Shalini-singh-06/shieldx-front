import { useMemo, useState } from 'react';
import {
  Download,
  FileBarChart,
  FileJson,
  FileSpreadsheet,
  FileText,
  Plus,
  ScrollText,
  ShieldAlert,
  ShieldQuestion,
  Siren,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EnvironmentBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import { fetchLiveEvents } from '@/services/api/events';
import { fetchIncidents } from '@/services/api/incidents';
import { fetchAuditLogs } from '@/services/api/audit';
import {
  createSecurityReport,
  deleteSecurityReport,
  downloadSecurityReport,
  fetchSecurityReports,
  type ApiSecurityReport,
  type ReportFormat,
  type ReportScope,
} from '@/services/api/security';
import {
  ENVIRONMENT_OPTIONS,
  environmentLabel,
  fetchWebsites,
  type ApiEnvironment,
  type ApiWebsite,
} from '@/services/api/websites';
import { downloadBlob, downloadFile, formatDate, formatDateTime, toCsv } from '@/lib/utils';

interface ExportKind {
  key: string;
  title: string;
  description: string;
  icon: typeof ScrollText;
  permission: string;
  rows: number;
}

const SCOPE_OPTIONS: Array<{ value: ReportScope; label: string }> = [
  { value: 'ORGANIZATION', label: 'Whole organization' },
  { value: 'WEBSITE', label: 'Single website' },
  { value: 'ENVIRONMENT', label: 'Single environment' },
];

const FORMAT_OPTIONS: Array<{ value: ReportFormat; label: string }> = [
  { value: 'CSV', label: 'CSV' },
  { value: 'PDF', label: 'PDF' },
  { value: 'JSON', label: 'JSON' },
];

function formatBadge(format: ReportFormat) {
  return <Badge variant="muted">{format}</Badge>;
}

export function ReportsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();

  const canEvents = can('security_event:read');
  const canIncidents = can('incident:read');
  const canAudit = can('audit:read');
  const canReports = can('report:read');
  const canWriteReports = can('report:write');

  // ------------------------------------------------------- live export source
  const events = useApiResource(
    organizationId && canEvents ? `${organizationId}:reports:events` : null,
    (signal) => fetchLiveEvents(organizationId as string, { limit: 1 }, signal),
  );
  const incidents = useApiResource(
    organizationId && canIncidents ? `${organizationId}:reports:incidents` : null,
    (signal) => fetchIncidents(organizationId as string, { limit: 1 }, signal),
  );
  const audit = useApiResource(
    organizationId && canAudit ? `${organizationId}:reports:audit` : null,
    (signal) => fetchAuditLogs(organizationId as string, { limit: 1 }, signal),
  );

  // ------------------------------------------------------- stored reports
  const reports = useApiResource(
    organizationId && canReports ? `${organizationId}:security-reports` : null,
    (signal) => fetchSecurityReports(organizationId as string, { limit: 100 }, signal),
  );
  const websites = useApiResource(
    organizationId && canReports ? `${organizationId}:report-websites` : null,
    (signal) => fetchWebsites(organizationId as string, { limit: 200 }, signal),
  );

  const [busy, setBusy] = useState<string | null>(null);

  const exports: ExportKind[] = useMemo(
    () => [
      {
        key: 'events',
        title: 'Security events',
        description: 'Request-level events stored by the event pipeline.',
        icon: ScrollText,
        permission: 'security_event:read',
        rows: events.data?.total ?? 0,
      },
      {
        key: 'incidents',
        title: 'Security incidents',
        description: 'Incident records with severity, status and assignment.',
        icon: Siren,
        permission: 'incident:read',
        rows: incidents.data?.total ?? 0,
      },
      {
        key: 'audit',
        title: 'Audit log',
        description: 'Administrative actions recorded by the control API.',
        icon: FileJson,
        permission: 'audit:read',
        rows: audit.data?.total ?? 0,
      },
    ],
    [events.data, incidents.data, audit.data],
  );

  const totalRows = exports.reduce((sum, entry) => sum + entry.rows, 0);

  const runExport = async (kind: string) => {
    if (!organizationId) return;
    setBusy(kind);
    try {
      if (kind === 'events') {
        const page = await fetchLiveEvents(organizationId, { limit: 1000 });
        if (page.items.length === 0) {
          toast.info('Nothing to export', { description: 'No security events are stored.' });
          return;
        }
        downloadFile(
          `shieldx-events-${Date.now()}.csv`,
          toCsv(
            page.items.map((event) => ({
              occurredAt: event.occurredAt,
              website: event.website?.name ?? event.website?.domain ?? '',
              eventId: event.eventId,
              requestId: event.requestId,
              sourceIp: event.sourceIp,
              country: event.country,
              method: event.method,
              path: event.path,
              statusCode: event.statusCode,
              action: event.action,
              severity: event.severity,
              category: event.category,
              ruleId: event.ruleId,
            })),
          ),
          'text/csv',
        );
        toast.success('Event export downloaded', {
          description: `${page.items.length} of ${page.total} events exported.`,
        });
      } else if (kind === 'incidents') {
        const page = await fetchIncidents(organizationId, { limit: 1000 });
        if (page.items.length === 0) {
          toast.info('Nothing to export', { description: 'No incidents are stored.' });
          return;
        }
        downloadFile(
          `shieldx-incidents-${Date.now()}.csv`,
          toCsv(
            page.items.map((incident) => ({
              detectedAt: incident.detectedAt,
              title: incident.title,
              severity: incident.severity,
              status: incident.status,
              website: incident.website?.name ?? '',
              assignedTo: incident.assignedTo?.email ?? '',
              eventCount: incident._count?.events ?? 0,
            })),
          ),
          'text/csv',
        );
        toast.success('Incident export downloaded', {
          description: `${page.items.length} of ${page.total} incidents exported.`,
        });
      } else {
        const page = await fetchAuditLogs(organizationId, { limit: 1000 });
        if (page.logs.length === 0) {
          toast.info('Nothing to export', { description: 'No audit records are stored.' });
          return;
        }
        downloadFile(
          `shieldx-audit-${Date.now()}.csv`,
          toCsv(
            page.logs.map((log) => ({
              createdAt: log.createdAt,
              actor: log.actor?.email ?? '',
              action: log.action,
              resourceType: log.resourceType,
              resourceId: log.resourceId ?? '',
            })),
          ),
          'text/csv',
        );
        toast.success('Audit export downloaded', {
          description: `${page.logs.length} of ${page.total} records exported.`,
        });
      }
    } catch (failure) {
      toast.error('Export failed', { description: messageFromError(failure) });
    } finally {
      setBusy(null);
    }
  };

  // ------------------------------------------------------- report generation
  const siteList: ApiWebsite[] = websites.data?.items ?? [];
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    format: 'CSV' as ReportFormat,
    scope: 'ORGANIZATION' as ReportScope,
    websiteId: '',
    environment: '' as ApiEnvironment | '',
    days: '30',
  });

  const submitCreate = async () => {
    if (!organizationId) return;
    setCreateBusy(true);
    try {
      await createSecurityReport(organizationId, {
        name: createForm.name.trim(),
        format: createForm.format,
        scope: createForm.scope,
        websiteId: createForm.scope === 'WEBSITE' ? createForm.websiteId : null,
        environment: createForm.scope === 'ENVIRONMENT' ? (createForm.environment as ApiEnvironment) : null,
        days: Number(createForm.days) || 30,
      });
      toast.success('Report generated', {
        description: 'The report was built from stored records and is ready to download.',
      });
      setCreateOpen(false);
      setCreateForm({
        name: '',
        format: 'CSV',
        scope: 'ORGANIZATION',
        websiteId: '',
        environment: '',
        days: '30',
      });
      reports.refresh();
    } catch (failure) {
      toast.error('Report could not be generated', { description: messageFromError(failure) });
    } finally {
      setCreateBusy(false);
    }
  };

  const runDownload = async (report: ApiSecurityReport, format: 'csv' | 'pdf') => {
    if (!organizationId) return;
    setBusy(`download:${report.id}:${format}`);
    try {
      const { blob, filename } = await downloadSecurityReport(organizationId, report.id, format);
      downloadBlob(filename ?? `${report.name}.${format}`, blob);
      toast.success('Report downloaded');
    } catch (failure) {
      toast.error('Download failed', { description: messageFromError(failure) });
    } finally {
      setBusy(null);
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<ApiSecurityReport | null>(null);
  const submitDelete = async () => {
    if (!organizationId || !deleteTarget) return;
    try {
      await deleteSecurityReport(organizationId, deleteTarget.id);
      toast.success('Report deleted');
      setDeleteTarget(null);
      reports.refresh();
    } catch (failure) {
      toast.error('Report could not be deleted', { description: messageFromError(failure) });
    }
  };

  const liveLoading =
    (events.loading && !events.data) ||
    (incidents.loading && !incidents.data) ||
    (audit.loading && !audit.data);
  const reportsLoading = reports.loading && !reports.data;
  const reportItems = reports.data?.items ?? [];
  const readyReports = reportItems.filter((report) => report.status === 'READY').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Generate reproducible security reports from stored records, then download them as CSV or PDF. Live exports remain available for ad-hoc requests."
        actions={
          canWriteReports ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Generate report
            </Button>
          ) : (
            <Button size="sm" disabled title="Requires the report:write permission">
              <Plus className="h-4 w-4" />
              Generate report
            </Button>
          )
        }
        meta={
          <Badge variant="info">
            <FileSpreadsheet className="mr-1 h-3 w-3" />
            Stored + on-demand
          </Badge>
        }
      />

      {permissionsError ? (
        <ErrorState
          compact
          title="Access could not be verified"
          description={permissionsError}
          onRetry={refreshPermissions}
        />
      ) : null}

      <Tabs defaultValue="stored">
        <TabsList>
          <TabsTrigger value="stored">Stored reports</TabsTrigger>
          <TabsTrigger value="live">Live exports</TabsTrigger>
        </TabsList>

        <TabsContent value="stored" className="space-y-4">
          {!permissionsLoading && !canReports ? (
            <Card>
              <CardContent className="p-4">
                <EmptyState
                  icon={ShieldQuestion}
                  title="Report access required"
                  description="Your role needs the report:read permission to view stored security reports."
                />
              </CardContent>
            </Card>
          ) : (
            <DataState
              loading={reportsLoading}
              error={reports.error}
              onRetry={reports.refresh}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <StatCard
                  label="Stored reports"
                  value={String(reportItems.length)}
                  icon={FileBarChart}
                  tone="sky"
                  hint="Persisted in the organization workspace"
                />
                <StatCard
                  label="Ready to download"
                  value={String(readyReports)}
                  icon={FileText}
                  tone="emerald"
                  hint="Generated from stored rows"
                />
                <StatCard
                  label="Websites covered"
                  value={String(siteList.length)}
                  icon={ScrollText}
                  tone="slate"
                  hint="Available report targets"
                />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Report history</CardTitle>
                  <CardDescription>
                    Each report stores the exact data captured at generation time. Downloads never
                    re-query the database.
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  {reportItems.length === 0 ? (
                    <div className="p-4">
                      <EmptyState
                        icon={FileBarChart}
                        title="No reports yet"
                        description="Generate a report to capture a point-in-time snapshot of your security posture."
                        action={
                          canWriteReports ? (
                            <Button size="sm" onClick={() => setCreateOpen(true)}>
                              <Plus className="h-4 w-4" /> Generate report
                            </Button>
                          ) : undefined
                        }
                      />
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-5">Report</TableHead>
                          <TableHead>Scope</TableHead>
                          <TableHead>Environment</TableHead>
                          <TableHead>Format</TableHead>
                          <TableHead>Range</TableHead>
                          <TableHead>Rows</TableHead>
                          <TableHead>Generated</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportItems.map((report) => (
                          <TableRow key={report.id}>
                            <TableCell className="pl-5">
                              <div className="flex flex-col">
                                <span className="font-medium text-slate-200">{report.name}</span>
                                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                                  {report.status}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {report.scope === 'WEBSITE'
                                ? siteList.find((site) => site.id === report.websiteId)?.domain ??
                                  'Single website'
                                : report.scope === 'ENVIRONMENT'
                                  ? 'Environment'
                                  : 'Organization'}
                            </TableCell>
                            <TableCell>
                              {report.environment ? (
                                <EnvironmentBadge environment={report.environment} />
                              ) : (
                                <Badge variant="muted">All</Badge>
                              )}
                            </TableCell>
                            <TableCell>{formatBadge(report.format)}</TableCell>
                            <TableCell className="whitespace-nowrap text-[11px] text-muted-foreground">
                              {formatDate(report.rangeStart)} → {formatDate(report.rangeEnd)}
                            </TableCell>
                            <TableCell className="font-mono text-xs">{report.rowCount}</TableCell>
                            <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                              {formatDateTime(report.generatedAt)}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={
                                    report.status !== 'READY' ||
                                    busy === `download:${report.id}:csv`
                                  }
                                  onClick={() => void runDownload(report, 'csv')}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  CSV
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={
                                    report.status !== 'READY' ||
                                    busy === `download:${report.id}:pdf`
                                  }
                                  onClick={() => void runDownload(report, 'pdf')}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  PDF
                                </Button>
                                <Button
                                  size="icon-sm"
                                  variant="ghost"
                                  aria-label="Delete report"
                                  disabled={!canWriteReports}
                                  onClick={() => setDeleteTarget(report)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </DataState>
          )}
        </TabsContent>

        <TabsContent value="live" className="space-y-4">
          <DataState
            loading={liveLoading}
            error={events.error ?? incidents.error ?? audit.error}
            onRetry={() => {
              events.refresh();
              incidents.refresh();
              audit.refresh();
            }}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Exportable records"
                value={permissionsLoading || permissionsError ? '—' : String(totalRows)}
                icon={FileBarChart}
                tone="slate"
                hint="Across sources your role can read"
              />
              <StatCard
                label="Sources available"
                value={
                  permissionsLoading || permissionsError
                    ? '—'
                    : String(exports.filter((entry) => can(entry.permission)).length)
                }
                icon={ScrollText}
                tone="sky"
                hint="Gated by read permissions"
              />
              <StatCard
                label="Stored reports"
                value={canReports ? String(reportItems.length) : '—'}
                icon={FileJson}
                tone="amber"
                hint="Snapshot reports saved server-side"
              />
            </div>

            <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11px] leading-5 text-amber-200/90">
              <p className="flex items-center gap-2 font-medium text-amber-200">
                <ShieldAlert className="h-3.5 w-3.5" />
                Live exports read current records
              </p>
              <p className="mt-1">
                These exports query the control API at the moment you click. For a reproducible
                snapshot use a stored report instead.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {exports.map((entry) => {
                const allowed = can(entry.permission);
                const Icon = entry.icon;
                return (
                  <Card key={entry.key} className="flex flex-col">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <Icon className="h-4 w-4 text-sky-300" />
                        {entry.title}
                      </CardTitle>
                      <CardDescription>{entry.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="mt-auto space-y-3">
                      <p className="text-[11px] text-muted-foreground">
                        {permissionsLoading ? (
                          'Checking access…'
                        ) : allowed ? (
                          <>
                            <span className="font-mono text-slate-200">{entry.rows}</span> records
                            available now
                          </>
                        ) : permissionsError ? (
                          'Access could not be verified'
                        ) : (
                          <>
                            Requires <span className="font-mono">{entry.permission}</span>
                          </>
                        )}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        disabled={!allowed || busy === entry.key}
                        onClick={() => void runExport(entry.key)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {busy === entry.key ? 'Exporting…' : 'Export CSV'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </DataState>
        </TabsContent>
      </Tabs>

      {/* Generate report */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Generate security report</DialogTitle>
            <DialogDescription>
              The report is built from stored websites, SSL certificates and security events for the
              selected window.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="report-name">Report name</Label>
              <Input
                id="report-name"
                value={createForm.name}
                maxLength={160}
                placeholder="Monthly posture report"
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Scope</Label>
                <Select
                  value={createForm.scope}
                  onValueChange={(value) =>
                    setCreateForm((current) => ({ ...current, scope: value as ReportScope }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SCOPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Format</Label>
                <Select
                  value={createForm.format}
                  onValueChange={(value) =>
                    setCreateForm((current) => ({ ...current, format: value as ReportFormat }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FORMAT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {createForm.scope === 'WEBSITE' ? (
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Select
                  value={createForm.websiteId}
                  onValueChange={(value) =>
                    setCreateForm((current) => ({ ...current, websiteId: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a website" />
                  </SelectTrigger>
                  <SelectContent>
                    {siteList.map((site) => (
                      <SelectItem key={site.id} value={site.id}>
                        {site.domain}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {createForm.scope === 'ENVIRONMENT' ? (
              <div className="space-y-1.5">
                <Label>Environment</Label>
                <Select
                  value={createForm.environment}
                  onValueChange={(value) =>
                    setCreateForm((current) => ({
                      ...current,
                      environment: value as ApiEnvironment,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an environment" />
                  </SelectTrigger>
                  <SelectContent>
                    {ENVIRONMENT_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="report-days">Window (days)</Label>
              <Input
                id="report-days"
                type="number"
                min={1}
                max={365}
                value={createForm.days}
                onChange={(event) =>
                  setCreateForm((current) => ({ ...current, days: event.target.value }))
                }
              />
            </div>
            <p className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
              Reports capture the exact totals at generation time. A website is only reported as
              protected when the gateway has verified live traffic.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                createBusy ||
                createForm.name.trim().length < 3 ||
                (createForm.scope === 'WEBSITE' && !createForm.websiteId) ||
                (createForm.scope === 'ENVIRONMENT' && !createForm.environment)
              }
              onClick={() => void submitCreate()}
            >
              {createBusy ? 'Generating…' : 'Generate report'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete report?"
        description={
          deleteTarget
            ? `${deleteTarget.name} (${environmentLabel(deleteTarget.environment)}) will be permanently removed. Downloads will no longer be available.`
            : ''
        }
        confirmLabel="Delete report"
        destructive
        onConfirm={() => void submitDelete()}
      />
    </div>
  );
}
