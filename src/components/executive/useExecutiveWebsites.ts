import { useApiResource } from '@/hooks/useApiResource';
import { fetchWebsites, type ApiWebsite } from '@/services/api/websites';

/** Shared website list for the executive filter bar. */
export function useExecutiveWebsites(organizationId: string | undefined) {
  const resource = useApiResource<ApiWebsite[]>(
    organizationId ? `${organizationId}:executive:websites` : null,
    async (signal) => {
      const page = await fetchWebsites(organizationId as string, { limit: 200 }, signal);
      return page.items;
    },
  );
  return resource.data ?? [];
}
