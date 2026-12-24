import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { chartColors } from '@/lib/theme';
import { formatCompact, formatNumber } from '@/lib/utils';
import { ChartTooltip, type ChartTooltipProps } from '@/components/charts/ChartTooltip';

export interface TrendSeriesConfig {
  key: string;
  label: string;
  color?: string;
  format?: (value: number) => string;
}

interface ExecutiveTrendChartProps {
  data: Array<Record<string, string | number | null>>;
  series: TrendSeriesConfig[];
  height?: number;
  yFormatter?: (value: number) => string;
  xKey?: string;
}

/** Minimal multi-series line chart used across the executive trend views. */
export function ExecutiveTrendChart({
  data,
  series,
  height = 280,
  yFormatter = formatCompact,
  xKey = 'label',
}: ExecutiveTrendChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
        No data points for this range.
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={xKey} tickLine={false} axisLine={false} minTickGap={24} tickMargin={8} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tickFormatter={(value: number) => yFormatter(value)}
          />
          <Tooltip
            cursor={{ stroke: 'hsl(215 32% 24%)', strokeDasharray: '3 3' }}
            content={(props) => (
              <ChartTooltip
                {...(props as ChartTooltipProps)}
                valueFormatter={(value) => formatNumber(value)}
              />
            )}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {series.map((entry, index) => (
            <Line
              key={entry.key}
              type="monotone"
              dataKey={entry.key}
              name={entry.label}
              stroke={entry.color ?? [chartColors.primary, chartColors.blue, chartColors.amber, chartColors.rose, chartColors.violet][index % 5]}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
