import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock3,
  FileClock,
  GitCompare,
  History,
  RefreshCw,
  Waypoints,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import { useApiResource } from '@/hooks/useApiResource';
import { formatDateTime } from '@/lib/utils';
import {
  CHANGE_CONFIDENCE_VARIANTS,
  EVIDENCE_LABELS,
  EVIDENCE_VARIANTS,
  SOURCE_VARIANTS,
  STATUS_ORDER,
  STATUS_VARIANTS,
  changeTypeLabel,
  confidenceLabel,
  formatDefinition,
  sourceLabel,
  statusLabel,
} from '@/lib/api-attack-surface';
import {
  fetchAttackSurfaceEndpoint,
  updateAttackSurfaceEndpoint,
  type ApiEndpointStatus,
  type ApiRiskIndicator,
  type AttackSurfaceEndpoint,
  type AttackSurfaceEndpointDetail,
} from '@/services/api/api-attack-surface';

export function ApiEndpointDetailPage() {
  const { endpointId } = useParams<{ endpointId: string }>();
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();
  const canWrite = can('api_security:write');

  const detail = useApiResource<AttackSurfaceEndpointDetail>(
    organizationId && endpointId
      ? `${organizationId}:attack-surface:endpoint:${endpointId}`
      : null,
    (signal) => fetchAttackSurfaceEndpoint(organizationId as string, endpointId as string, signal),
  );

  if (!endpointId) {
    return (
      <EmptyState
        icon={Waypoints}
        title="Endpoint not found"
        description="The endpoint identifier is missing."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2 text-muted-foreground">
          <Link to="/api-security/attack-surface">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            API Attack Surface
          </Link>
        </Button>
        <DataState loading={detail.loading && !detail.data} error={detail.error} onRetry={detail.refresh}>
          {detail.data ? (
            <DetailBody
              data={detail.data}
              canWrite={canWrite}
              organizationId={organizationId as string}
              onChanged={detail.refresh}
            />
          ) : null}
        </DataState>
      </div>
    </div>
  );
}

function DetailBody({
  data,
  canWrite,
  organizationId,
  onChanged,
}: {
  data: AttackSurfaceEndpointDetail;
  canWrite: boolean;
  organizationId: string;
  onChanged: () => void;
}) {
  const endpoint = data.endpoint;
  const [status, setStatus] = useState<ApiEndpointStatus>(endpoint.status);
  const [saving, setSaving] = useState(false);

  async function saveStatus() {
    setSaving(true);
    try {
      await updateAttackSurfaceEndpoint(organizationId, endpoint.id, { status });
      toast.success('Endpoint status updated and recorded in history.');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Status update failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={endpoint.name || `${endpoint.method} ${endpoint.path}`}
        description="Endpoint contract, evidence sources and recorded change history. Sensitive values, credentials and request bodies are never stored or shown."
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="font-mono">
              {endpoint.method}
            </Badge>
            <Badge variant={STATUS_VARIANTS[endpoint.status]}>{statusLabel(endpoint.status)}</Badge>
            <Badge variant={EVIDENCE_VARIANTS[endpoint.evidenceState]}>
              {EVIDENCE_LABELS[endpoint.evidenceState]}
            </Badge>
          </div>
        }
        actions={
          <Button variant="outline" size="sm" onClick={onChanged}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card/60 px-4 py-3">
        <span className="font-mono text-sm text-slate-200">
          {endpoint.method} {endpoint.path}
        </span>
        <Badge variant="secondary" className="font-mono text-[10px]">
          {endpoint.version}
        </Badge>
        <Badge variant={SOURCE_VARIANTS[endpoint.discoverySource]}>
          {sourceLabel(endpoint.discoverySource)} · {endpoint.confidence}% confidence
        </Badge>
        {endpoint.deprecated ? <Badge variant="muted">Deprecated</Badge> : null}
        {endpoint.sensitive ? <Badge variant="warning">Sensitive-looking path</Badge> : null}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Contract</CardTitle>
            <CardDescription>Bounded metadata recorded from discovery sources.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 text-xs sm:grid-cols-2">
            <Field label="Website" value={endpoint.website?.name ?? 'Unassigned'} />
            <Field label="Operation ID" value={endpoint.operationId || '—'} mono />
            <Field label="Authentication" value={authLabel(endpoint)} />
            <Field
              label="Schema status"
              value={endpoint.schemaStatus === 'UNKNOWN' ? 'Not described' : endpoint.schemaStatus}
            />
            <Field label="First discovered" value={formatDateTime(endpoint.firstDiscoveredAt)} />
            <Field label="Last changed" value={endpoint.lastChangedAt ? formatDateTime(endpoint.lastChangedAt) : 'No recorded change'} />
            <Field label="First observed" value={endpoint.firstSeenAt ? formatDateTime(endpoint.firstSeenAt) : 'Never observed'} />
            <Field label="Last observed" value={endpoint.lastSeenAt ? formatDateTime(endpoint.lastSeenAt) : 'Never observed'} />
            <Field label="Query parameters" value={nameList(endpoint.queryParameters)} mono />
            <Field label="Path parameters" value={nameList(endpoint.pathParameters)} mono />
            <Field label="Request content types" value={nameList(endpoint.requestContentTypes)} mono />
            <Field label="Response content types" value={nameList(endpoint.responseContentTypes)} mono />
            <Field label="Tags" value={nameList(endpoint.tags)} />
            <Field label="Recorded requests" value={String(endpoint.requestCount)} />
            {endpoint.description ? (
              <div className="sm:col-span-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Description</p>
                <p className="mt-1 leading-5 text-slate-300">{endpoint.description}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Evidence sources</CardTitle>
              <CardDescription>Documented and observed are tracked separately.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {endpoint.sources.length === 0 ? (
                <p className="text-xs text-muted-foreground">No source evidence recorded.</p>
              ) : (
                endpoint.sources.map((source) => (
                  <div
                    key={source.source}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-200">{sourceLabel(source.source)}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {source.lastObservedAt
                          ? `Last ${formatDateTime(source.lastObservedAt)}`
                          : 'Recorded'}
                      </p>
                    </div>
                    <Badge variant={SOURCE_VARIANTS[source.source]} className="text-[10px]">
                      {source.confidence}%
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {canWrite ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Operator status</CardTitle>
                <CardDescription>Status changes are recorded as manual overrides.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Label htmlFor="endpoint-status" className="text-[11px] text-muted-foreground">
                  Status
                </Label>
                <Select value={status} onValueChange={(value) => setStatus(value as ApiEndpointStatus)}>
                  <SelectTrigger id="endpoint-status" className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_ORDER.map((entry) => (
                      <SelectItem key={entry} value={entry}>
                        {statusLabel(entry)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  className="w-full"
                  onClick={saveStatus}
                  disabled={saving || status === endpoint.status}
                >
                  {saving ? 'Saving…' : 'Save status'}
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Clock3 className="h-4 w-4 text-muted-foreground" />
            Telemetry
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-xs leading-5 text-muted-foreground">
          <p>{data.telemetry.note}</p>
          <p>
            Last observed: {data.telemetry.lastObservedAt ? formatDateTime(data.telemetry.lastObservedAt) : 'never'} ·
            Organization telemetry: {data.telemetry.lastOrgTelemetryAt ? formatDateTime(data.telemetry.lastOrgTelemetryAt) : 'none available'}
          </p>
          {!data.telemetry.hasTelemetrySource ? (
            <p className="text-sky-200/80">
              No gateway telemetry source is recorded for this endpoint. That is a coverage gap, not proof
              that the endpoint is unused.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            Risk indicators
          </CardTitle>
          <CardDescription>{data.riskDisclaimer}</CardDescription>
        </CardHeader>
        <CardContent>
          {endpoint.riskIndicators.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No review indicators were derived from the recorded metadata.
            </p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {endpoint.riskIndicators.map((indicator) => (
                <RiskIndicatorCard key={indicator.code} indicator={indicator} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="changes">
        <TabsList>
          <TabsTrigger value="changes">
            <History className="mr-1.5 h-3.5 w-3.5" />
            Change history
          </TabsTrigger>
          <TabsTrigger value="snapshots">
            <FileClock className="mr-1.5 h-3.5 w-3.5" />
            Schema snapshots
          </TabsTrigger>
        </TabsList>
        <TabsContent value="changes">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Detected changes</CardTitle>
              <CardDescription>
                Confirmed schema diffs are separated from observed traffic changes, missing telemetry and
                unverified removals.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.changes.length === 0 ? (
                <EmptyState
                  compact
                  icon={History}
                  title="No changes recorded"
                  description="No schema, status or traffic change has been detected for this endpoint yet."
                />
              ) : (
                data.changes.map((change) => (
                  <div key={change.id} className="rounded-xl border border-border/70 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{changeTypeLabel(change.changeType)}</Badge>
                      <Badge variant={CHANGE_CONFIDENCE_VARIANTS[change.confidence]}>
                        {confidenceLabel(change.confidence)}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDateTime(change.detectedAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-slate-300">{change.message}</p>
                    <details className="mt-2 group">
                      <summary className="flex cursor-pointer items-center gap-1.5 text-[11px] text-sky-300">
                        <GitCompare className="h-3 w-3" />
                        Compare previous and current values
                      </summary>
                      <div className="mt-2 grid gap-2 md:grid-cols-2">
                        <DefinitionBlock label="Previous" value={change.previous} />
                        <DefinitionBlock label="Current" value={change.current} />
                      </div>
                    </details>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="snapshots">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Historical definitions</CardTitle>
              <CardDescription>
                Immutable bounded definitions captured at each discovery event. Parameter names only — no
                values or request bodies.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.snapshots.length === 0 ? (
                <EmptyState
                  compact
                  icon={FileClock}
                  title="No snapshots recorded"
                  description="A snapshot is stored whenever an endpoint is imported, observed or registered."
                />
              ) : (
                data.snapshots.map((snapshot, index) => {
                  const previous = data.snapshots[index + 1];
                  const changed = previous && previous.contentHash !== snapshot.contentHash;
                  return (
                    <div key={snapshot.id} className="rounded-xl border border-border/70 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={SOURCE_VARIANTS[snapshot.source]}>
                          {sourceLabel(snapshot.source)}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {formatDateTime(snapshot.capturedAt)}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {snapshot.contentHash.slice(0, 12)}
                        </span>
                        {changed ? <Badge variant="warning">Differs from previous</Badge> : null}
                      </div>
                      {changed && previous ? (
                        <div className="mt-2 grid gap-2 md:grid-cols-2">
                          <DefinitionBlock label="Previous definition" value={previous.definition} />
                          <DefinitionBlock label="This definition" value={snapshot.definition} />
                        </div>
                      ) : (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-[11px] text-sky-300">
                            Show definition
                          </summary>
                          <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-muted/30 p-3 text-[10px] leading-4 text-slate-300">
                            {formatDefinition(snapshot.definition)}
                          </pre>
                        </details>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 break-words text-slate-200 ${mono ? 'font-mono text-[11px]' : ''}`}>{value}</p>
    </div>
  );
}

function nameList(values: string[]): string {
  return values.length > 0 ? values.join(', ') : 'None recorded';
}

function authLabel(endpoint: AttackSurfaceEndpoint): string {
  if (!endpoint.authRequired) return 'None declared';
  return endpoint.authScheme ? `Required · ${endpoint.authScheme}` : 'Required · scheme unnamed';
}

function RiskIndicatorCard({ indicator }: { indicator: ApiRiskIndicator }) {
  const variant = indicator.severity === 'medium' ? 'warning' : indicator.severity === 'low' ? 'info' : 'muted';
  return (
    <div className="rounded-xl border border-border/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={variant}>{indicator.severity}</Badge>
        <span className="text-xs font-medium text-slate-200">{indicator.label}</span>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">{indicator.recommendation}</p>
      <p className="mt-1 text-[10px] leading-4 text-muted-foreground/80">{indicator.evidence}</p>
    </div>
  );
}

function DefinitionBlock({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <pre className="max-h-64 overflow-auto rounded-lg bg-muted/30 p-2 text-[10px] leading-4 text-slate-300">
        {formatDefinition(value)}
      </pre>
    </div>
  );
}
