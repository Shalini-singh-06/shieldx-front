import { useState } from 'react';
import { Download, FileBarChart, FileSpreadsheet, FileText, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  EXECUTIVE_TEMPLATE_OPTIONS,
  createExecutiveReport,
  deleteExecutiveReport,
  downloadExecutiveReport,
  fetchExecutiveReports,
  templateLabel,
  type ExecutiveReport,
  type ExecutiveReportTemplate,
} from '@/services/api/executive';
import { ENVIRONMENT_OPTIONS, type ApiEnvironment } from '@/services/api/websites';
import { useExecutiveWebsites } from '@/components/executive/useExecutiveWebsites';
import { downloadBlob, formatDateTime } from '@/lib/utils';

const PERIOD_OPTIONS: Array<{ value: string; label: string; days: number }> = [
  { value: '7', label: 'Last 7 days (weekly)', days: 7 },
  { value: '30', label: 'Last 30 days (monthly)', days: 30 },
  { value: '90', label: 'Last 90 days (quarterly)', days: 90 },
];

export function ExecutiveReportsPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can } = usePermissions();
  const canWrite = can('report:write');
  const websites = useExecutiveWebsites(organizationId);
  const [refreshKey, setRefreshKey] = useState(0);
  const [genOpen, setGenOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const reports = useApiResource(
    organizationId ? `${organizationId}:executive:reports:${refreshKey}` : null,
    (signal) => fetchExecutiveReports(organizationId as string, { limit: 100 }, signal),
  );

  async function handleDownload(report: ExecutiveReport, format: 'pdf' | 'csv') {
    if (!organizationId) return;
    try {
      const { blob, filename } = await downloadExecutiveReport(organizationId, report.id, format);
      downloadBlob(filename ?? `${report.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.${format}`, blob);
    } catch (failure) {
      toast.error(messageFromError(failure));
    }
  }

  async function handleDelete(report: ExecutiveReport) {
    if (!organizationId) return;
    try {
      await deleteExecutiveReport(organizationId, report.id);
      toast.success('Report deleted');
      setRefreshKey((value) => value + 1);
    } catch (failure) {
      toast.error(messageFromError(failure));
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Executive Reports"
        description="Generate board-ready weekly, monthly, quarterly and posture reports as PDF or CSV. Reports are stored in the organization and can be downloaded or deleted."
        actions={
          canWrite ? (
            <Button onClick={() => setGenOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              Generate report
            </Button>
          ) : undefined
        }
      />

      <DataState loading={reports.loading} error={reports.error} onRetry={reports.refresh}>
        {reports.data ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileBarChart className="h-4 w-4 text-sky-300" />
                Stored executive reports
              </CardTitle>
              <CardDescription>{reports.data.total} report(s) stored for this organization</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {reports.data.items.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={FileBarChart}
                    title="No executive reports yet"
                    description="Generate a report to create a downloadable, point-in-time snapshot of posture, incidents and compliance."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report</TableHead>
                      <TableHead>Template</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead>Format</TableHead>
                      <TableHead className="hidden md:table-cell">Generated</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.data.items.map((report) => (
                      <TableRow key={report.id}>
                        <TableCell className="max-w-xs">
                          <p className="truncate font-medium text-white">{report.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {report.websiteId ? 'Single website' : 'Whole organization'}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {templateLabel(report.executiveTemplate)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {report.rangeStart.slice(0, 10)} → {report.rangeEnd.slice(0, 10)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="muted">{report.format}</Badge>
                        </TableCell>
                        <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground md:table-cell">
                          {formatDateTime(report.generatedAt ?? report.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => handleDownload(report, 'pdf')}>
                              <FileText className="mr-1 h-3.5 w-3.5" />
                              PDF
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDownload(report, 'csv')}>
                              <FileSpreadsheet className="mr-1 h-3.5 w-3.5" />
                              CSV
                            </Button>
                            {canWrite ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-rose-300"
                                onClick={() => handleDelete(report)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ) : null}
      </DataState>

      {organizationId ? (
        <GenerateReportDialog
          organizationId={organizationId}
          websites={websites.map((website) => ({ id: website.id, name: website.name }))}
          open={genOpen}
          onOpenChange={setGenOpen}
          onCreated={() => {
            setGenOpen(false);
            setRefreshKey((value) => value + 1);
          }}
          busy={busy}
          setBusy={setBusy}
        />
      ) : null}
    </div>
  );
}

function GenerateReportDialog({
  organizationId,
  websites,
  open,
  onOpenChange,
  onCreated,
  busy,
  setBusy,
}: {
  organizationId: string;
  websites: Array<{ id: string; name: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const [template, setTemplate] = useState<ExecutiveReportTemplate>('WEEKLY_SUMMARY');
  const [period, setPeriod] = useState('7');
  const [format, setFormat] = useState<'PDF' | 'CSV'>('PDF');
  const [websiteId, setWebsiteId] = useState<string>('all');
  const [environment, setEnvironment] = useState<string>('all');
  const [name, setName] = useState('');

  async function handleGenerate() {
    setBusy(true);
    try {
      await createExecutiveReport(organizationId, {
        template,
        format,
        days: Number(period),
        ...(name ? { name } : {}),
        ...(websiteId !== 'all' ? { websiteId } : {}),
        ...(environment !== 'all' ? { environment: environment as ApiEnvironment } : {}),
      });
      toast.success('Executive report generated');
      onCreated();
    } catch (failure) {
      toast.error(messageFromError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Generate executive report</DialogTitle>
          <DialogDescription>
            Creates a point-in-time snapshot. Figures come from stored data for the selected period.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="space-y-1.5">
            <Label>Template</Label>
            <Select value={template} onValueChange={(value) => setTemplate(value as ExecutiveReportTemplate)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXECUTIVE_TEMPLATE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              {EXECUTIVE_TEMPLATE_OPTIONS.find((option) => option.value === template)?.description}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Period</Label>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIOD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Format</Label>
              <Select value={format} onValueChange={(value) => setFormat(value as 'PDF' | 'CSV')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PDF">PDF</SelectItem>
                  <SelectItem value="CSV">CSV</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Website</Label>
              <Select value={websiteId} onValueChange={setWebsiteId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Whole organization</SelectItem>
                  {websites.map((website) => (
                    <SelectItem key={website.id} value={website.id}>
                      {website.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Environment</Label>
              <Select value={environment} onValueChange={setEnvironment}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All environments</SelectItem>
                  {ENVIRONMENT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Report name (optional)</Label>
            <Input placeholder="Auto-generated if left blank" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleGenerate} disabled={busy}>
            <Download className="mr-1 h-3.5 w-3.5" />
            {busy ? 'Generating…' : 'Generate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
