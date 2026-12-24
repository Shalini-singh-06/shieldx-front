import { useDeferredValue, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileBarChart,
  FileText,
  Loader2,
  RefreshCw,
  Send,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Pagination } from '@/components/common/Pagination';
import { SeverityBadge } from '@/components/common/Badges';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource, messageFromError } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';import {
  decideReport,
  downloadReport,
  fetchReport,
  fetchReports,
  type ApiReport,
  type ApiReportStatus,
} from '@/services/api/incidents';
import { toDomainSeverity } from '@/lib/incidents';
import { formatDateTime } from '@/lib/utils';

const PAGE_SIZE = 20;

const STATUS_TABS: Array<{ value: ApiReportStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'IN_REVIEW', label: 'In review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'FINALIZED', label: 'Finalized' },
];

const NEXT_ACTION: Record<
  ApiReportStatus,
  { decision: 'IN_REVIEW' | 'APPROVED' | 'FINALIZED'; label: string; icon: typeof Send } | null
> = {
  DRAFT: { decision: 'IN_REVIEW', label: 'Submit for review', icon: Send },
  IN_REVIEW: { decision: 'APPROVED', label: 'Approve', icon: CheckCircle2 },
  APPROVED: { decision: 'FINALIZED', label: 'Finalize', icon: CheckCircle2 },
  FINALIZED: null,
};

export function IncidentReportsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();

  const [status, setStatus] = useState<ApiReportStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ApiReport | null>(null);

  const query = useMemo(
    () => ({
      ...(status !== 'all' ? { status } : {}),
      ...(deferredSearch.trim() ? { search: deferredSearch.trim() } : {}),
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    [status, deferredSearch, page],
  );

  const resource = useApiResource(
    organizationId ? `${organizationId}:incident-reports:${JSON.stringify(query)}` : null,
    (signal) => fetchReports(organizationId as string, query, signal),
  );

  const reports = resource.data?.items ?? [];
  const total = resource.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="-ml-2 w-fit" asChild>
        <Link to="/incidents">
          <ArrowLeft className="h-4 w-4" />
          All incidents
        </Link>
      </Button>

      <PageHeader
        title="Post-Incident Reports"
        description="Draft, review, approve and finalize post-incident reports. Reports capture the resolution record, timeline, evidence manifest and remediation tasks; finalized reports are immutable."
        actions={
          <Button variant="outline" size="sm" onClick={resource.refresh}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="-mx-1 overflow-x-auto pb-1">
            <Tabs
              value={status}
              onValueChange={(value) => {
                setStatus(value as ApiReportStatus | 'all');
                setPage(1);
              }}
            >
              <TabsList className="w-max">
                {STATUS_TABS.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value}>
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search incident number or title…"
            className="w-full xl:w-80"
          />
        </div>

        <DataState
          loading={resource.loading && !resource.data}
          error={resource.error}
          onRetry={resource.refresh}
        >
          {reports.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={FileBarChart}
                title={total === 0 ? 'No post-incident reports yet' : 'No reports match these filters'}
                description={
                  total === 0
                    ? 'Resolve an incident and generate the post-incident report from its detail page.'
                    : 'Try a different status or search term.'
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {reports.map((report) => (
                <li key={report.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(report)}
                    className="flex w-full flex-col gap-2 px-4 py-4 text-left transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            report.status === 'FINALIZED'
                              ? 'default'
                              : report.status === 'APPROVED'
                                ? 'info'
                                : report.status === 'IN_REVIEW'
                                  ? 'warning'
                                  : 'muted'
                          }
                        >
                          {report.status.replace('_', ' ')}
                        </Badge>
                        {report.incident ? (
                          <SeverityBadge severity={toDomainSeverity(report.incident.severity)} />
                        ) : null}
                        {report.incident ? (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {report.incident.incidentNumber}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-sm font-medium text-slate-200">
                        {report.incident?.title ?? 'Incident report'}
                      </p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {report.executiveSummary || 'No executive summary'}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Created {formatDateTime(report.createdAt)}
                        {report.approvedBy ? ` · approved by ${report.approvedBy.email}` : ''}
                        {report.finalizedAt ? ` · finalized ${formatDateTime(report.finalizedAt)}` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">Open</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DataState>

        {total > 0 ? (
          <Pagination
            page={page}
            pageCount={pageCount}
            from={total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
            to={Math.min(page * PAGE_SIZE, total)}
            total={total}
            onPageChange={setPage}
            label="reports"
          />
        ) : null}
      </Card>

      {organizationId ? (
        <ReportDialog
          reportId={selected?.id ?? null}
          organizationId={organizationId}
          canReport={can('incident:report')}
          canFinalize={can('incident:close')}
          onClose={() => setSelected(null)}
          onChanged={() => {
            resource.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ReportDialog({
  reportId,
  organizationId,
  canReport,
  canFinalize,
  onClose,
  onChanged,
}: {
  reportId: string | null;
  organizationId: string;
  canReport: boolean;
  canFinalize: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const resource = useApiResource<ApiReport>(
    reportId ? `${organizationId}:incident-report:${reportId}` : null,
    (signal) => fetchReport(organizationId, reportId as string, signal),
  );
  const [busy, setBusy] = useState(false);
  const report = resource.data;

  const decide = async (decision: 'IN_REVIEW' | 'APPROVED' | 'FINALIZED') => {
    if (!report) return;
    setBusy(true);
    try {
      await decideReport(organizationId, report.id, decision);
      toast.success(`Report marked ${decision.replace('_', ' ').toLowerCase()}`);
      resource.refresh();
      onChanged();
    } catch (failure) {
      toast.error('Report decision rejected', { description: messageFromError(failure) });
    } finally {
      setBusy(false);
    }
  };

  const exportReport = async (format: 'csv' | 'pdf') => {
    if (!report) return;
    setBusy(true);
    try {
      const result = await downloadReport(organizationId, report.id, format);
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename ?? `incident-report.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (failure) {
      toast.error('Report export failed', { description: messageFromError(failure) });
    } finally {
      setBusy(false);
    }
  };

  const action = report ? NEXT_ACTION[report.status] : null;
  const ActionIcon = action?.icon ?? Send;
  const content = (report?.content ?? {}) as Record<string, unknown>;

  return (
    <Dialog open={Boolean(reportId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {report?.incident?.incidentNumber ?? 'Report'}
            {report ? (
              <Badge
                variant={
                  report.status === 'FINALIZED'
                    ? 'default'
                    : report.status === 'APPROVED'
                      ? 'info'
                      : report.status === 'IN_REVIEW'
                        ? 'warning'
                        : 'muted'
                }
              >
                {report.status.replace('_', ' ')}
              </Badge>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            {report?.incident?.title ?? 'Loading report content…'}
          </DialogDescription>
        </DialogHeader>

        <DataState
          loading={resource.loading && !resource.data}
          error={resource.error}
          onRetry={resource.refresh}
        >
          {report ? (
            <div className="space-y-4 text-sm">
              <section className="space-y-1">
                <SectionTitle>Executive summary</SectionTitle>
                <p className="whitespace-pre-wrap text-xs leading-5 text-slate-300">
                  {report.executiveSummary || '—'}
                </p>
              </section>

              <div className="grid gap-3 sm:grid-cols-2">
                <ContentBlock content={content} field="incidentOverview" title="Incident overview" />
                <ContentBlock content={content} field="rootCause" title="Root cause" />
                <ContentBlock content={content} field="resolutionSummary" title="Resolution summary" />
                <ContentBlock content={content} field="actionsTaken" title="Actions taken" />
                <ContentBlock content={content} field="remainingRisks" title="Remaining risks" />
                <ContentBlock content={content} field="lessonsLearned" title="Lessons learned" />
                <ContentBlock
                  content={content}
                  field="preventiveRecommendations"
                  title="Preventive recommendations"
                />
              </div>

              <ContentList content={content} field="remediationTasks" title="Remediation tasks" />
              <ContentList content={content} field="evidenceManifest" title="Evidence manifest" />
              <ContentList content={content} field="followUpTasks" title="Follow-up tasks" />

              <div className="grid gap-3 text-[10px] text-muted-foreground sm:grid-cols-2">
                <p>Created {formatDateTime(report.createdAt)} by {report.createdBy?.email ?? 'system'}</p>
                <p>
                  Reviewed {formatDateTime(report.reviewedAt)}
                  {report.reviewedBy ? ` by ${report.reviewedBy.email}` : ''}
                </p>
                <p>
                  Approved {formatDateTime(report.approvedAt)}
                  {report.approvedBy ? ` by ${report.approvedBy.email}` : ''}
                </p>
                <p>Finalized {formatDateTime(report.finalizedAt)}</p>
              </div>

              {report.incident ? (
                <Link
                  to={`/incidents/${report.incident.id}`}
                  className="inline-flex text-xs text-primary hover:underline"
                >
                  Open incident {report.incident.incidentNumber}
                </Link>
              ) : null}
            </div>
          ) : null}
        </DataState>

        <DialogFooter className="flex-wrap gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Close
          </Button>
          <Button
            variant="outline"
            disabled={busy || !report}
            onClick={() => void exportReport('pdf')}
          >
            <Download className="h-4 w-4" />
            PDF
          </Button>
          <Button
            variant="outline"
            disabled={busy || !report}
            onClick={() => void exportReport('csv')}
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
          {canReport && report && action ? (
            <Button
              disabled={busy || (action.decision === 'FINALIZED' && !canFinalize)}
              onClick={() => void decide(action.decision)}
            >
              {busy ? <Loader2 className="animate-spin" /> : <ActionIcon className="h-4 w-4" />}
              {action.label}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{children}</p>
  );
}

function renderValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value.trim() || '—';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value, null, 2);
}

function ContentBlock({
  content,
  field,
  title,
}: {
  content: Record<string, unknown>;
  field: string;
  title: string;
}) {
  return (
    <div className="space-y-1 rounded-lg border border-border/60 bg-muted/10 p-3">
      <SectionTitle>{title}</SectionTitle>
      <p className="whitespace-pre-wrap text-xs leading-5 text-slate-300">
        {renderValue(content[field])}
      </p>
    </div>
  );
}

function ContentList({
  content,
  field,
  title,
}: {
  content: Record<string, unknown>;
  field: string;
  title: string;
}) {
  const value = content[field];
  if (!Array.isArray(value) || value.length === 0) return null;
  return (
    <div className="space-y-1">
      <SectionTitle>{`${title} (${value.length})`}</SectionTitle>
      <ul className="space-y-1 text-[11px] text-slate-300">
        {value.map((item, index) => (
          <li key={index} className="rounded border border-border/50 bg-muted/10 px-2 py-1">
            <span className="mr-1 text-muted-foreground">
              <FileText className="inline h-3 w-3" />
            </span>
            {typeof item === 'string' ? item : renderValue(item).replace(/\n\s*/g, ' · ')}
          </li>
        ))}
      </ul>
    </div>
  );
}
