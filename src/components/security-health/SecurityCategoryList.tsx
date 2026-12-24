import { useState } from 'react';
import { ArrowUpRight, ChevronRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { cn, formatDateTime, formatPercent } from '@/lib/utils';
import type {
  SecurityFactorStatus,
  SecurityHealthCategory,
} from '@/services/api/securityHealth';

const statusTone: Record<SecurityFactorStatus, string> = {
  PASS: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  FAIL: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  MISSING: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  STALE: 'border-orange-400/30 bg-orange-400/10 text-orange-300',
  NOT_CONNECTED: 'border-border bg-muted/40 text-slate-300',
};

function statusLabel(status: SecurityFactorStatus): string {
  return status.replaceAll('_', ' ').toLowerCase();
}

function scoreColor(score: number | null): string {
  if (score === null) return 'text-slate-400';
  if (score >= 90) return 'text-emerald-300';
  if (score >= 75) return 'text-sky-300';
  if (score >= 60) return 'text-amber-300';
  if (score >= 40) return 'text-orange-300';
  return 'text-rose-300';
}

export function SecurityCategoryList({ categories }: { categories: SecurityHealthCategory[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {categories.map((category) => (
        <SecurityCategoryCard key={category.key} category={category} />
      ))}
    </div>
  );
}

function SecurityCategoryCard({ category }: { category: SecurityHealthCategory }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card className="flex h-full flex-col">
        <CardHeader className="gap-1 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-medium text-white">{category.label}</CardTitle>
              <CardDescription className="text-[11px]">
                Weight {category.weight}%
                {category.connected && category.effectiveWeight !== category.weight
                  ? ` · effective ${category.effectiveWeight}%`
                  : ''}
              </CardDescription>
            </div>
            {category.connected ? (
              <span className={cn('text-xl font-semibold', scoreColor(category.score))}>
                {category.score === null ? '—' : Math.round(category.score)}
              </span>
            ) : (
              <Badge variant="muted">Not Connected</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-3">
          {category.connected ? (
            <>
              <div>
                <Progress value={category.score ?? 0} />
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {category.passedControls} passed · {category.failedControls} failed
                  </span>
                  <span>Coverage {formatPercent(category.coveragePercent, 0)}</span>
                </div>
              </div>
              <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{category.summary}</p>
              {category.impactedOverallPoints !== null && category.impactedOverallPoints > 0 ? (
                <p className="text-[11px] text-rose-300">
                  −{category.impactedOverallPoints} weighted points on the overall score
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-xs leading-5 text-muted-foreground">{category.summary}</p>
          )}
          <Button variant="ghost" size="sm" className="h-7 justify-start px-1.5" onClick={() => setOpen(true)}>
            <ChevronRight className="mr-1 h-3.5 w-3.5" />
            View breakdown
          </Button>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              {category.label}
            </DialogTitle>
            <DialogDescription>{category.summary}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <div className="grid gap-2 sm:grid-cols-4">
              <Metric label="Score" value={category.score === null ? '—' : `${Math.round(category.score)}/100`} />
              <Metric label="Weight" value={`${category.weight}%`} />
              <Metric label="Coverage" value={formatPercent(category.coveragePercent, 0)} />
              <Metric
                label="Overall impact"
                value={
                  category.impactedOverallPoints === null
                    ? 'Excluded'
                    : `−${category.impactedOverallPoints} pts`
                }
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Controls
              </p>
              <ul className="space-y-1.5">
                {category.controls.length === 0 ? (
                  <li className="text-xs text-muted-foreground">No controls recorded for this category.</li>
                ) : (
                  category.controls.map((control) => (
                    <li
                      key={control.key}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border/60 p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white">{control.label}</p>
                        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{control.detail}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          {control.evidenceSource}
                          {control.evidenceAt ? ` · ${formatDateTime(control.evidenceAt)}` : ''}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase',
                          statusTone[control.status],
                        )}
                      >
                        {statusLabel(control.status)}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Points deducted ({category.deductions.length})
              </p>
              {category.deductions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No deductions recorded for this category.</p>
              ) : (
                <ul className="space-y-1.5">
                  {category.deductions.map((deduction) => (
                    <li key={deduction.key} className="rounded-lg border border-border/60 p-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white">{deduction.label}</p>
                          <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{deduction.reason}</p>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {deduction.assetName} · {deduction.evidenceSource}
                            {deduction.evidenceAt ? ` · ${formatDateTime(deduction.evidenceAt)}` : ''}
                          </p>
                          {deduction.href ? (
                            <Link
                              to={deduction.href}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:underline"
                            >
                              Open asset
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-rose-300">
                          −{deduction.pointsDeducted}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {category.connected ? null : (
              <p className="rounded-lg border border-border/60 bg-muted/20 p-2.5 text-[11px] leading-4 text-muted-foreground">
                This category is excluded from the weighted overall score and never treated as passing.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 p-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
