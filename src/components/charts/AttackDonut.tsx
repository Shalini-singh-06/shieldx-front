import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { chartSeries } from '@/lib/theme';
import { formatNumber } from '@/lib/utils';
import { ChartTooltip, type ChartTooltipProps } from './ChartTooltip';

interface AttackDonutProps {
  data: Array<{ category: string; count: number }>;
  height?: number;
}

export function AttackDonut({ data, height = 220 }: AttackDonutProps) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  if (data.length === 0 || total === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center text-xs text-muted-foreground">
        No attack categories recorded for this range.
      </div>
    );
  }

  return (
    <div className="relative w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="category"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={2}
            stroke="hsl(222 42% 8%)"
            strokeWidth={2}
          >
            {data.map((entry, index) => (
              <Cell key={entry.category} fill={chartSeries[index % chartSeries.length]} />
            ))}
          </Pie>
          <Tooltip
            content={(props) => (
              <ChartTooltip {...(props as ChartTooltipProps)} valueFormatter={(value) => formatNumber(value)} />
            )}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Threats</span>
        <span className="text-lg font-semibold text-white">{formatNumber(total)}</span>
      </div>
    </div>
  );
}
