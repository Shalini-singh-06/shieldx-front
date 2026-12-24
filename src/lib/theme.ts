/**
 * Chart palette and shared data-visualisation tokens.
 * Values mirror the CSS custom properties defined in index.css.
 */
export const chartColors = {
  primary: '#34d399',
  blue: '#38bdf8',
  amber: '#fbbf24',
  rose: '#fb7185',
  violet: '#a78bfa',
  slate: '#94a3b8',
  teal: '#2dd4bf',
  orange: '#fb923c',
} as const;

export const chartSeries = [
  chartColors.primary,
  chartColors.blue,
  chartColors.amber,
  chartColors.rose,
  chartColors.violet,
  chartColors.teal,
];

export const severityColor: Record<string, string> = {
  critical: '#fb7185',
  high: '#fb923c',
  medium: '#fbbf24',
  low: '#38bdf8',
  info: '#94a3b8',
};

export const tooltipStyle = {
  backgroundColor: 'hsl(222 44% 7%)',
  border: '1px solid hsl(215 32% 17%)',
  borderRadius: '0.75rem',
  boxShadow: '0 20px 45px -24px rgba(0,0,0,0.9)',
  color: 'hsl(210 40% 96%)',
  fontSize: '12px',
  padding: '10px 12px',
} as const;
