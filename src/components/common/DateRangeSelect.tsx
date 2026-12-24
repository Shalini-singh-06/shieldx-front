import { CalendarRange } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { rangeOptions, type RangeKey } from '@/services/domain-types';
import { cn } from '@/lib/utils';

interface DateRangeSelectProps {
  value: RangeKey;
  onChange: (range: RangeKey) => void;
  className?: string;
  id?: string;
}

export function DateRangeSelect({ value, onChange, className, id = 'date-range' }: DateRangeSelectProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <label htmlFor={id} className="sr-only">
        Date range
      </label>
      <Select value={value} onValueChange={(next) => onChange(next as RangeKey)}>
        <SelectTrigger id={id} className="h-9 w-[170px]">
          <span className="flex items-center gap-2">
            <CalendarRange className="h-3.5 w-3.5 text-muted-foreground" />
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent>
          {rangeOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
