import { useApiResource } from './useApiResource';
import { useAuth } from '@/auth/AuthProvider';
import {
  fetchOrganizationPermissions,
  type OrganizationPermissions,
} from '@/services/api/organizations';

/**
 * Cached per organization + user + sign-in. Including the sign-in timestamp
 * means a new session never inherits permissions from a previous user in the
 * same tab. The API is still re-fetched on mount so role changes are picked up.
 */
const cache = new Map<string, OrganizationPermissions>();

/**
 * Reads the signed-in member's permission set for the active organization.
 * Until it resolves the page must treat writes as disabled rather than
 * assuming access.
 */
export function usePermissions(): {
  permissions: string[];
  role: string | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  can: (permission: string) => boolean;
} {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const cacheKey = organizationId
    ? `${organizationId}:${session?.email ?? 'anonymous'}:${session?.signedInAt ?? ''}`
    : undefined;
  const cached = cacheKey ? cache.get(cacheKey) : undefined;

  const resource = useApiResource(cacheKey ?? null, async (signal) => {
    const result = await fetchOrganizationPermissions(organizationId as string, signal);
    if (cacheKey) cache.set(cacheKey, result);
    return result;
  });

  const current = resource.data ?? cached;
  const permissions = current?.permissions ?? [];

  return {
    permissions,
    role: current?.role ?? session?.role ?? null,
    loading: resource.loading && !cached,
    error: resource.error,
    refresh: () => {
      if (cacheKey) cache.delete(cacheKey);
      resource.refresh();
    },
    can: (permission: string) => permissions.includes(permission),
  };
}
