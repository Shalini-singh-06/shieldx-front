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
import { formatDate } from '@/lib/utils';
import type { SecurityHealthHistoryPoint } from '@/services/api/securityHealth';

interface SecurityHealthHistoryChartProps {
  points: SecurityHealthHistoryPoint[];
  height?: number;
}

interface ChartRow {
  label: string;
  overall: number | null;
  WEBSITE_PROTECTION: number | null;
  API_SECURITY: number | null;
  CLOUD_COMPLIANCE: number | null;
  INCIDENT_MANAGEMENT: number | null;
}

const SERIES = [
  { key: 'overall', label: 'Overall', color: chartColors.primary },
  { key: 'WEBSITE_PROTECTION', label: 'Website', color: chartColors.blue },
  { key: 'API_SECURITY', label: 'API', color: chartColors.violet },
  { key: 'CLOUD_COMPLIANCE', label: 'Cloud', color: chartColors.amber },
  { key: 'INCIDENT_MANAGEMENT', label: 'Incidents', color: chartColors.rose },
] as const;

/** Stored snapshot history: overall score plus per-category trends. */
export function SecurityHealthHistoryChart({ points, height = 300 }: SecurityHealthHistoryChartProps) {
  if (points.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
        No stored snapshots in this range yet. The score is snapshotted when it is recalculated.
      </div>
    );
  }

  const rows: ChartRow[] = points.map((point) => {
    const category = (key: string) =>
      point.categories.find((entry) => entry.key === key)?.score ?? null;
    return {
      label: formatDate(point.calculatedAt),
      overall: point.score,
      WEBSITE_PROTECTION: category('WEBSITE_PROTECTION'),
      API_SECURITY: category('API_SECURITY'),
      CLOUD_COMPLIANCE: category('CLOUD_COMPLIANCE'),
      INCIDENT_MANAGEMENT: category('INCIDENT_MANAGEMENT'),
    };
  });

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tickMargin={8} />
          <YAxis
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            width={40}
            tickFormatter={(value: number) => `${value}`}
          />
          <Tooltip
            cursor={{ stroke: 'hsl(215 32% 24%)', strokeDasharray: '3 3' }}
            contentStyle={{
              backgroundColor: 'hsl(222 44% 7%)',
              border: '1px solid hsl(215 32% 17%)',
              borderRadius: '0.75rem',
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {SERIES.map((entry) => (
            <Line
              key={entry.key}
              type="monotone"
              dataKey={entry.key}
              name={entry.label}
              stroke={entry.color}
              strokeWidth={entry.key === 'overall' ? 2.5 : 1.5}
              dot={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
