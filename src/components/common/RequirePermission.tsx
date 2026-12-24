import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { PageSkeleton } from './DataState';
import { EmptyState } from './EmptyState';

/**
 * Route-level permission gate. The sidebar hides items the member cannot use,
 * but a direct URL must also be refused so a lower-privileged member cannot
 * reach an executive view by typing the path.
 */
export function RequirePermission({
  permission,
  title,
  children,
}: {
  permission: string;
  title: string;
  children: ReactNode;
}) {
  const { can, loading } = usePermissions();

  if (loading) {
    return <PageSkeleton />;
  }

  if (!can(permission)) {
    return (
      <EmptyState
        icon={Lock}
        title="You do not have access to this view"
        description={`${title} is available to members whose role grants the required permission. Contact your organization owner if you need access.`}
      />
    );
  }

  return <>{children}</>;
}
