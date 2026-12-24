import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorState({
  title = 'Workspace data could not be loaded',
  description = 'The control API returned an error for this request. Retry to reload the data.',
  onRetry,
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      className={
        compact
          ? 'flex flex-col items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 sm:flex-row sm:items-center sm:justify-between'
          : 'flex min-h-[300px] flex-col items-center justify-center gap-4 rounded-xl border border-rose-500/20 bg-rose-500/[0.04] px-6 py-14 text-center'
      }
    >
      <div className={compact ? 'flex items-start gap-3' : 'flex flex-col items-center gap-3'}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 text-rose-300">
          <TriangleAlert className="h-5 w-5" />
        </div>
        <div className={compact ? '' : 'space-y-1'}>
          <p className="text-sm font-medium text-rose-200">{title}</p>
          <p className="max-w-md text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}
