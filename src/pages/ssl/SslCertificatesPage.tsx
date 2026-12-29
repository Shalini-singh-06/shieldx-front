import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileWarning,
  Globe2,
  KeyRound,
  RefreshCw,
  Search,
  ServerCrash,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  TimerOff,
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
import { Switch } from '@/components/ui/switch';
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
import { formatDate, formatDateTime, formatNumber } from '@/lib/utils';
import {
  CHANGE_LABELS,
  CHANGE_VARIANTS,
  SSL_STATUS_ORDER,
  isCertificateFailure,
  largestThreshold,
  remainingDaysLabel,
  statusExplanation,
  statusLabel,
  statusVariant,
  thresholdLabel,
} from '@/lib/ssl';
import {
  fetchSslOverview,
  fetchSslSettings,
  fetchSslTargets,
  recheckSslTarget,
  recheckSslTargets,
  updateSslSettings,
  type SslExpiryFilter,
  type SslMonitorStatus,
  type SslOverview,
  type SslTarget,
  type SslTargetQuery,
} from '@/services/api/sslIntelligence';
import { fetchWebsites, type ApiWebsite } from '@/services/api/websites';

const STATUS_FILTERS: Array<{ value: 'ALL' | SslMonitorStatus; label: string }> = [
  { value: 'ALL', label: 'All statuses' },
  ...SSL_STATUS_ORDER.map((status) => ({ value: status, label: statusLabel(status) })),
];

const EXPIRY_FILTERS: Array<{ value: SslExpiryFilter; label: string }> = [
  { value: 'ALL', label: 'Any expiry window' },
  { value: 'WITHIN_30', label: 'Expiring ≤ 30 days' },
  { value: 'WITHIN_14', label: 'Expiring ≤ 14 days' },
  { value: 'WITHIN_7', label: 'Expiring ≤ 7 days' },
  { value: 'EXPIRED', label: 'Expired' },
];

export function SslCertificatesPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canWrite = can('domain:write');

  const [websiteFilter, setWebsiteFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SslMonitorStatus>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<SslExpiryFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [recheckingId, setRecheckingId] = useState<string | null>(null);
  const [bulkChecking, setBulkChecking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const query = useMemo<SslTargetQuery>(
    () => ({
      websiteId: websiteFilter === 'ALL' ? undefined : websiteFilter,
      status: statusFilter === 'ALL' ? undefined : statusFilter,
      expiry: expiryFilter,
      search: search || undefined,
      limit: 200,
    }),
    [websiteFilter, statusFilter, expiryFilter, search],
  );

  const overview = useApiResource<SslOverview>(
    organizationId ? `${organizationId}:ssl:overview` : null,
    (signal) => fetchSslOverview(organizationId as string, signal),
  );

  const targets = useApiResource(
    organizationId ? `${organizationId}:ssl:targets:${JSON.stringify(query)}` : null,
    (signal) => fetchSslTargets(organizationId as string, query, signal),
  );

  const websites = useApiResource<ApiWebsite[]>(
    organizationId ? `${organizationId}:ssl:websites` : null,
    async (signal) => (await fetchWebsites(organizationId as string, { limit: 200 }, signal)).items,
  );

  const summary = overview.data?.summary;
  const monitoringActive = (summary?.monitoringActive ?? 0) > 0;
  const items = targets.data?.items ?? [];

  const refresh = useCallback(() => {
    overview.refresh();
    targets.refresh();
  }, [overview, targets]);

  async function handleRecheck(target: SslTarget) {
    if (!organizationId) return;
    setRecheckingId(target.id);
    try {
      await recheckSslTarget(organizationId, target.id);
      toast.success(`Rechecked ${target.hostname}`);
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The recheck failed');
    } finally {
      setRecheckingId(null);
    }
  }

  async function handleRecheckAll() {
    if (!organizationId) return;
    setBulkChecking(true);
    try {
      const result = await recheckSslTargets(organizationId, {
        websiteId: websiteFilter === 'ALL' ? undefined : websiteFilter,
      });
      toast.success(
        `Completed ${result.completed} of ${result.requested} checks`,
      );
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The recheck failed');
    } finally {
      setBulkChecking(false);
    }
  }

  function applySearch() {
    setSearch(searchInput.trim());
  }

  const triageMessages: Array<{ tone: 'warning' | 'info'; icon: typeof AlertTriangle; text: string }> =
    [];
  if (summary) {
    const certIssues = summary.expired + summary.invalid + summary.chainInvalid;
    if (certIssues > 0) {
      triageMessages.push({
        tone: 'warning',
        icon: AlertTriangle,
        text: `${certIssues} certificate${certIssues === 1 ? '' : 's'} failed validation (expired, mismatched or untrusted chain). These are certificate problems, not monitoring errors.`,
      });
    }
    if (summary.monitoringErrors > 0) {
      triageMessages.push({
        tone: 'info',
        icon: ServerCrash,
        text: `${summary.monitoringErrors} hostname${summary.monitoringErrors === 1 ? '' : 's'} could not be checked because of a DNS, timeout or handshake failure. ShieldX does not treat these as invalid certificates.`,
      });
    }
    if (!monitoringActive && summary.totalDomains > 0) {
      triageMessages.push({
        tone: 'info',
        icon: ShieldAlert,
        text: 'No successful TLS check has been recorded yet, so certificate monitoring is not active. Run a manual recheck to begin.',
      });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="SSL & Certificates"
        description="Live TLS observations for domains you have registered. Status combines expiry, hostname match and trusted-chain validation — a network failure is never reported as an invalid certificate."
        meta={
          <Badge variant={monitoringActive ? 'default' : 'muted'}>
            {monitoringActive ? 'Monitoring active' : 'Monitoring pending'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
              disabled={permissionsLoading}
            >
              <Settings2 className="mr-1.5 h-3.5 w-3.5" />
              Thresholds
            </Button>
            {canWrite ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRecheckAll}
                disabled={bulkChecking || items.length === 0}
              >
                <RefreshCw
                  className={`mr-1.5 h-3.5 w-3.5 ${bulkChecking ? 'animate-spin' : ''}`}
                />
                Recheck visible
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={refresh} disabled={targets.loading}>
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${targets.loading ? 'animate-spin' : ''}`}
              />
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
              label="Monitored domains"
              value={formatNumber(summary.totalDomains)}
              icon={Globe2}
              tone="sky"
              hint={`${formatNumber(summary.monitoringActive)} with a successful check`}
            />
            <StatCard
              label="Valid"
              value={formatNumber(summary.valid)}
              icon={CheckCircle2}
              tone="emerald"
              hint="Hostname, chain and validity all pass"
            />
            <StatCard
              label="Expiring ≤ 30 days"
              value={formatNumber(summary.expiringWithin30Days)}
              icon={CalendarClock}
              tone="amber"
              hint={`${formatNumber(summary.expiringWithin7Days)} within 7 days`}
            />
            <StatCard
              label="Expired"
              value={formatNumber(summary.expired)}
              icon={TimerOff}
              tone="rose"
              hint="Browsers reject these connections"
            />
            <StatCard
              label="Invalid / untrusted"
              value={formatNumber(summary.invalid + summary.chainInvalid)}
              icon={FileWarning}
              tone="rose"
              hint={`${formatNumber(summary.invalid)} hostname · ${formatNumber(summary.chainInvalid)} chain`}
            />
            <StatCard
              label="Monitoring errors"
              value={formatNumber(summary.monitoringErrors)}
              icon={ServerCrash}
              tone="slate"
              hint="DNS, timeout or handshake — not a verdict"
            />
          </div>
        ) : null}
      </DataState>

      {triageMessages.length > 0 ? (
        <div className="space-y-2">
          {triageMessages.map((message) => {
            const Icon = message.icon;
            const tone =
              message.tone === 'warning'
                ? 'border-amber-400/25 bg-amber-400/[0.07] text-amber-100/90'
                : 'border-sky-400/25 bg-sky-400/[0.06] text-sky-100/85';
            return (
              <div key={message.text} className={`flex items-start gap-3 rounded-xl border p-4 ${tone}`}>
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="text-xs leading-5">{message.text}</p>
              </div>
            );
          })}
        </div>
      ) : null}

      {overview.data && overview.data.upcomingExpirations.length > 0 ? (
        <UpcomingExpirations
          targets={overview.data.upcomingExpirations}
          threshold={largestThreshold(overview.data.thresholds)}
        />
      ) : null}

      <Card>
        <CardHeader className="flex-row flex-wrap items-end justify-between gap-3 pb-3">
          <div>
            <CardTitle className="text-base">Monitored certificates</CardTitle>
            <CardDescription>
              {formatNumber(targets.data?.total ?? 0)} domain
              {(targets.data?.total ?? 0) === 1 ? '' : 's'} ·{' '}
              {overview.data?.lastCheckAt
                ? `last observation ${formatDateTime(overview.data.lastCheckAt)}`
                : 'no observations yet'}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={websiteFilter} onValueChange={setWebsiteFilter}>
              <SelectTrigger className="h-9 w-[190px]" aria-label="Filter by website">
                <SelectValue placeholder="All websites" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All websites</SelectItem>
                {(websites.data ?? []).map((website) => (
                  <SelectItem key={website.id} value={website.id}>
                    {website.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'ALL' | SslMonitorStatus)}
            >
              <SelectTrigger className="h-9 w-[170px]" aria-label="Filter by certificate status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={expiryFilter}
              onValueChange={(value) => setExpiryFilter(value as SslExpiryFilter)}
            >
              <SelectTrigger className="h-9 w-[180px]" aria-label="Filter by expiry window">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPIRY_FILTERS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1.5">
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') applySearch();
                }}
                placeholder="Search domain or issuer"
                className="h-9 w-[210px]"
                aria-label="Search domain"
              />
              <Button variant="outline" size="sm" onClick={applySearch}>
                <Search className="mr-1.5 h-3.5 w-3.5" />
                Search
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          <DataState loading={targets.loading && !targets.data} error={targets.error} onRetry={targets.refresh}>
            {items.length === 0 ? (
              <div className="px-6 pb-6">
                <EmptyState
                  compact
                  icon={ShieldCheck}
                  title="No certificates match this view"
                  description={
                    (targets.data?.total ?? 0) === 0
                      ? 'Register a website or verify a custom domain to start SSL monitoring. ShieldX only checks domains you have explicitly registered.'
                      : 'Adjust the website, status or expiry filters to see other certificates.'
                  }
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Domain</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Issuer</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>TLS / Key</TableHead>
                    <TableHead>Last checked</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((target) => (
                    <TableRow key={target.id}>
                      <TableCell>
                        <Link
                          to={`/ssl-certificates/${target.id}`}
                          className="group inline-flex items-center gap-1 font-medium text-slate-100 hover:text-white"
                        >
                          {target.hostname}
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                        </Link>
                        <div className="text-[10px] text-muted-foreground">
                          {target.website.name} · :{target.port}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(target.status)}>{statusLabel(target.status)}</Badge>
                        {target.latest?.changeType && target.latest.changeType !== 'NONE' ? (
                          <div className="mt-1">
                            <Badge variant={CHANGE_VARIANTS[target.latest.changeType]}>
                              {CHANGE_LABELS[target.latest.changeType]}
                            </Badge>
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <span className="line-clamp-2 text-xs text-slate-300">
                          {target.lastIssuer ?? '—'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-slate-200">
                          {remainingDaysLabel(target.lastRemainingDays)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {formatDate(target.lastValidTo)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-slate-200">
                          {target.latest?.tlsVersion ?? '—'}
                          {target.latest?.signatureAlgorithm
                            ? ` · ${target.latest.signatureAlgorithm}`
                            : ''}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {target.latest?.publicKeyAlgorithm
                            ? `${target.latest.publicKeyAlgorithm}${
                                target.latest.publicKeyBits
                                  ? ` ${target.latest.publicKeyBits}-bit`
                                  : ''
                              }`
                            : '—'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs text-slate-200">
                          {target.lastCheckedAt ? formatDateTime(target.lastCheckedAt) : 'Never'}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {target.monitoringActive ? 'Successful check recorded' : 'No successful check'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRecheck(target)}
                              disabled={recheckingId === target.id}
                              title="Run a manual TLS check"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${
                                  recheckingId === target.id ? 'animate-spin' : ''
                                }`}
                              />
                            </Button>
                          ) : null}
                          <Button variant="ghost" size="sm" asChild>
                            <Link to={`/ssl-certificates/${target.id}`} title="Open certificate detail">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataState>
        </CardContent>
      </Card>

      {organizationId ? (
        <SslSettingsDialog
          organizationId={organizationId}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          onSaved={() => {
            overview.refresh();
            targets.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function UpcomingExpirations({
  targets,
  threshold,
}: {
  targets: SslTarget[];
  threshold: number;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="h-4 w-4 text-amber-300" />
          Upcoming expirations
        </CardTitle>
        <CardDescription>
          Trusted certificates inside the {thresholdLabel(threshold)} warning window. Warnings are
          sent once per threshold crossing, not on every scheduled check.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {targets.map((target) => (
            <Link
              key={target.id}
              to={`/ssl-certificates/${target.id}`}
              className="group flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5 transition-colors hover:border-amber-400/40 hover:bg-amber-400/[0.06]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-100">{target.hostname}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {target.lastIssuer ?? 'Issuer not recorded'}
                </p>
              </div>
              <div className="ml-3 shrink-0 text-right">
                <p className="text-xs font-medium text-amber-200">
                  {remainingDaysLabel(target.lastRemainingDays)}
                </p>
                <p className="text-[10px] text-muted-foreground">{formatDate(target.lastValidTo)}</p>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SslSettingsDialog({
  organizationId,
  open,
  onOpenChange,
  onSaved,
}: {
  organizationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const settings = useApiResource(
    open ? `${organizationId}:ssl:settings` : null,
    (signal) => fetchSslSettings(organizationId, signal),
  );
  const [thresholds, setThresholds] = useState('30, 14, 7, 1');
  const [intervalHours, setIntervalHours] = useState('6');
  const [notifications, setNotifications] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data) {
      setThresholds(settings.data.warningThresholdDays.join(', '));
      setIntervalHours(String(Math.round(settings.data.checkIntervalSeconds / 3600)));
      setNotifications(settings.data.notificationsEnabled);
    }
  }, [settings.data]);

  async function save() {
    const parsed = thresholds
      .split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isFinite(value) && value >= 1 && value <= 365);
    if (parsed.length === 0) {
      toast.error('Enter at least one warning threshold in days');
      return;
    }
    const hours = Number(intervalHours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 168) {
      toast.error('Check interval must be between 1 and 168 hours');
      return;
    }
    setSaving(true);
    try {
      await updateSslSettings(organizationId, {
        warningThresholdDays: parsed,
        checkIntervalSeconds: Math.round(hours * 3600),
        notificationsEnabled: notifications,
      });
      toast.success('SSL monitoring settings saved');
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>SSL monitoring thresholds</DialogTitle>
          <DialogDescription>
            Warning thresholds control when a trusted certificate is reported as expiring soon.
            Notifications fire once per threshold crossing.
          </DialogDescription>
        </DialogHeader>
        <DataState loading={settings.loading && !settings.data} error={settings.error} onRetry={settings.refresh}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ssl-thresholds">Warning thresholds (days, comma separated)</Label>
              <Input
                id="ssl-thresholds"
                value={thresholds}
                onChange={(event) => setThresholds(event.target.value)}
                placeholder="30, 14, 7, 1"
              />
              <p className="text-[11px] text-muted-foreground">
                Defaults to 30, 14, 7 and 1 day. Values are normalized to a unique descending list.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ssl-interval">Scheduled check interval (hours)</Label>
              <Input
                id="ssl-interval"
                type="number"
                min={1}
                max={168}
                value={intervalHours}
                onChange={(event) => setIntervalHours(event.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                How often each target is rechecked by the scheduler. Manual rechecks are separate.
              </p>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5">
              <div className="pr-4">
                <p className="text-sm font-medium text-slate-100">Expiry notifications</p>
                <p className="text-[11px] text-muted-foreground">
                  Create an in-app notification when certificates cross a threshold or fail validation.
                </p>
              </div>
              <Switch checked={notifications} onCheckedChange={setNotifications} />
            </div>
          </div>
        </DataState>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || settings.loading}>
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
