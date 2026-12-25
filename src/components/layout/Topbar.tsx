import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  CircleUserRound,
  CreditCard,
  LogOut,
  Menu,
  Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/auth/AuthProvider';
import { findNavItem } from '@/lib/navigation';
import { formatDateTime, initials } from '@/lib/utils';
import { useApiResource } from '@/hooks/useApiResource';
import { usePermissions } from '@/hooks/usePermissions';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationRead,
} from '@/services/api/notifications';
import { BrandMark, OrgSwitcher, SidebarFooter, SidebarNav, WebsiteSelector } from './Sidebar';
import { GlobalSearch } from './GlobalSearch';

function NotificationsMenu() {
  const { session } = useAuth();
  const organizationId = session?.organizationId;
  const navigate = useNavigate();
  const { can, loading: permissionsLoading } = usePermissions();
  const canRead = can('notification:read');

  const unread = useApiResource(
    organizationId && canRead ? `${organizationId}:notifications-unread` : null,
    (signal) => fetchUnreadNotificationCount(organizationId as string, signal),
  );

  const latest = useApiResource(
    organizationId && canRead ? `${organizationId}:notifications-latest` : null,
    (signal) => fetchNotifications(organizationId as string, { limit: 5 }, signal),
  );

  const notifications = latest.data?.items ?? [];
  const unreadCount = unread.data?.unread ?? 0;

  const openNotification = async (id: string, readAt: string | null) => {
    if (organizationId && !readAt) {
      try {
        await markNotificationRead(organizationId, id);
        unread.refresh();
        latest.refresh();
      } catch {
        // The list still navigates; read state retries on the centre page.
      }
    }
    navigate('/notifications');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-rose-400 ring-2 ring-background" />
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2 py-1.5">
          <p className="text-xs font-semibold text-slate-200">Notifications</p>
          <Badge variant="muted">{unreadCount} unread</Badge>
        </div>
        <DropdownMenuSeparator />
        {!canRead ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            {permissionsLoading
              ? 'Checking notification access…'
              : 'Notifications are not available for your role.'}
          </p>
        ) : notifications.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            {latest.error
              ? 'Notifications could not be loaded.'
              : latest.loading
                ? 'Loading notifications…'
                : 'No notifications yet.'}
          </p>
        ) : (
          notifications.map((notification) => (
            <DropdownMenuItem
              key={notification.id}
              className="flex items-start gap-2.5 py-2"
              onSelect={() => void openNotification(notification.id, notification.readAt)}
            >
              <Bell
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  notification.readAt ? 'text-muted-foreground' : 'text-amber-300'
                }`}
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-xs font-medium text-slate-200">
                  {notification.title}
                </span>
                <span className="truncate text-[10px] text-muted-foreground">
                  {notification.type} · {formatDateTime(notification.createdAt)}
                </span>
              </span>
            </DropdownMenuItem>
          ))
        )}
        {canRead ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/notifications" className="justify-center text-xs text-primary">
                View all notifications
                <ChevronRight className="h-3 w-3" />
              </Link>
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    toast.success('Signed out');
    navigate('/login', { replace: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Avatar className="h-7 w-7">
          <AvatarFallback className="text-[10px]">
            {initials(session?.name ?? 'User')}
          </AvatarFallback>
        </Avatar>
        <span className="hidden text-left lg:block">
          <span className="block max-w-[140px] truncate text-xs font-medium text-slate-200">
            {session?.name ?? 'User'}
          </span>
          <span className="block max-w-[140px] truncate text-[10px] text-muted-foreground">
            {session?.role ?? 'Member'}
          </span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <span className="block text-xs text-slate-200">{session?.name ?? 'User'}</span>
          <span className="block truncate text-[10px] font-normal text-muted-foreground">
            {session?.email ?? ''}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <CircleUserRound className="h-3.5 w-3.5" />
            User profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings/organization">
            <Settings className="h-3.5 w-3.5" />
            Organization settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/billing">
            <CreditCard className="h-3.5 w-3.5" />
            Billing and plans
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={handleSignOut}>
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Topbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const current = findNavItem(location.pathname);

  return (
    <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b border-border/70 bg-background/85 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-6">
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </Button>
        <SheetContent side="left" className="p-0">
          <div className="flex h-14 items-center border-b border-sidebar-border px-4">
            <BrandMark />
            <SheetTitle className="sr-only">Main navigation</SheetTitle>
          </div>
          <div className="space-y-2 px-3 pt-3">
            <OrgSwitcher />
            <WebsiteSelector onNavigate={() => setMobileOpen(false)} />
          </div>
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
          <SidebarFooter />
        </SheetContent>
      </Sheet>

      <div className="hidden min-w-0 items-center gap-1.5 text-xs text-muted-foreground md:flex">
        <span className="text-muted-foreground/70">ShieldX</span>
        <ChevronRight className="h-3 w-3 text-muted-foreground/40" />
        <span className="truncate font-medium text-slate-300">{current?.label ?? 'Workspace'}</span>
      </div>

      <div className="flex flex-1 justify-end md:justify-center">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-1.5">
        <NotificationsMenu />
        <UserMenu />
      </div>
    </header>
  );
}
