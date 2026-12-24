import type { TooltipContentProps } from 'recharts';
import { formatNumber } from '@/lib/utils';
import { tooltipStyle } from '@/lib/theme';

export interface ChartTooltipProps extends TooltipContentProps<number, string> {
  valueFormatter?: (value: number) => string;
}

export function ChartTooltip({ active, payload, label, valueFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div style={tooltipStyle}>
      {label ? <p className="mb-1.5 text-[11px] font-medium text-slate-300">{String(label)}</p> : null}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey ?? entry.name)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: entry.color ?? '#94a3b8' }}
              />
              {entry.name}
            </span>
            <span className="font-mono text-[11px] font-medium text-slate-100">
              {valueFormatter
                ? valueFormatter(Number(entry.value ?? 0))
                : formatNumber(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
