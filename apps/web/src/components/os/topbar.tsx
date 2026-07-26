'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronRight,
  LogOut,
  Moon,
  PanelLeft,
  PanelLeftClose,
  Search,
  Sun,
} from 'lucide-react';
import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@hl/ui';
import { useAuthStore } from '@/stores/auth-store';
import { useUiStore } from '@/stores/ui-store';
import { apiFetch } from '@/lib/api';
import {
  EXPERIENCE_LABELS,
  canAccessSettings,
  resolveExperienceRole,
} from '@/lib/agency-experience';
import { WorkspaceSwitcher } from '@/components/os/workspace-switcher';

function breadcrumbs(pathname: string) {
  const parts = pathname.split('/').filter(Boolean);
  const crumbs: Array<{ href: string; label: string }> = [];
  let acc = '';
  for (const part of parts) {
    acc += `/${part}`;
    if (part === 'app') {
      crumbs.push({ href: '/app', label: 'Workspace' });
      continue;
    }
    crumbs.push({
      href: acc,
      label: part
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' '),
    });
  }
  return crumbs;
}

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const role = resolveExperienceRole(user);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const setNotificationsOpen = useUiStore((s) => s.setNotificationsOpen);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { theme, setTheme } = useTheme();
  const crumbs = breadcrumbs(pathname);
  const unread = useQuery({
    queryKey: ['notifications-unread', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () =>
      apiFetch<{ count: number }>('/notifications/unread-count', { accessToken: accessToken! }),
    refetchInterval: 30000,
  });

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 rounded-[20px] border border-border/70 bg-background/70 px-3 shadow-premium glass backdrop-blur-xl md:px-4">
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleSidebar}
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="hidden md:inline-flex"
      >
        {sidebarCollapsed ? (
          <PanelLeft className="h-4 w-4" />
        ) : (
          <PanelLeftClose className="h-4 w-4" />
        )}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleSidebar}
        aria-label="Open menu"
        className="md:hidden"
      >
        <PanelLeft className="h-4 w-4" />
      </Button>

      <WorkspaceSwitcher />

      <nav className="hidden min-w-0 items-center gap-1 text-sm text-muted-foreground lg:flex">
        {crumbs.map((c, i) => (
          <div key={c.href} className="flex items-center gap-1">
            {i > 0 ? <ChevronRight className="h-3.5 w-3.5 opacity-50" /> : null}
            <Link
              href={c.href}
              className={
                i === crumbs.length - 1
                  ? 'truncate font-medium text-foreground'
                  : 'truncate hover:text-foreground'
              }
            >
              {c.label}
            </Link>
          </div>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="mr-1 hidden h-9 items-center gap-2 rounded-2xl border border-border/80 bg-muted/40 px-3 text-sm text-muted-foreground transition hover:bg-muted md:inline-flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <kbd className="rounded-md border bg-background px-1.5 py-0.5 text-[10px]">⌘K</kbd>
        </button>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Toggle theme"
          className="relative"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          onClick={() => setNotificationsOpen(true)}
          className="relative"
        >
          <Bell className="h-4 w-4" />
          {(unread.data?.count ?? 0) > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground">
              {(unread.data?.count ?? 0) > 9 ? '9+' : unread.data?.count}
            </span>
          ) : null}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="ml-1 flex items-center gap-2 rounded-2xl border border-border/70 bg-background/60 py-1 pl-1 pr-2.5 transition hover:bg-muted"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback>
                  {(user?.firstName?.[0] ?? 'U') + (user?.lastName?.[0] ?? '')}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-tight">
                  {user ? `${user.firstName} ${user.lastName}` : 'User'}
                </p>
                <p className="text-[10px] text-muted-foreground">{EXPERIENCE_LABELS[role]}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p>{user?.email}</p>
                <p className="text-xs font-normal text-muted-foreground">
                  {user?.tenantSlug ?? 'platform'}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {canAccessSettings(user) ? (
              <DropdownMenuItem onClick={() => router.push('/app/settings')}>
                Settings
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              Toggle theme
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                clearSession();
                router.push('/login');
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
