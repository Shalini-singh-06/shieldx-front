import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Clock3,
  Copy,
  Fingerprint,
  KeyRound,
  Layers,
  Link2,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  TimerOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { formatDate, formatDateTime } from '@/lib/utils';
import {
  CHANGE_LABELS,
  CHANGE_VARIANTS,
  SOURCE_LABELS,
  isCertificateFailure,
  remainingDaysLabel,
  statusExplanation,
  statusLabel,
  statusVariant,
} from '@/lib/ssl';
import {
  fetchSslTarget,
  recheckSslTarget,
  type SslChainEntry,
  type SslTargetDetail,
} from '@/services/api/sslIntelligence';

export function SslCertificateDetailPage() {
  const { targetId } = useParams<{ targetId: string }>();
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading } = usePermissions();
  const canWrite = can('domain:write');
  const [rechecking, setRechecking] = useState(false);

  const detail = useApiResource<SslTargetDetail>(
    organizationId && targetId ? `${organizationId}:ssl:detail:${targetId}` : null,
    (signal) => fetchSslTarget(organizationId as string, targetId as string, signal),
  );

  async function handleRecheck() {
    if (!organizationId || !targetId) return;
    setRechecking(true);
    try {
      await recheckSslTarget(organizationId, targetId);
      toast.success('TLS check completed');
      detail.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The recheck failed');
    } finally {
      setRechecking(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-2 mb-2">
          <Link to="/ssl-certificates">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            All certificates
          </Link>
        </Button>
      </div>

      <DataState
        loading={detail.loading && !detail.data}
        error={detail.error}
        onRetry={detail.refresh}
      >
        {detail.data ? (
          <DetailBody
            data={detail.data}
            canWrite={canWrite && !permissionsLoading}
            rechecking={rechecking}
            onRecheck={handleRecheck}
          />
        ) : (
          <EmptyState
            icon={ShieldX}
            title="Certificate target not found"
            description="This domain is not registered to your organization or has been disabled."
          />
        )}
      </DataState>
    </div>
  );
}

function DetailBody({
  data,
  canWrite,
  rechecking,
  onRecheck,
}: {
  data: SslTargetDetail;
  canWrite: boolean;
  rechecking: boolean;
  onRecheck: () => void;
}) {
  const { target, history, previousCertificate } = data;
  const latest = target.latest;
  const certFailure = isCertificateFailure(target.status);
  const monitoringError = target.status === 'MONITORING_ERROR';

  return (
    <>
      <PageHeader
        title={target.hostname}
        description={`${target.website.name} · ${SOURCE_LABELS[target.source]} · port ${target.port}`}
        meta={<Badge variant={statusVariant(target.status)}>{statusLabel(target.status)}</Badge>}
        actions={
          canWrite ? (
            <Button variant="outline" size="sm" onClick={onRecheck} disabled={rechecking}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${rechecking ? 'animate-spin' : ''}`} />
              Recheck now
            </Button>
          ) : null
        }
      />

      <div
        className={`flex items-start gap-3 rounded-xl border p-4 ${
          certFailure
            ? 'border-rose-400/30 bg-rose-400/[0.07] text-rose-100/90'
            : monitoringError
              ? 'border-sky-400/25 bg-sky-400/[0.06] text-sky-100/85'
              : 'border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-100/85'
        }`}
      >
        {certFailure ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        ) : monitoringError ? (
          <ServerCrash className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{statusLabel(target.status)}</p>
          <p className="text-xs leading-5">
            {monitoringError && latest?.errorMessage
              ? `${latest.errorMessage}. ShieldX could not complete the TLS check; this is not a certificate verdict.`
              : statusExplanation(target.status)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Certificate</CardTitle>
            <CardDescription>
              Public metadata only. ShieldX never stores private keys or credentials.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {latest ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Info label="Subject" value={latest.subject} mono />
                  <Info label="Issuer" value={latest.issuer} mono />
                  <Info label="Common name" value={latest.commonName} mono />
                  <Info
                    label="Valid from"
                    value={latest.validFrom ? formatDate(latest.validFrom) : null}
                    icon={<CalendarClock className="h-3 w-3" />}
                  />
                  <Info
                    label="Valid until"
                    value={latest.validTo ? formatDate(latest.validTo) : null}
                    hint={remainingDaysLabel(latest.remainingDays)}
                    icon={<Clock3 className="h-3 w-3" />}
                  />
                  <Info
                    label="Signature algorithm"
                    value={latest.signatureAlgorithm}
                    icon={<BadgeCheck className="h-3 w-3" />}
                  />
                  <Info
                    label="Public key"
                    value={
                      latest.publicKeyAlgorithm
                        ? `${latest.publicKeyAlgorithm}${
                            latest.publicKeyBits ? ` ${latest.publicKeyBits}-bit` : ''
                          }`
                        : null
                    }
                    icon={<KeyRound className="h-3 w-3" />}
                  />
                  <Info label="TLS version" value={latest.tlsVersion} icon={<Layers className="h-3 w-3" />} />
                  <Info label="Cipher" value={latest.cipherName} mono />
                  <Info label="Serial number" value={latest.serialNumber} mono copyable />
                  <Info
                    label="SHA-256 fingerprint"
                    value={latest.fingerprintSha256}
                    mono
                    copyable
                    icon={<Fingerprint className="h-3 w-3" />}
                  />
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Subject alternative names
                  </p>
                  {latest.sans.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No SAN entries recorded.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {latest.sans.map((san) => (
                        <Badge key={san} variant="outline" className="font-mono">
                          {san}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
                  {latest.subject || latest.fingerprintSha256 ? (
                    <>
                      <VerificationPill
                        ok={latest.hostnameVerified}
                        label="Hostname match"
                        failLabel="Hostname mismatch"
                      />
                      <VerificationPill
                        ok={latest.chainValid}
                        label="Trusted chain"
                        failLabel="Untrusted chain"
                      />
                      {latest.trustError ? (
                        <Badge variant="destructive" className="max-w-full truncate">
                          {latest.trustError}
                        </Badge>
                      ) : null}
                    </>
                  ) : (
                    <Badge variant="muted">
                      Verification not evaluated — the last check captured no certificate
                    </Badge>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                No certificate was captured. This usually means the last check could not complete.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Monitoring</CardTitle>
            <CardDescription>Check cadence and observation summary.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <Row label="Monitoring active" value={target.monitoringActive ? 'Yes' : 'No'} />
            <Row label="Last check" value={formatDateTime(target.lastCheckedAt)} />
            <Row
              label="Last successful check"
              value={formatDateTime(target.lastSuccessfulCheckAt)}
            />
            <Row label="Consecutive failures" value={String(target.consecutiveFailures)} />
            <Row label="Scheduled interval" value={`${Math.round(data.settings.checkIntervalSeconds / 3600)}h`} />
            <Row
              label="Warning thresholds"
              value={data.settings.warningThresholdDays.map((day) => `${day}d`).join(' · ')}
            />
            <Row
              label="Notifications"
              value={data.settings.notificationsEnabled ? 'Enabled' : 'Disabled'}
            />
            {latest ? (
              <>
                <div className="border-t border-border/70 pt-3">
                  <Row label="Trigger" value={latest.trigger === 'MANUAL' ? 'Manual' : 'Scheduled'} />
                  <Row label="Checked at" value={formatDateTime(latest.checkedAt)} />
                  <Row
                    label="Duration"
                    value={latest.durationMs != null ? `${latest.durationMs} ms` : '—'}
                  />
                  <Row
                    label="Resolved addresses"
                    value={
                      latest.resolvedAddresses.length > 0
                        ? latest.resolvedAddresses.join(', ')
                        : '—'
                    }
                  />
                </div>
                {latest.changeType !== 'NONE' ? (
                  <div className="border-t border-border/70 pt-3">
                    <Badge variant={CHANGE_VARIANTS[latest.changeType]}>
                      {CHANGE_LABELS[latest.changeType]}
                    </Badge>
                    {previousCertificate ? (
                      <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                        Previous certificate observed {formatDateTime(previousCertificate.checkedAt)}
                        {previousCertificate.validTo
                          ? `, valid until ${formatDate(previousCertificate.validTo)}`
                          : ''}
                        .
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChainCard chain={latest?.chain ?? []} chainValid={latest?.chainValid ?? false} />
        <HistoryCard history={history} total={data.historyTotal} />
      </div>
    </>
  );
}

function ChainCard({ chain, chainValid }: { chain: SslChainEntry[]; chainValid: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Link2 className="h-4 w-4 text-sky-300" />
          Certificate chain
        </CardTitle>
        <CardDescription>
          Leaf to root as presented by the server. Trust is verified against the operating system
          trust store.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {chain.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No chain was captured for the last successful handshake.
          </p>
        ) : (
          <ol className="space-y-2">
            {chain.map((entry, index) => (
              <li key={entry.fingerprintSha256 ?? `${index}`}>
                <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      {index === 0 ? 'Leaf certificate' : index === chain.length - 1 ? 'Root' : `Intermediate ${index}`}
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {entry.trustedRoot ? <Badge variant="default">Trusted root</Badge> : null}
                      {entry.isCA ? <Badge variant="outline">CA</Badge> : null}
                      {entry.selfSigned ? <Badge variant="warning">Self-signed</Badge> : null}
                    </div>
                  </div>
                  <p className="mt-1.5 break-all font-mono text-[11px] text-slate-200">
                    {entry.subject ?? 'Unknown subject'}
                  </p>
                  <p className="break-all text-[10px] text-muted-foreground">
                    Issuer: {entry.issuer ?? 'Unknown'}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {entry.validFrom ? formatDate(entry.validFrom) : '—'} →{' '}
                    {entry.validTo ? formatDate(entry.validTo) : '—'}
                  </p>
                </div>
                {index < chain.length - 1 ? (
                  <div className="flex justify-center py-1 text-muted-foreground">
                    <ArrowRight className="h-3.5 w-3.5 rotate-90" />
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        <div className="mt-3">
          {chain.length === 0 ? (
            <Badge variant="muted">Chain validation was not evaluated</Badge>
          ) : (
            <VerificationPill
              ok={chainValid}
              label="Chain validates against trusted roots"
              failLabel="Chain does not validate against trusted roots"
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function HistoryCard({
  history,
  total,
}: {
  history: SslTargetDetail['history'];
  total: number;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Check history</CardTitle>
        <CardDescription>
          {total} recorded observation{total === 1 ? '' : 's'}. Every scheduled and manual check is
          kept so status changes and certificate swaps are auditable.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {history.length === 0 ? (
          <div className="px-6 pb-6">
            <EmptyState
              compact
              icon={Clock3}
              title="No checks recorded yet"
              description="Run a manual recheck to create the first observation for this domain."
            />
          </div>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Trigger</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="text-xs text-slate-200">{formatDateTime(row.checkedAt)}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {row.durationMs != null ? `${row.durationMs} ms` : '—'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(row.status)}>{statusLabel(row.status)}</Badge>
                      {row.errorCode ? (
                        <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                          {row.errorCode}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {row.changeType !== 'NONE' ? (
                        <Badge variant={CHANGE_VARIANTS[row.changeType]}>
                          {CHANGE_LABELS[row.changeType]}
                        </Badge>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">No change</span>
                      )}
                    </TableCell>
                    <TableCell className="text-[11px] text-slate-300">
                      {row.trigger === 'MANUAL' ? 'Manual' : 'Scheduled'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Info({
  label,
  value,
  hint,
  mono,
  copyable,
  icon,
}: {
  label: string;
  value: string | null | undefined;
  hint?: string;
  mono?: boolean;
  copyable?: boolean;
  icon?: React.ReactNode;
}) {
  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy');
    }
  }

  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {icon}
        {label}
      </p>
      <div className="flex items-start gap-1.5">
        <p
          className={`min-w-0 break-all text-xs text-slate-200 ${mono ? 'font-mono' : ''}`}
          title={value ?? undefined}
        >
          {value && value.length > 0 ? value : '—'}
        </p>
        {copyable && value ? (
          <button
            type="button"
            onClick={copy}
            className="mt-0.5 shrink-0 text-muted-foreground hover:text-slate-200"
            aria-label={`Copy ${label}`}
          >
            <Copy className="h-3 w-3" />
          </button>
        ) : null}
      </div>
      {hint ? <p className="text-[10px] text-amber-200/80">{hint}</p> : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] break-words text-right text-slate-200">{value}</span>
    </div>
  );
}

function VerificationPill({
  ok,
  label,
  failLabel,
}: {
  ok: boolean;
  label: string;
  failLabel: string;
}) {
  return (
    <Badge variant={ok ? 'default' : 'destructive'}>
      {ok ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
      {ok ? label : failLabel}
    </Badge>
  );
}
