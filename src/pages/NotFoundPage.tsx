import { Compass, LayoutDashboard, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-8">
      <Card className="w-full max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted/30 text-muted-foreground">
            <SearchX className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">404</p>
            <h1 className="text-xl font-semibold text-white">Page not found</h1>
            <p className="mx-auto max-w-sm text-xs leading-5 text-muted-foreground">
              This route does not exist. Use the navigation or return to the security overview to
              continue exploring workspace data.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild size="sm">
              <Link to="/overview">
                <LayoutDashboard className="h-4 w-4" />
                Security overview
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/websites">
                <Compass className="h-4 w-4" />
                Browse websites
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
