import { useMemo } from 'react';
import {
  BadgeDollarSign,
  CreditCard,
  Download,
  FileText,
  Gauge,
  Receipt,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { StatCard } from '@/components/common/StatCard';
import { useAuth } from '@/auth/AuthProvider';
import { useApiResource } from '@/hooks/useApiResource';
import {
  fetchBillingSummary,
  fetchInvoices,
  fetchUsage,
  formatCents,
  type ApiInvoice,
  type ApiInvoiceStatus,
} from '@/services/api/billing';
import { downloadFile, formatDate, formatDateTime, formatNumber } from '@/lib/utils';

const invoiceVariant: Record<ApiInvoiceStatus, 'default' | 'warning' | 'muted' | 'destructive'> = {
  PAID: 'default',
  DUE: 'warning',
  OVERDUE: 'destructive',
  VOID: 'muted',
};

export function BillingPage() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;

  const summary = useApiResource(
    organizationId ? `${organizationId}:billing-summary` : null,
    (signal) => fetchBillingSummary(organizationId as string, signal),
  );
  const usage = useApiResource(
    organizationId ? `${organizationId}:billing-usage` : null,
    (signal) => fetchUsage(organizationId as string, { limit: 50 }, signal),
  );
  const invoices = useApiResource(
    organizationId ? `${organizationId}:billing-invoices` : null,
    (signal) => fetchInvoices(organizationId as string, { limit: 50 }, signal),
  );

  const subscription = summary.data?.subscription ?? null;
  const invoiceItems = invoices.data?.items ?? [];
  const usageItems = usage.data?.items ?? [];

  const totals = useMemo(() => {
    const paid = invoiceItems
      .filter((invoice) => invoice.status === 'PAID')
      .reduce((sum, invoice) => sum + invoice.amountCents, 0);
    const due = invoiceItems
      .filter((invoice) => invoice.status === 'DUE' || invoice.status === 'OVERDUE')
      .reduce((sum, invoice) => sum + invoice.amountCents, 0);
    return { paid, due };
  }, [invoiceItems]);

  const downloadInvoice = (invoice: ApiInvoice) => {
    downloadFile(
      `${invoice.number}.txt`,
      [
        `ShieldX invoice ${invoice.number}`,
        `Amount: ${formatCents(invoice.amountCents, invoice.currency)} ${invoice.currency}`,
        `Status: ${invoice.status}`,
        `Issued: ${formatDate(invoice.issuedAt)}`,
        invoice.dueAt ? `Due: ${formatDate(invoice.dueAt)}` : '',
        invoice.paidAt ? `Paid: ${formatDate(invoice.paidAt)}` : '',
        '',
        'Exported from the control plane invoice record. No payment provider was contacted.',
      ]
        .filter(Boolean)
        .join('\n'),
    );
    toast.success('Invoice exported', { description: invoice.number });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Billing and Plans"
        description="Subscription, usage and invoice records stored by the control API. No external payment processor is contacted and no charge is created here."
      />

      <DataState
        loading={
          (summary.loading && !summary.data) ||
          (usage.loading && !usage.data) ||
          (invoices.loading && !invoices.data)
        }
        error={summary.error ?? usage.error ?? invoices.error}
        onRetry={() => {
          summary.refresh();
          usage.refresh();
          invoices.refresh();
        }}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Current plan"
            value={subscription?.plan ?? 'None'}
            icon={CreditCard}
            tone="violet"
            hint={subscription ? subscription.status : 'No subscription record'}
          />
          <StatCard
            label="Seats"
            value={subscription ? String(subscription.seats) : '—'}
            icon={Users}
            tone="sky"
            hint={subscription ? `${formatCents(subscription.pricePerSeatCents, subscription.currency)} / seat` : 'Not configured'}
          />
          <StatCard
            label="Paid to date"
            value={formatCents(totals.paid)}
            icon={Receipt}
            tone="emerald"
            hint="Across stored invoices"
          />
          <StatCard
            label="Amount due"
            value={formatCents(totals.due)}
            icon={BadgeDollarSign}
            tone={totals.due > 0 ? 'amber' : 'slate'}
            hint={totals.due > 0 ? 'Invoice awaiting payment' : 'Nothing outstanding'}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Subscription</CardTitle>
            <CardDescription>
              {summary.data?.note ?? 'Billing figures are derived from stored records.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!subscription ? (
              <EmptyState
                compact
                icon={CreditCard}
                title="No subscription record"
                description="The control API has no subscription stored for this organization."
              />
            ) : (
              <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Plan', subscription.plan],
                  ['Status', subscription.status],
                  ['Seats', String(subscription.seats)],
                  ['Seat price', formatCents(subscription.pricePerSeatCents, subscription.currency)],
                  ['Current period start', formatDate(subscription.currentPeriodStart)],
                  ['Current period end', formatDate(subscription.currentPeriodEnd)],
                  ['Cancel at period end', subscription.cancelAtPeriodEnd ? 'Yes' : 'No'],
                  ['Updated', formatDateTime(subscription.updatedAt)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="mt-0.5 text-xs text-slate-200">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader>
              <CardTitle>Invoice history</CardTitle>
              <CardDescription>Invoices stored for this organization.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {invoiceItems.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    compact
                    icon={FileText}
                    title="No invoices"
                    description="No invoices are stored for this organization."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoiceItems.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-mono text-[11px] text-slate-200">
                          {invoice.number}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-[11px] text-muted-foreground">
                          {formatDate(invoice.issuedAt)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[11px] text-slate-300">
                          {formatCents(invoice.amountCents, invoice.currency)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={invoiceVariant[invoice.status]} className="capitalize">
                            {invoice.status.toLowerCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => downloadInvoice(invoice)}
                            aria-label={`Export invoice ${invoice.number}`}
                          >
                            <Download />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Gauge className="h-4 w-4 text-sky-300" />
                Usage records
              </CardTitle>
              <CardDescription>
                {usage.data?.total ?? 0} records · {formatNumber(usage.data?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0)} total quantity
              </CardDescription>
            </CardHeader>
            <CardContent>
              {usageItems.length === 0 ? (
                <EmptyState
                  compact
                  icon={Gauge}
                  title="No usage records"
                  description="No metered usage is stored for this organization."
                />
              ) : (
                <ul className="space-y-2">
                  {usageItems.slice(0, 8).map((record) => (
                    <li key={record.id} className="flex items-center justify-between gap-3 text-[11px]">
                      <span className="truncate text-slate-300">{record.metric}</span>
                      <span className="shrink-0 font-mono text-muted-foreground">
                        {formatNumber(record.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <p className="text-center text-[10px] text-muted-foreground">
          All figures come from billing records stored in the control API. No payment provider is
          connected, so plan changes and charges cannot be processed from this page.
        </p>
      </DataState>
    </div>
  );
}
