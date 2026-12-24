import type { ReactNode } from 'react';
import { ErrorState } from './ErrorState';
import { Skeleton } from '@/components/ui/skeleton';

export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading workspace data">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-border/70 bg-card/60 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-4 h-7 w-32" />
            <Skeleton className="mt-3 h-3 w-40" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border/70 bg-card/60 p-5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-5 h-64 w-full" />
      </div>
    </div>
  );
}

interface DataStateProps {
  children: ReactNode;
  skeleton?: ReactNode;
  /** Live control-API loading state. */
  loading?: boolean;
  /** Live control-API error message. */
  error?: string | null;
  onRetry?: () => void;
  className?: string;
}

export function DataState({
  children,
  skeleton,
  loading = false,
  error = null,
  onRetry,
  className,
}: DataStateProps) {
  if (loading) {
    return <>{skeleton ?? <PageSkeleton />}</>;
  }

  if (error) {
    return <ErrorState description={error} onRetry={onRetry} />;
  }

  return className ? <div className={className}>{children}</div> : <>{children}</>;
}
