import { Globe2, Layers, CalendarClock } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ApiEnvironment, ApiWebsite } from '@/services/api/websites';
import { ENVIRONMENT_OPTIONS } from '@/services/api/websites';

export interface SecurityHealthFilterValue {
  websiteId?: string;
  environment?: ApiEnvironment;
  days: number;
}

interface SecurityHealthFiltersProps {
  value: SecurityHealthFilterValue;
  onChange: (next: SecurityHealthFilterValue) => void;
  websites: ApiWebsite[];
}

const RANGE_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

/**
 * Scope + history window filters. A website and an environment are mutually
 * exclusive because the API rejects a combined scope; picking one clears the
 * other so the request stays valid.
 */
export function SecurityHealthFilters({ value, onChange, websites }: SecurityHealthFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={value.websiteId ?? 'all'}
        onValueChange={(next) =>
          onChange({ ...value, websiteId: next === 'all' ? undefined : next, environment: undefined })
        }
      >
        <SelectTrigger className="h-9 w-[190px] gap-2">
          <Globe2 className="h-3.5 w-3.5 text-muted-foreground" />
          <SelectValue placeholder="All websites" />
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

      <Select
        value={value.environment ?? 'all'}
        onValueChange={(next) =>
          onChange({
            ...value,
            environment: next === 'all' ? undefined : (next as ApiEnvironment),
            websiteId: undefined,
          })
        }
      >
        <SelectTrigger className="h-9 w-[170px] gap-2">
          <Layers className="h-3.5 w-3.5 text-muted-foreground" />
          <SelectValue placeholder="All environments" />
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

      <Select
        value={String(value.days)}
        onValueChange={(next) => onChange({ ...value, days: Number(next) })}
      >
        <SelectTrigger className="h-9 w-[130px] gap-2">
          <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RANGE_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
