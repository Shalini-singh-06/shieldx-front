import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrafficPoint } from '@/services/domain-types';
import { chartColors } from '@/lib/theme';
import { formatCompact, formatNumber } from '@/lib/utils';
import { ChartTooltip, type ChartTooltipProps } from './ChartTooltip';

interface TrafficChartProps {
  data: TrafficPoint[];
  height?: number;
  compact?: boolean;
}

export function TrafficChart({ data, height = 280, compact = false }: TrafficChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
        No traffic points for this range.
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: compact ? -18 : 0 }}>
          <defs>
            <linearGradient id="traffic-total" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.32} />
              <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="traffic-blocked" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chartColors.rose} stopOpacity={0.28} />
              <stop offset="100%" stopColor={chartColors.rose} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="traffic-challenged" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={chartColors.amber} stopOpacity={0.24} />
              <stop offset="100%" stopColor={chartColors.amber} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            tickMargin={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => formatCompact(value)}
          />
          <Tooltip
            cursor={{ stroke: 'hsl(215 32% 24%)', strokeDasharray: '3 3' }}
            content={(props) => (
              <ChartTooltip {...(props as ChartTooltipProps)} valueFormatter={(value) => formatNumber(value)} />
            )}
          />
          <Area
            type="monotone"
            dataKey="total"
            name="Total requests"
            stroke={chartColors.primary}
            strokeWidth={2}
            fill="url(#traffic-total)"
            activeDot={{ r: 3 }}
          />
          <Area
            type="monotone"
            dataKey="blocked"
            name="Blocked"
            stroke={chartColors.rose}
            strokeWidth={1.6}
            fill="url(#traffic-blocked)"
            activeDot={{ r: 3 }}
          />
          <Area
            type="monotone"
            dataKey="challenged"
            name="Challenged"
            stroke={chartColors.amber}
            strokeWidth={1.6}
            fill="url(#traffic-challenged)"
            activeDot={{ r: 3 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
