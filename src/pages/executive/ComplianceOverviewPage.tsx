import { useState } from 'react';
import { Plus, Scale, Search, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  CONTROL_STATUS_LABELS,
  FRAMEWORK_LABELS,
  fetchComplianceControls,
  fetchComplianceSummary,
  initializeComplianceFramework,
  updateComplianceControl,
  type ComplianceControl,
  type ComplianceControlStatus,
  type ComplianceFramework,
  type ComplianceSummaryResponse,
} from '@/services/api/executive';
import { ControlStatusBadge } from '@/components/executive/ExecutiveBadges';
import { formatDateTime, formatPercent } from '@/lib/utils';

const FRAMEWORKS: ComplianceFramework[] = ['ISO_27001', 'SOC_2', 'GDPR'];
const STATUSES: ComplianceControlStatus[] = [
  'NOT_ASSESSED',
  'COMPLIANT',
  'PARTIALLY_COMPLIANT',
  'NON_COMPLIANT',
  'NEEDS_REVIEW',
];

export function ComplianceOverviewPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();
  const canWrite = can('compliance:write');

  const [framework, setFramework] = useState<ComplianceFramework | 'all'>('all');
  const [status, setStatus] = useState<ComplianceControlStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ComplianceControl | null>(null);
  const [initOpen, setInitOpen] = useState(false);
  const [initFramework, setInitFramework] = useState<ComplianceFramework>('ISO_27001');
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const summary = useApiResource<ComplianceSummaryResponse>(
    organizationId ? `${organizationId}:compliance:summary:${refreshKey}` : null,
    (signal) => fetchComplianceSummary(organizationId as string, undefined, signal),
  );

  const controls = useApiResource(
    organizationId ? `${organizationId}:compliance:controls:${framework}:${status}:${search}:${refreshKey}` : null,
    (signal) =>
      fetchComplianceControls(
        organizationId as string,
        {
          framework: framework === 'all' ? undefined : framework,
          status: status === 'all' ? undefined : status,
          search: search || undefined,
          limit: 200,
        },
        signal,
      ),
  );

  async function handleInitialize() {
    if (!organizationId) return;
    setBusy(true);
    try {
      const result = await initializeComplianceFramework(organizationId, initFramework);
      toast.success(
        result.created > 0
          ? `Added ${result.created} ${FRAMEWORK_LABELS[initFramework]} controls`
          : `${FRAMEWORK_LABELS[initFramework]} controls already exist`,
      );
      setInitOpen(false);
      setRefreshKey((value) => value + 1);
    } catch (failure) {
      toast.error(messageFromError(failure));
    } finally {
      setBusy(false);
    }
  }

  const totals = summary.data?.totals;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Compliance Overview"
        description="Track ISO/IEC 27001, SOC 2 and GDPR control status and evidence. Recorded progress is not a certification or compliance guarantee."
        actions={
          canWrite ? (
            <Button onClick={() => setInitOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              Add framework
            </Button>
          ) : undefined
        }
      />

      <DataState loading={summary.loading} error={summary.error} onRetry={summary.refresh}>
        {summary.data ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Total controls" value={String(totals?.total ?? 0)} />
              <Metric label="Assessed" value={formatPercent(totals?.coveragePercent ?? 0)} />
              <Metric label="Missing evidence" value={String(totals?.missingEvidence ?? 0)} tone="text-amber-300" />
              <Metric label="Non-compliant" value={String(totals?.nonCompliant ?? 0)} tone="text-rose-300" />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {summary.data.frameworks.map((fw) => (
                <Card key={fw.framework}>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <Scale className="h-4 w-4 text-sky-300" />
                        {fw.label}
                      </span>
                      <Badge variant="muted">{fw.total} controls</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {fw.total === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No controls initialized for this framework.
                      </p>
                    ) : (
                      <>
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                            <span>Assessed</span>
                            <span>{formatPercent(fw.coveragePercent ?? 0)}</span>
                          </div>
                          <Progress value={fw.coveragePercent ?? 0} />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          <span className="text-emerald-300">{fw.compliant} compliant</span>
                          <span className="text-amber-300">{fw.partiallyCompliant} partial</span>
                          <span className="text-rose-300">{fw.nonCompliant} non-compliant</span>
                          <span className="text-muted-foreground">{fw.notAssessed} not assessed</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          {fw.missingEvidence} missing evidence · {fw.reviewOverdue} overdue review
                        </p>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {summary.data.gaps.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Priority compliance gaps</CardTitle>
                  <CardDescription>Controls that are non-compliant, missing evidence or overdue.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {summary.data.gaps.slice(0, 8).map((gap) => (
                    <div key={gap.id} className="rounded-lg border border-amber-400/25 bg-amber-400/5 px-3 py-2 text-xs">
                      <p className="font-medium text-white">
                        {gap.frameworkLabel} · {gap.code}
                      </p>
                      <p className="text-muted-foreground">{gap.title}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}
      </DataState>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Control register</CardTitle>
          <CardDescription>
            {summary.data?.note ?? 'Evidence links are recorded per control.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={framework} onValueChange={(value) => setFramework(value as ComplianceFramework | 'all')}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                {FRAMEWORKS.map((f) => (
                  <TabsTrigger key={f} value={f}>
                    {FRAMEWORK_LABELS[f]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Select value={status} onValueChange={(value) => setStatus(value as ComplianceControlStatus | 'all')}>
              <SelectTrigger className="h-9 w-[170px]">
                <SlidersHorizontal className="mr-1 h-3.5 w-3.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {CONTROL_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 w-[220px] pl-7"
                placeholder="Search controls"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          <DataState loading={controls.loading} error={controls.error} onRetry={controls.refresh}>
            {controls.data ? (
              controls.data.items.length === 0 ? (
                <EmptyState
                  icon={Scale}
                  title="No controls found"
                  description="Initialize a framework or adjust the filters to see controls."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Control</TableHead>
                      <TableHead>Framework</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Evidence</TableHead>
                      <TableHead className="hidden lg:table-cell">Last reviewed</TableHead>
                      <TableHead className="text-right">Edit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {controls.data.items.map((control) => (
                      <TableRow key={control.id}>
                        <TableCell>
                          <p className="font-medium text-white">
                            {control.code} · {control.title}
                          </p>
                          <p className="line-clamp-1 text-xs text-muted-foreground">{control.description}</p>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {FRAMEWORK_LABELS[control.framework]}
                        </TableCell>
                        <TableCell>
                          <ControlStatusBadge status={control.status} />
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs">
                          {control.evidenceUrl ? (
                            <a
                              href={control.evidenceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-300 hover:underline"
                            >
                              View evidence
                            </a>
                          ) : (
                            <span className="text-muted-foreground">None recorded</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground lg:table-cell">
                          {control.lastReviewedAt ? formatDateTime(control.lastReviewedAt) : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={!canWrite}
                            title={canWrite ? 'Edit control' : 'You do not have permission to edit controls'}
                            onClick={() => setEditing(control)}
                          >
                            Edit
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )
            ) : null}
          </DataState>
        </CardContent>
      </Card>

      <Dialog open={initOpen} onOpenChange={setInitOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add compliance framework</DialogTitle>
            <DialogDescription>
              Adds the framework&apos;s control stubs as “Not assessed”. Nothing is marked compliant
              until evidence is recorded.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Framework</Label>
            <Select value={initFramework} onValueChange={(value) => setInitFramework(value as ComplianceFramework)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FRAMEWORKS.map((f) => (
                  <SelectItem key={f} value={f}>
                    {FRAMEWORK_LABELS[f]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInitOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleInitialize} disabled={busy}>
              {busy ? 'Adding…' : 'Add controls'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {organizationId ? (
        <EditControlDialog
          organizationId={organizationId}
          control={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setRefreshKey((value) => value + 1);
          }}
        />
      ) : null}
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-border/80 bg-card/70 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tone ?? 'text-white'}`}>{value}</p>
    </div>
  );
}

function EditControlDialog({
  organizationId,
  control,
  onClose,
  onSaved,
}: {
  organizationId: string;
  control: ComplianceControl | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<ComplianceControlStatus>(control?.status ?? 'NOT_ASSESSED');
  const [evidenceUrl, setEvidenceUrl] = useState(control?.evidenceUrl ?? '');
  const [evidenceNotes, setEvidenceNotes] = useState(control?.evidenceNotes ?? '');
  const [ownerName, setOwnerName] = useState(control?.ownerName ?? '');
  const [busy, setBusy] = useState(false);

  // Reset local form state when a different control is opened.
  const [lastId, setLastId] = useState(control?.id);
  if (control && control.id !== lastId) {
    setLastId(control.id);
    setStatus(control.status);
    setEvidenceUrl(control.evidenceUrl ?? '');
    setEvidenceNotes(control.evidenceNotes);
    setOwnerName(control.ownerName);
  }

  async function handleSave() {
    if (!control) return;
    setBusy(true);
    try {
      await updateComplianceControl(organizationId, control.id, {
        status,
        evidenceUrl: evidenceUrl || null,
        evidenceNotes,
        ownerName,
      });
      toast.success('Control updated');
      onSaved();
    } catch (failure) {
      toast.error(messageFromError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={control !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {control ? `${control.code} · ${control.title}` : 'Edit control'}
          </DialogTitle>
          <DialogDescription>{control?.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as ComplianceControlStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {CONTROL_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Evidence URL</Label>
            <Input
              placeholder="https://…"
              value={evidenceUrl}
              onChange={(event) => setEvidenceUrl(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Evidence notes</Label>
            <Input
              placeholder="Where the evidence lives"
              value={evidenceNotes}
              onChange={(event) => setEvidenceNotes(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Control owner</Label>
            <Input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={busy}>
            {busy ? 'Saving…' : 'Save control'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
