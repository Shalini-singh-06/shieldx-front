import { cn } from '@/lib/utils';
import type { SecurityPosture } from '@/services/api/securityHealth';

const postureTone: Record<SecurityPosture, { ring: string; text: string; badge: string }> = {
  EXCELLENT: {
    ring: 'text-emerald-400',
    text: 'text-emerald-300',
    badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  GOOD: {
    ring: 'text-sky-400',
    text: 'text-sky-300',
    badge: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  },
  NEEDS_IMPROVEMENT: {
    ring: 'text-amber-400',
    text: 'text-amber-300',
    badge: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  },
  AT_RISK: {
    ring: 'text-orange-400',
    text: 'text-orange-300',
    badge: 'border-orange-400/30 bg-orange-400/10 text-orange-300',
  },
  CRITICAL: {
    ring: 'text-rose-400',
    text: 'text-rose-300',
    badge: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  },
};

const neutral = {
  ring: 'text-slate-500',
  text: 'text-slate-300',
  badge: 'border-border bg-muted/40 text-slate-300',
};

interface SecurityScoreGaugeProps {
  score: number | null;
  posture: SecurityPosture | null;
  postureLabel: string | null;
  available: boolean;
  coveragePercent: number;
  minimumCoverage: number;
  delta: number | null;
  size?: number;
}

/**
 * Circular score gauge. The arc length encodes the 0-100 score; a withheld
 * score renders as a neutral ring with "Insufficient Data" instead of a value.
 */
export function SecurityScoreGauge({
  score,
  posture,
  postureLabel,
  available,
  coveragePercent,
  minimumCoverage,
  delta,
  size = 168,
}: SecurityScoreGaugeProps) {
  const tone = posture ? postureTone[posture] : neutral;
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = score === null ? 0 : Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={12}
            className="text-border"
          />
          {available ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={12}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className={tone.ring}
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={cn('text-4xl font-semibold tracking-tight', available ? 'text-white' : 'text-slate-400')}>
            {available && score !== null ? Math.round(score) : '—'}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {available ? 'out of 100' : 'Insufficient data'}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium', tone.badge)}>
          {available && postureLabel ? postureLabel : 'Insufficient Data'}
        </span>
        <span className="text-[11px] text-muted-foreground">
          Evidence coverage {Math.round(coveragePercent)}%
          {coveragePercent < minimumCoverage ? ` · below ${minimumCoverage}% minimum` : ''}
        </span>
        {available && delta !== null ? (
          <span
            className={cn(
              'text-[11px] font-medium',
              delta > 0 ? 'text-emerald-300' : delta < 0 ? 'text-rose-300' : 'text-slate-400',
            )}
          >
            {delta > 0 ? '+' : ''}
            {delta} vs previous snapshot
          </span>
        ) : null}
      </div>
    </div>
  );
}
