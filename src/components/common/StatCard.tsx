import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const toneStyles = {
  emerald: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  sky: 'border-sky-400/25 bg-sky-400/10 text-sky-300',
  rose: 'border-rose-400/25 bg-rose-400/10 text-rose-300',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  violet: 'border-violet-400/25 bg-violet-400/10 text-violet-300',
  slate: 'border-border bg-muted/40 text-slate-300',
} as const;

export type StatTone = keyof typeof toneStyles;

interface StatCardProps {
  label: string;
  value: string;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: StatTone;
  className?: string;
  footer?: ReactNode;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'slate',
  className,
  footer,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border border-border/80 bg-card/70 p-5 shadow-panel backdrop-blur-sm transition-colors hover:border-border',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold tracking-tight text-white">{value}</p>
        </div>
        <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border', toneStyles[tone])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      {hint ? <div className="mt-3 text-xs leading-5 text-muted-foreground">{hint}</div> : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
