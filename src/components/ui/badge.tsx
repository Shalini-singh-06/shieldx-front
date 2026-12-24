import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 transition-colors',
  {
    variants: {
      variant: {
        default: 'border-primary/30 bg-primary/10 text-emerald-300',
        secondary: 'border-border bg-secondary text-slate-300',
        outline: 'border-border bg-transparent text-muted-foreground',
        destructive: 'border-destructive/30 bg-destructive/10 text-rose-300',
        warning: 'border-warning/30 bg-warning/10 text-amber-300',
        info: 'border-sky-400/30 bg-sky-400/10 text-sky-300',
        violet: 'border-violet-400/30 bg-violet-400/10 text-violet-300',
        muted: 'border-border/80 bg-muted/60 text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
