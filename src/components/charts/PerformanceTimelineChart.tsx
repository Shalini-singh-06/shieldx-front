import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PerformanceTimelinePoint } from '@/services/api/performance';
import { chartColors } from '@/lib/theme';
import { formatCompact } from '@/lib/utils';
import { ChartTooltip, type ChartTooltipProps } from './ChartTooltip';

export type PerformanceChartMode = 'latency' | 'volume' | 'errors';

interface PerformanceTimelineChartProps {
  data: PerformanceTimelinePoint[];
  mode: PerformanceChartMode;
  bucket: 'minute' | 'hour' | 'day' | 'week';
  height?: number;
}

function axisFormatter(bucket: PerformanceTimelineChartProps['bucket']) {
  return (value: string) => {
    const date = new Date(value);
    if (bucket === 'minute') {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    if (bucket === 'hour') {
      return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };
}

function tooltipLabel(bucket: PerformanceTimelineChartProps['bucket']) {
  return (value: string) => {
    const date = new Date(value);
    if (bucket === 'minute' || bucket === 'hour') {
      return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  };
}

export function PerformanceTimelineChart({
  data,
  mode,
  bucket,
  height = 280,
}: PerformanceTimelineChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
        No performance points for this range.
      </div>
    );
  }

  const formatX = axisFormatter(bucket);
  const formatLabel = tooltipLabel(bucket);

  if (mode === 'volume') {
    return (
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="performance-volume" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.32} />
                <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="hsl(215 32% 15%)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="bucket"
              tickFormatter={formatX}
              tick={{ fill: 'hsl(215 20% 60%)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              minTickGap={24}
            />
            <YAxis
              tick={{ fill: 'hsl(215 20% 60%)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value: number) => formatCompact(value)}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: 'hsl(215 32% 24%)', strokeDasharray: '3 3' }}
              labelFormatter={(label) => formatLabel(String(label))}
              content={(props) => (
                <ChartTooltip
                  {...(props as ChartTooltipProps)}
                  valueFormatter={(value) => `${formatCompact(value)} requests`}
                />
              )}
            />
            <Area
              type="monotone"
              dataKey="requests"
              name="Requests"
              stroke={chartColors.primary}
              strokeWidth={2}
              fill="url(#performance-volume)"
              activeDot={{ r: 3 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (mode === 'errors') {
    return (
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="hsl(215 32% 15%)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="bucket"
              tickFormatter={formatX}
              tick={{ fill: 'hsl(215 20% 60%)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              minTickGap={24}
            />
            <YAxis
              tick={{ fill: 'hsl(215 20% 60%)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(value: number) => `${(value * 100).toFixed(1)}%`}
              width={48}
            />
            <Tooltip
              cursor={{ stroke: 'hsl(215 32% 24%)', strokeDasharray: '3 3' }}
              labelFormatter={(label) => formatLabel(String(label))}
              content={(props) => (
                <ChartTooltip
                  {...(props as ChartTooltipProps)}
                  valueFormatter={(value) => `${(value * 100).toFixed(2)}%`}
                />
              )}
            />
            <Line
              type="monotone"
              dataKey="gatewayErrorRate"
              name="HTTP 5xx rate"
              stroke={chartColors.rose}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="hsl(215 32% 15%)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={formatX}
            tick={{ fill: 'hsl(215 20% 60%)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: 'hsl(215 20% 60%)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value: number) => `${formatCompact(value)} ms`}
            width={56}
          />
          <Tooltip
            cursor={{ stroke: 'hsl(215 32% 24%)', strokeDasharray: '3 3' }}
            labelFormatter={(label) => formatLabel(String(label))}
            content={(props) => (
              <ChartTooltip
                {...(props as ChartTooltipProps)}
                valueFormatter={(value) => `${value.toFixed(1)} ms`}
              />
            )}
          />
          <Line
            type="monotone"
            dataKey="avgMs"
            name="Average"
            stroke={chartColors.primary}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3 }}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="p95Ms"
            name="P95"
            stroke={chartColors.blue}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3 }}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="p99Ms"
            name="P99"
            stroke={chartColors.amber}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
