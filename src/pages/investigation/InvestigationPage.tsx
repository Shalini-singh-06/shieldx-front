import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BrainCircuit,
  Fingerprint,
  ListChecks,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import {
  investigateEvent,
  investigateIndicator,
  type InvestigationResult,
} from '@/services/api/intelligence';
import { ApiError } from '@/services/api/client';
import { formatDateTime } from '@/lib/utils';
import { severityVariant } from '@/components/common/Badges';
import type { Severity } from '@/services/domain-types';

const verdictVariant: Record<string, 'destructive' | 'warning' | 'info' | 'default' | 'muted'> = {
  blocked: 'destructive',
  challenged: 'warning',
  rate_limited: 'warning',
  suspicious: 'info',
  benign: 'default',
};

const severityMap: Record<string, Severity> = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  INFO: 'info',
};

export function InvestigationPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const { can, loading: permissionsLoading, error: permissionsError, refresh: refreshPermissions } =
    usePermissions();
  const canRead = can('security_event:read');
  const { eventId } = useParams<{ eventId?: string }>();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'event' | 'indicator'>(eventId ? 'event' : 'indicator');
  const [eventInput, setEventInput] = useState(eventId ?? '');
  const [ip, setIp] = useState('');
  const [requestId, setRequestId] = useState('');
  const [result, setResult] = useState<InvestigationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(
    async (signal?: AbortSignal, eventOverride?: string) => {
      if (!organizationId || !canRead) return;
      setLoading(true);
      setError(null);
      try {
        const lookupId = (eventOverride ?? eventInput).trim();
        const investigation =
          eventOverride || mode === 'event'
            ? await investigateEvent(organizationId, lookupId, signal)
            : await investigateIndicator(
                organizationId,
                {
                  ...(ip.trim() ? { ip: ip.trim() } : {}),
                  ...(requestId.trim() ? { requestId: requestId.trim() } : {}),
                },
                signal,
              );
        setResult(investigation);
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setResult(null);
        setError(
          failure instanceof ApiError ? failure.message : 'The investigation could not be completed.',
        );
      } finally {
        setLoading(false);
      }
    },
    [canRead, organizationId, mode, eventInput, ip, requestId],
  );

  useEffect(() => {
    if (!eventId || !canRead || !organizationId) return;
    setMode('event');
    setEventInput(eventId);
    const controller = new AbortController();
    void run(controller.signal, eventId);
    return () => controller.abort();
    // Re-run when the route event, signed-in organization or permission resolves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, canRead, organizationId]);

  const submit = () => {
    if (mode === 'event') {
      if (!eventInput.trim()) {
        setError('Enter a security event ID.');
        return;
      }
      navigate(`/investigation/${encodeURIComponent(eventInput.trim())}`);
    } else {
      if (!ip.trim() && !requestId.trim()) {
        setError('Provide an IP address or a request ID.');
        return;
      }
      void run();
    }
  };

  const headerActions = (
    <>
      <Badge variant="info">Live tenant data</Badge>
      {result ? (
        <Button variant="outline" size="sm" onClick={() => setResult(null)}>
          <ArrowLeft className="h-4 w-4" />
          New investigation
        </Button>
      ) : null}
    </>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Investigation"
        description="Explain why traffic was classified by combining recorded events with bot, threat and exception evidence."
        actions={headerActions}
      />

      {permissionsLoading ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <p className="text-xs text-muted-foreground">Checking your access to investigations…</p>
          </CardContent>
        </Card>
      ) : !canRead && permissionsError ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <ErrorState
              compact
              title="Access could not be verified"
              description={permissionsError}
              onRetry={refreshPermissions}
            />
          </CardContent>
        </Card>
      ) : !canRead ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <EmptyState
              icon={ShieldQuestion}
              title="Investigation hidden for your role"
              description="Investigating stored events requires the security_event:read permission. Ask an administrator for access."
            />
          </CardContent>
        </Card>
      ) : result ? (
        <InvestigationView result={result} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Start an investigation</CardTitle>
            <CardDescription>Look up a stored event or search the latest event for an indicator.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                variant={mode === 'event' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setMode('event');
                  setError(null);
                }}
              >
                By event ID
              </Button>
              <Button
                variant={mode === 'indicator' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setMode('indicator');
                  setError(null);
                }}
              >
                By IP / request ID
              </Button>
            </div>

            {mode === 'event' ? (
              <div className="space-y-1.5">
                <Label htmlFor="investigation-event">Security event ID</Label>
                <Input
                  id="investigation-event"
                  value={eventInput}
                  onChange={(event) => setEventInput(event.target.value)}
                  placeholder="00000000-0000-0000-0000-000000000000"
                  className="font-mono"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') submit();
                  }}
                />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="investigation-ip">Source IP</Label>
                  <Input
                    id="investigation-ip"
                    value={ip}
                    onChange={(event) => setIp(event.target.value)}
                    placeholder="203.0.113.10"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="investigation-request">Request ID</Label>
                  <Input
                    id="investigation-request"
                    value={requestId}
                    onChange={(event) => setRequestId(event.target.value)}
                    placeholder="req_..."
                    className="font-mono"
                  />
                </div>
              </div>
            )}

            {error ? <p className="text-[11px] text-rose-300">{error}</p> : null}

            <Button onClick={submit} disabled={loading}>
              <Search className="h-4 w-4" />
              {loading ? 'Investigating…' : 'Investigate'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function InvestigationView({ result }: { result: InvestigationResult }) {
  const { classification, event } = result;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Verdict"
          value={classification.verdict.replace('_', ' ')}
          icon={
            classification.verdict === 'blocked'
              ? ShieldAlert
              : classification.verdict === 'benign'
                ? ShieldCheck
                : ShieldQuestion
          }
          tone={classification.verdict === 'blocked' ? 'rose' : 'amber'}
          hint={`Action ${classification.action}`}
        />
        <StatCard
          label="Intel score"
          value={String(classification.score)}
          icon={BrainCircuit}
          tone="violet"
          hint={classification.intelAction ?? 'No intel action'}
        />
        <StatCard
          label="Primary signals"
          value={String(classification.primarySignalCount)}
          icon={ListChecks}
          tone="sky"
          hint="Behavioural, frequency and indicator"
        />
        <StatCard
          label="Exempt"
          value={classification.exempt ? 'Yes' : 'No'}
          icon={ShieldCheck}
          tone={classification.exempt ? 'emerald' : 'slate'}
          hint="Customer exception or override"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Fingerprint className="h-4 w-4 text-violet-300" />
            Why this decision was made
          </CardTitle>
          <CardDescription>
            {event.method} {event.path} · {event.sourceIp} · {formatDateTime(event.occurredAt)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={verdictVariant[classification.verdict] ?? 'muted'}>
              {classification.verdict.replace('_', ' ')}
            </Badge>
            <Badge variant={severityVariant(severityMap[event.severity] ?? 'info')}>
              {event.severity}
            </Badge>
            {classification.rule ? <Badge variant="muted">{classification.rule}</Badge> : null}
            {event.simulated ? <Badge variant="info">Simulated event</Badge> : null}
          </div>
          <ul className="space-y-2">
            {classification.reasons.map((reason, index) => (
              <li
                key={`${index}-${reason.slice(0, 24)}`}
                className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-[11px] leading-5 text-slate-200"
              >
                {reason}
              </li>
            ))}
          </ul>
          {classification.recommendations.length > 0 ? (
            <div className="rounded-lg border border-sky-400/20 bg-sky-400/[0.05] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-sky-200/80">Recommended next step</p>
              {classification.recommendations.map((recommendation) => (
                <p key={recommendation} className="mt-1 text-[11px] leading-5 text-slate-200">
                  {recommendation}
                </p>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Evidence</CardTitle>
            <CardDescription>Signals and policy matches recorded or reconstructed</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {result.evidence.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  compact
                  icon={Search}
                  title="No evidence recorded"
                  description="This event has no behavioural, bot, threat or exception evidence."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Evidence</TableHead>
                    <TableHead>Detail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.evidence.map((item) => (
                    <TableRow key={`${item.type}-${item.id}`}>
                      <TableCell>
                        <Badge variant="muted">{item.type.replace('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-200">
                        {item.summary}
                        {item.simulated ? (
                          <Badge variant="info" className="ml-2">
                            Simulated
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground">{item.detail}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Enrichment context</CardTitle>
            <CardDescription>Cached metadata and matching rules — never sufficient alone</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.context.ipMetadata.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">No cached IP metadata matched.</p>
            ) : (
              result.context.ipMetadata.map((entry) => (
                <div
                  key={`${entry.cidr}-${entry.asn}`}
                  className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground"
                >
                  <p className="text-slate-200">
                    {entry.country || 'Unknown'} · {entry.asn || 'No ASN'} ·{' '}
                    {entry.asnOrganization || 'Unknown network'}
                  </p>
                  <p>
                    {entry.cidr} · reputation {entry.reputation} · confidence {entry.confidence}
                    {entry.tags.length > 0 ? ` · ${entry.tags.join(', ')}` : ''}
                  </p>
                </div>
              ))
            )}
            {result.context.matchedBotPolicies.length > 0 ? (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Bot policies</p>
                {result.context.matchedBotPolicies.map((policy) => (
                  <p key={policy.id} className="text-[11px] text-slate-200">
                    {policy.name} · {policy.action} · score {policy.score}
                  </p>
                ))}
              </div>
            ) : null}
            {result.context.matchedBotSources.length > 0 ? (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Bot sources</p>
                {result.context.matchedBotSources.map((source) => (
                  <p key={source.id} className="text-[11px] text-slate-200">
                    {source.name} {source.verified ? '(verified)' : '(unverified)'}
                  </p>
                ))}
              </div>
            ) : null}
            {result.context.matchingExceptions.length > 0 ? (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Exceptions</p>
                {result.context.matchingExceptions.map((exception) => (
                  <p key={exception.id} className="text-[11px] text-emerald-300/90">
                    {exception.name} · {exception.matchType} {exception.value}
                  </p>
                ))}
              </div>
            ) : null}
            {result.context.matchedIndicators.length > 0 ? (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Indicators</p>
                {result.context.matchedIndicators.map((indicator) => (
                  <p key={indicator.id} className="font-mono text-[11px] text-rose-300/90">
                    {indicator.type} {indicator.value}
                    {indicator.simulated ? ' (simulated)' : ''}
                  </p>
                ))}
              </div>
            ) : null}
            <p className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2 text-[10px] leading-4 text-muted-foreground">
              {result.notice}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Related events</CardTitle>
          <CardDescription>Events sharing the same request ID or source around this timestamp</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {result.relatedEvents.length === 0 ? (
            <div className="p-4">
              <EmptyState
                compact
                icon={Search}
                title="No related events"
                description="No other events share this request or source within the hour."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Path</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Rule</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.relatedEvents.map((related) => (
                  <TableRow key={related.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(related.occurredAt)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-300">{related.sourceIp}</TableCell>
                    <TableCell className="max-w-xs truncate font-mono text-xs text-slate-300">
                      {related.path}
                    </TableCell>
                    <TableCell className="text-xs text-slate-300">{related.action}</TableCell>
                    <TableCell>
                      <Badge variant={severityVariant(severityMap[related.severity] ?? 'info')}>
                        {related.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{related.ruleId}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
