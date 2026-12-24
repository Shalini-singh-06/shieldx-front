import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Fingerprint,
  MoreHorizontal,
  Plus,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  ShieldQuestion,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { PageSkeleton } from '@/components/common/DataState';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StatCard } from '@/components/common/StatCard';
import { useClientTable } from '@/hooks/useClientTable';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/services/api/client';
import {
  createIpList,
  deleteIpList,
  fetchIpLists,
  updateIpList,
  type ApiIpAction,
  type ApiIpListEntry,
} from '@/services/api/security';
import { formatDateTime } from '@/lib/utils';

type ActionFilter = 'all' | ApiIpAction;

const actionVariant: Record<ApiIpAction, 'destructive' | 'warning' | 'default' | 'info'> = {
  BLOCK: 'destructive',
  TEMPORARY_BLOCK: 'destructive',
  CHALLENGE: 'warning',
  LOG: 'warning',
  ALLOW: 'default',
};

const actionLabels: Record<ApiIpAction, string> = {
  ALLOW: 'Allow',
  LOG: 'Monitor (log)',
  CHALLENGE: 'Challenge',
  BLOCK: 'Block',
  TEMPORARY_BLOCK: 'Temporary block',
};

const actionOptions: { value: ApiIpAction; label: string }[] = [
  { value: 'BLOCK', label: 'Block' },
  { value: 'TEMPORARY_BLOCK', label: 'Temporary block' },
  { value: 'CHALLENGE', label: 'Challenge' },
  { value: 'LOG', label: 'Monitor (log only)' },
  { value: 'ALLOW', label: 'Allow' },
];

function isExpired(entry: ApiIpListEntry): boolean {
  return Boolean(entry.expiresAt && new Date(entry.expiresAt).getTime() <= Date.now());
}

function isPermanentBlock(entry: ApiIpListEntry): boolean {
  return entry.action === 'BLOCK' || entry.action === 'TEMPORARY_BLOCK';
}

export function IpReputationPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;

  const [entries, setEntries] = useState<ApiIpListEntry[]>([]);
  const [loading, setLoading] = useState(Boolean(organizationId));
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ActionFilter>('all');
  const [detail, setDetail] = useState<ApiIpListEntry | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiIpListEntry | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    value: '',
    action: 'BLOCK' as ApiIpAction,
    reason: '',
    expiresAt: '',
  });
  const [adding, setAdding] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!organizationId) {
        setEntries([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const page = await fetchIpLists(organizationId, { limit: 200 }, signal);
        setEntries(page.items);
      } catch (failure) {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setError(
          failure instanceof ApiError
            ? failure.message
            : 'IP list entries could not be loaded from the control API.',
        );
      } finally {
        setLoading(false);
      }
    },
    [organizationId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadToken]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries.filter((entry) => {
      const matchesSearch =
        !term ||
        entry.value.toLowerCase().includes(term) ||
        entry.reason.toLowerCase().includes(term);
      const matchesAction = filter === 'all' || entry.action === filter;
      return matchesSearch && matchesAction;
    });
  }, [entries, search, filter]);

  const table = useClientTable(filtered, 10);

  const stats = useMemo(() => {
    const now = Date.now();
    const soon = now + 7 * 24 * 60 * 60 * 1000;
    return {
      total: entries.length,
      blocked: entries.filter(isPermanentBlock).length,
      allowed: entries.filter((entry) => entry.action === 'ALLOW').length,
      expiring: entries.filter(
        (entry) => entry.expiresAt && new Date(entry.expiresAt).getTime() > now && new Date(entry.expiresAt).getTime() <= soon,
      ).length,
    };
  }, [entries]);

  const refresh = () => setReloadToken((value) => value + 1);

  const applyAction = async (entry: ApiIpListEntry, action: ApiIpAction) => {
    if (!organizationId) return;
    setBusyId(entry.id);
    try {
      const updated = await updateIpList(organizationId, entry.id, { action });
      setEntries((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDetail((current) => (current && current.id === updated.id ? updated : current));
      toast.success('IP entry updated', {
        description: `${entry.value} is now ${actionLabels[action].toLowerCase()}.`,
      });
    } catch (failure) {
      toast.error('IP entry could not be updated', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const removeEntry = async () => {
    if (!pendingDelete || !organizationId) return;
    try {
      await deleteIpList(organizationId, pendingDelete.id);
      setEntries((current) => current.filter((entry) => entry.id !== pendingDelete.id));
      setDetail((current) => (current && current.id === pendingDelete.id ? null : current));
      toast.success('IP entry deleted', { description: pendingDelete.value });
      setPendingDelete(null);
    } catch (failure) {
      toast.error('IP entry could not be deleted', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    }
  };

  const submitAdd = async () => {
    if (!organizationId) return;
    const value = addForm.value.trim();
    if (!value) {
      toast.error('Enter an IP address or CIDR range');
      return;
    }
    setAdding(true);
    try {
      const created = await createIpList(organizationId, {
        value,
        action: addForm.action,
        reason: addForm.reason.trim(),
        expiresAt: addForm.expiresAt ? new Date(addForm.expiresAt).toISOString() : null,
      });
      setEntries((current) => [created, ...current]);
      setAddOpen(false);
      setAddForm({ value: '', action: 'BLOCK', reason: '', expiresAt: '' });
      toast.success('IP entry added', {
        description: `${created.value} is now ${actionLabels[created.action].toLowerCase()}.`,
      });
    } catch (failure) {
      toast.error('IP entry could not be added', {
        description:
          failure instanceof ApiError ? failure.message : 'The control API is unreachable.',
      });
    } finally {
      setAdding(false);
    }
  };

  if (!organizationId) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="IP Reputation"
          description="IP allow and block entries stored per organization."
        />
        <EmptyState
          icon={Fingerprint}
          title="Sign in to a workspace"
          description="IP list entries are scoped to an organization. Sign in to load them."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="IP Reputation"
        description="IP allow, monitor, challenge and block entries stored in the control-plane database."
        actions={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add IP entry
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total entries" value={String(stats.total)} icon={Fingerprint} tone="slate" hint="Allow + monitor + block" />
        <StatCard label="Blocked" value={String(stats.blocked)} icon={ShieldBan} tone="rose" hint="Block or temporary block" />
        <StatCard label="Allowed" value={String(stats.allowed)} icon={ShieldCheck} tone="emerald" hint="Explicit allow entries" />
        <StatCard label="Expiring in 7 days" value={String(stats.expiring)} icon={CalendarClock} tone="amber" hint="Temporary entries" />
      </div>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState title="IP list could not be loaded" description={error} onRetry={refresh} />
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-border/60 p-4 xl:flex-row xl:items-center xl:justify-between">
            <Tabs value={filter} onValueChange={(value) => setFilter(value as ActionFilter)}>
              <TabsList>
                <TabsTrigger value="all">All entries</TabsTrigger>
                <TabsTrigger value="BLOCK">Blocked</TabsTrigger>
                <TabsTrigger value="TEMPORARY_BLOCK">Temporary</TabsTrigger>
                <TabsTrigger value="LOG">Monitor</TabsTrigger>
                <TabsTrigger value="ALLOW">Allowed</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search address or reason…"
                className="w-full sm:w-72"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Fingerprint}
                title={entries.length === 0 ? 'No IP entries yet' : 'No entries match these filters'}
                description={
                  entries.length === 0
                    ? 'Add an IP address or CIDR range to allow, monitor or block it at the gateway.'
                    : 'Try a different action or search term.'
                }
                action={
                  entries.length === 0 ? undefined : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setFilter('all');
                      }}
                    >
                      Clear filters
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Address / range</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.pageItems.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setDetail(entry)}
                          className="flex flex-col items-start text-left"
                        >
                          <span className="font-mono text-xs font-medium text-slate-200 hover:text-primary">
                            {entry.value}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {entry.id.slice(0, 8)}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <Badge variant={actionVariant[entry.action]} className="capitalize">
                          {actionLabels[entry.action]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {entry.websiteId ? 'Website-scoped' : 'Organization-wide'}
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate text-xs text-muted-foreground">
                        {entry.reason || '—'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {entry.expiresAt ? (
                          <span className={isExpired(entry) ? 'text-rose-300' : 'text-muted-foreground'}>
                            {isExpired(entry) ? 'Expired ' : ''}
                            {formatDateTime(entry.expiresAt)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Never</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${entry.value}`}
                              disabled={busyId === entry.id}
                            >
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Entry actions</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={() => setDetail(entry)}>
                              <Fingerprint className="h-3.5 w-3.5" />
                              View entry
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={entry.action === 'ALLOW'}
                              onSelect={() => void applyAction(entry, 'ALLOW')}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Allow
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={entry.action === 'LOG'}
                              onSelect={() => void applyAction(entry, 'LOG')}
                            >
                              <ShieldQuestion className="h-3.5 w-3.5" />
                              Monitor (log)
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={entry.action === 'CHALLENGE'}
                              onSelect={() => void applyAction(entry, 'CHALLENGE')}
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Challenge
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={entry.action === 'BLOCK'}
                              className="text-rose-300 focus:text-rose-200"
                              onSelect={() => void applyAction(entry, 'BLOCK')}
                            >
                              <ShieldBan className="h-3.5 w-3.5" />
                              Block
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-rose-300 focus:text-rose-200"
                              onSelect={() => window.setTimeout(() => setPendingDelete(entry), 0)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete entry
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination
                page={table.page}
                pageCount={table.pageCount}
                from={table.from}
                to={table.to}
                total={table.total}
                onPageChange={table.setPage}
                label="entries"
              />
            </>
          )}
        </Card>
      )}

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-lg">
          {detail ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-mono">{detail.value}</DialogTitle>
                <DialogDescription>
                  {detail.websiteId ? 'Website-scoped entry' : 'Organization-wide entry'}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid gap-2 sm:grid-cols-2">
                {[
                  ['Action', actionLabels[detail.action]],
                  ['Reason', detail.reason || '—'],
                  ['Expires', detail.expiresAt ? formatDateTime(detail.expiresAt) : 'Never'],
                  ['Added', formatDateTime(detail.createdAt)],
                  ['Updated', formatDateTime(detail.updatedAt)],
                  ['Status', isExpired(detail) ? 'Expired' : 'Active'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="mt-0.5 text-xs text-slate-200">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
                Entries are stored in the control-plane database and loaded by the gateway policy
                snapshot. Changes apply to future traffic.
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Close
                </Button>
                <Button
                  variant="secondary"
                  disabled={busyId === detail.id || detail.action === 'LOG'}
                  onClick={() => void applyAction(detail, 'LOG')}
                >
                  Monitor
                </Button>
                <Button
                  variant="destructive"
                  disabled={busyId === detail.id || detail.action === 'BLOCK'}
                  onClick={() => void applyAction(detail, 'BLOCK')}
                >
                  Block
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add IP entry</DialogTitle>
            <DialogDescription>
              Allow, monitor, challenge or block a single address or CIDR range.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ip-value">IP address or CIDR</Label>
              <Input
                id="ip-value"
                value={addForm.value}
                onChange={(event) =>
                  setAddForm((current) => ({ ...current, value: event.target.value }))
                }
                placeholder="203.0.113.10 or 203.0.113.0/24"
                className="font-mono text-xs"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ip-action">Action</Label>
                <Select
                  value={addForm.action}
                  onValueChange={(value) =>
                    setAddForm((current) => ({ ...current, action: value as ApiIpAction }))
                  }
                >
                  <SelectTrigger id="ip-action">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {actionOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ip-expires">Expires (optional)</Label>
                <Input
                  id="ip-expires"
                  type="datetime-local"
                  value={addForm.expiresAt}
                  onChange={(event) =>
                    setAddForm((current) => ({ ...current, expiresAt: event.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ip-reason">Reason</Label>
              <Input
                id="ip-reason"
                value={addForm.reason}
                onChange={(event) =>
                  setAddForm((current) => ({ ...current, reason: event.target.value }))
                }
                placeholder="Repeated credential stuffing attempts"
              />
            </div>
            <p className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
              Leave the expiry empty for a permanent entry. Block entries for loopback, private or
              reserved ranges are rejected by the control API.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submitAdd()} disabled={adding}>
              {adding ? 'Adding…' : 'Add entry'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete IP entry?"
        description={
          pendingDelete
            ? `${pendingDelete.value} will be removed from this organization's IP list. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete entry"
        destructive
        onConfirm={() => void removeEntry()}
      />
    </div>
  );
}
