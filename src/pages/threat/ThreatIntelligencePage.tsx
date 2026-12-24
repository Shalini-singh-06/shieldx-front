import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Globe2,
  Radar,
  RefreshCw,
  Search,
  ShieldQuestion,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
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
import { DataState } from '@/components/common/DataState';
import { EmptyState } from '@/components/common/EmptyState';
import { SearchInput } from '@/components/common/SearchInput';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState } from '@/components/common/ErrorState';
import { useAuth } from '@/auth/AuthProvider';
import {
  fetchFeedFreshness,
  fetchThreatFeeds,
  fetchThreatIndicators,
  lookupReputation,
  refreshThreatFeed,
  type FeedFreshness,
  type LiveThreatFeed,
  type LiveThreatIndicator,
  type ReputationResult,
} from '@/services/api/intelligence';
import { ApiError } from '@/services/api/client';
import type { Severity } from '@/services/domain-types';
import { formatNumber } from '@/lib/utils';
import { severityVariant } from '@/components/common/Badges';

interface ThreatState {
  feeds: LiveThreatFeed[];
  indicators: LiveThreatIndicator[];
  freshness: FeedFreshness | null;
  loading: boolean;
  error: string | null;
}

function emptyThreat(): ThreatState {
  return { feeds: [], indicators: [], freshness: null, loading: true, error: null };
}

const severityBadge: Record<string, Severity> = {
  INFO: 'info',
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
};

function formatAge(seconds: number | null): string {
  if (seconds === null) return 'never';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86_400)}d ago`;
}

export function ThreatIntelligencePage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;

  const [state, setState] = useState<ThreatState>(emptyThreat);
  const [search, setSearch] = useState('');
  const [lookupIp, setLookupIp] = useState('');
  const [lookup, setLookup] = useState<ReputationResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!organizationId) {
        setState({ ...emptyThreat(), loading: false });
        return;
      }
      setState((current) => ({ ...current, loading: true, error: null }));
      try {
        const [feeds, indicators, freshness] = await Promise.all([
          fetchThreatFeeds(organizationId, signal),
          fetchThreatIndicators(organizationId, signal),
          fetchFeedFreshness(organizationId, signal),
        ]);
        setState({
          feeds: feeds.items,
          indicators: indicators.items,
          freshness,
          loading: false,
          error: null,
        });
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setState({
          ...emptyThreat(),
          loading: false,
          error:
            failure instanceof ApiError
              ? failure.message
              : 'Threat intelligence could not be loaded from the control API.',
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

  const feeds = state.feeds;
  const indicators = state.indicators;

  const filteredIndicators = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return indicators;
    return indicators.filter(
      (indicator) =>
        indicator.value.toLowerCase().includes(term) ||
        indicator.type.toLowerCase().includes(term) ||
        indicator.source.toLowerCase().includes(term) ||
        indicator.description.toLowerCase().includes(term),
    );
  }, [indicators, search]);

  const stats = useMemo(
    () => ({
      feeds: feeds.length,
      stale: feeds.filter((feed) => feed.stale).length,
      indicators: indicators.length,
      simulated: feeds.filter((feed) => feed.simulated).length,
    }),
    [feeds, indicators],
  );

  const handleRefresh = async (feed: LiveThreatFeed) => {
    if (!organizationId) return;
    try {
      await refreshThreatFeed(organizationId, feed.id);
      toast.success(`${feed.name} marked refreshed`, {
        description: 'Cached feed timestamp updated; no live provider request was made.',
      });
      void load();
    } catch (failure) {
      toast.error('Feed could not be refreshed', {
        description: failure instanceof ApiError ? failure.message : 'Try again shortly.',
      });
    }
  };

  const handleLookup = async () => {
    const ip = lookupIp.trim();
    if (!ip) {
      setLookupError('Enter an IP address to look up.');
      return;
    }
    setLookupError(null);
    if (!organizationId) return;
    setLookingUp(true);
    try {
      setLookup(await lookupReputation(organizationId, ip));
    } catch (failure) {
      setLookup(null);
      setLookupError(
        failure instanceof ApiError ? failure.message : 'The reputation lookup failed.',
      );
    } finally {
      setLookingUp(false);
    }
  };

  if (state.error && feeds.length === 0 && !state.loading) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Threat Intelligence"
          description="Cached threat feeds, indicators and reputation enrichment for this organization."
        />
        <ErrorState
          title="Threat intelligence could not be loaded"
          description={state.error}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Threat Intelligence"
        description="Tenant-scoped threat feeds, cached indicators and reputation enrichment. Feeds are locally cached; no provider API is called."
        actions={
          <>
            <Badge variant="info">Live tenant data</Badge>
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={state.loading}>
              <RefreshCw className={state.loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
              Refresh
            </Button>
          </>
        }
      />

      <p className="rounded-lg border border-sky-400/20 bg-sky-400/[0.06] px-3 py-2 text-[11px] leading-5 text-sky-100/90">
        Threat-feed data in this environment is simulated or locally cached. Country, ASN and IP
        address are enrichment only and are never sufficient on their own to classify traffic as
        malicious.
      </p>

      <DataState
        loading={state.loading && feeds.length === 0}
        error={state.error}
        onRetry={() => void load()}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Threat feeds" value={String(stats.feeds)} icon={Radar} tone="violet" hint="Configured sources" />
          <StatCard label="Stale feeds" value={String(stats.stale)} icon={AlertTriangle} tone="amber" hint="Past freshness threshold" />
          <StatCard label="Indicators" value={formatNumber(stats.indicators)} icon={Database} tone="sky" hint="Enabled matching records" />
          <StatCard label="Simulated feeds" value={String(stats.simulated)} icon={Globe2} tone="slate" hint="No live provider integration" />
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Feed freshness</CardTitle>
              <CardDescription>Cached feed age versus the configured refresh window</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {feeds.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    icon={Radar}
                    title="No threat feeds"
                    description="No feeds are configured for this organization."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Feed</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Age</TableHead>
                      <TableHead>Simulated</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {feeds.map((feed) => (
                      <TableRow key={feed.id}>
                        <TableCell>
                          <p className="text-xs font-medium text-slate-200">{feed.name}</p>
                          <p className="text-[10px] text-muted-foreground">{feed.provider}</p>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              feed.status === 'ACTIVE'
                                ? 'default'
                                : feed.status === 'STALE'
                                  ? 'warning'
                                  : feed.status === 'ERROR'
                                    ? 'destructive'
                                    : 'muted'
                            }
                          >
                            {feed.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <span className={feed.stale ? 'text-amber-300' : ''}>
                            {formatAge(feed.ageSeconds)}
                          </span>
                          <span className="ml-1 text-[10px]">
                            / {Math.round(feed.freshnessSeconds / 3600)}h
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={feed.simulated ? 'info' : 'muted'}>
                            {feed.simulated ? 'Simulated' : 'Imported'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Refresh ${feed.name}`}
                            onClick={() => void handleRefresh(feed)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>IP reputation lookup</CardTitle>
              <CardDescription>Cached metadata and matching indicators</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex-1 space-y-1">
                  <Label htmlFor="threat-lookup-ip" className="sr-only">
                    IP address
                  </Label>
                  <Input
                    id="threat-lookup-ip"
                    value={lookupIp}
                    onChange={(event) => setLookupIp(event.target.value)}
                    placeholder="203.0.113.10"
                    className="font-mono"
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void handleLookup();
                    }}
                  />
                </div>
                <Button onClick={() => void handleLookup()} disabled={lookingUp}>
                  <Search className="h-4 w-4" />
                  {lookingUp ? 'Looking up…' : 'Look up'}
                </Button>
              </div>
              {lookupError ? <p className="text-[11px] text-rose-300">{lookupError}</p> : null}
              {lookup ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-200">{lookup.ip}</span>
                    <span className="text-muted-foreground">
                      reputation {lookup.reputation}/100 · confidence {lookup.confidence}/100
                    </span>
                  </div>
                  <Progress value={lookup.reputation} />
                  {lookup.metadata.length > 0 ? (
                    <div className="space-y-1">
                      {lookup.metadata.map((entry) => (
                        <div
                          key={`${entry.cidr}-${entry.asn}`}
                          className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground"
                        >
                          <p className="text-slate-200">
                            {entry.country || 'Unknown'} · {entry.asn || 'No ASN'} ·{' '}
                            {entry.asnOrganization || 'Unknown network'}
                          </p>
                          <p>
                            {entry.cidr}
                            {entry.tags.length > 0 ? ` · ${entry.tags.join(', ')}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      No cached metadata matched this address.
                    </p>
                  )}
                  {lookup.indicators.length > 0 ? (
                    <div className="space-y-1">
                      {lookup.indicators.map((indicator) => (
                        <div
                          key={indicator.id}
                          className="flex items-center justify-between rounded-lg border border-rose-400/20 bg-rose-400/[0.05] px-3 py-2 text-[11px]"
                        >
                          <span className="font-mono text-slate-200">
                            {indicator.type} {indicator.value}
                          </span>
                          <Badge variant={severityVariant(severityBadge[indicator.severity] ?? 'medium')}>
                            {indicator.severity}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      No active threat indicators matched.
                    </p>
                  )}
                  {lookup.verifiedSources.length > 0 ? (
                    <p className="text-[11px] text-emerald-300/90">
                      Verified sources: {lookup.verifiedSources.map((source) => source.name).join(', ')}
                    </p>
                  ) : null}
                  <p className="text-[10px] leading-4 text-muted-foreground">{lookup.notice}</p>
                </div>
              ) : (
                <p className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <ShieldQuestion className="h-3.5 w-3.5" />
                  Look up an address to see cached enrichment and matching indicators.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Threat indicators</CardTitle>
              <CardDescription>IP, CIDR, ASN, user-agent and domain matches</CardDescription>
            </div>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search indicators…"
              className="w-full sm:w-64"
            />
          </CardHeader>
          <CardContent className="p-0">
            {filteredIndicators.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Database}
                  title={indicators.length === 0 ? 'No indicators' : 'No indicators match this search'}
                  description={
                    indicators.length === 0
                      ? 'No threat indicators are cached for this organization.'
                      : 'Try a different value, type or source.'
                  }
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredIndicators.map((indicator) => (
                    <TableRow key={indicator.id}>
                      <TableCell>
                        <Badge variant="muted">{indicator.type}</Badge>
                      </TableCell>
                      <TableCell>
                        <p className="font-mono text-xs text-slate-200">{indicator.value}</p>
                        <p className="max-w-md text-[10px] text-muted-foreground">
                          {indicator.description || indicator.feed?.name || 'No description'}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={severityVariant(severityBadge[indicator.severity] ?? 'medium')}>
                          {indicator.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {indicator.confidence}/100
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{indicator.source}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={indicator.enabled ? 'default' : 'muted'}>
                            {indicator.enabled ? 'Enabled' : 'Disabled'}
                          </Badge>
                          {indicator.simulated ? <Badge variant="info">Simulated</Badge> : null}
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
    </div>
  );
}
