import { Filter, Globe2, Layers } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import type { RangeKey } from '@/services/domain-types';
import { analyticsRangeDays } from '@/services/api/analytics';
import type { ApiEnvironment, ApiWebsite } from '@/services/api/websites';
import { ENVIRONMENT_OPTIONS } from '@/services/api/websites';

export type ExecutiveRangeKey = RangeKey | 'custom';

export interface ExecutiveFilterValue {
  range: ExecutiveRangeKey;
  from?: string;
  to?: string;
  websiteId?: string;
  environment?: ApiEnvironment;
}

interface ExecutiveFiltersProps {
  value: ExecutiveFilterValue;
  onChange: (next: ExecutiveFilterValue) => void;
  websites?: ApiWebsite[];
  showWebsite?: boolean;
  showEnvironment?: boolean;
}

/**
 * Shared period/scope filters. "Custom" sends explicit from/to timestamps; the
 * backend validates the window and every metric is scoped to it.
 */
export function ExecutiveFilters({
  value,
  onChange,
  websites = [],
  showWebsite = true,
  showEnvironment = true,
}: ExecutiveFiltersProps) {
  const custom = value.range === 'custom';
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-card/60 px-2 py-1.5">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" />
        <Select
          value={value.range}
          onValueChange={(next) => {
            if (next === 'custom') {
              onChange({ ...value, range: 'custom' });
            } else {
              onChange({
                ...value,
                range: next as RangeKey,
                from: undefined,
                to: undefined,
              });
            }
          }}
        >
          <SelectTrigger className="h-7 w-[150px] border-0 bg-transparent px-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">Last 24 hours</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="custom">Custom range</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {custom ? (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="From date"
            className="h-9 w-[145px]"
            value={value.from?.slice(0, 10) ?? ''}
            onChange={(event) =>
              onChange({
                ...value,
                from: event.target.value ? `${event.target.value}T00:00:00.000Z` : undefined,
              })
            }
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="To date"
            className="h-9 w-[145px]"
            value={value.to?.slice(0, 10) ?? ''}
            onChange={(event) =>
              onChange({
                ...value,
                to: event.target.value ? `${event.target.value}T23:59:59.999Z` : undefined,
              })
            }
          />
        </div>
      ) : null}

      {showWebsite ? (
        <Select
          value={value.websiteId ?? 'all'}
          onValueChange={(next) =>
            onChange({ ...value, websiteId: next === 'all' ? undefined : next })
          }
        >
          <SelectTrigger className="h-9 w-[210px]">
            <span className="flex items-center gap-2">
              <Globe2 className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All websites</SelectItem>
            {websites.map((website) => (
              <SelectItem key={website.id} value={website.id}>
                {website.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {showEnvironment ? (
        <Select
          value={value.environment ?? 'all'}
          onValueChange={(next) =>
            onChange({
              ...value,
              environment: next === 'all' ? undefined : (next as ApiEnvironment),
            })
          }
        >
          <SelectTrigger className="h-9 w-[170px]">
            <span className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All environments</SelectItem>
            {ENVIRONMENT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {custom ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => onChange({ ...value, range: '30d', from: undefined, to: undefined })}
        >
          Reset
        </Button>
      ) : null}
    </div>
  );
}

/** Converts the UI range selection into control-API query fields. */
export function executiveQueryFromFilters(value: ExecutiveFilterValue) {
  const days =
    value.range === 'custom' ? 30 : analyticsRangeDays[value.range] ?? 30;
  return {
    days,
    ...(value.range === 'custom' && value.from ? { from: value.from } : {}),
    ...(value.range === 'custom' && value.to ? { to: value.to } : {}),
    ...(value.websiteId ? { websiteId: value.websiteId } : {}),
    ...(value.environment ? { environment: value.environment } : {}),
  };
}

/** Stable cache key for useApiResource. */
export function executiveFilterKey(prefix: string, value: ExecutiveFilterValue): string {
  const query = executiveQueryFromFilters(value);
  return `${prefix}:${JSON.stringify(query)}`;
}
