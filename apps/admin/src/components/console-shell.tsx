'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  ScrollText,
  Users,
} from 'lucide-react';
import { Button, cn } from '@hl/ui';
import { useAuthStore } from '@/stores/auth-store';

const NAV = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/tenants', label: 'Companies', icon: Building2 },
  { href: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { href: '/plans', label: 'Plans', icon: Package },
  { href: '/users', label: 'Users', icon: Users },
  { href: '/audit', label: 'Audit log', icon: ScrollText },
  { href: '/health', label: 'Health', icon: Activity },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact || href === '/') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#e8f1ff_0%,_transparent_50%),linear-gradient(180deg,_#f8fafc_0%,_#eef2f7_100%)]">
      <div className="mx-auto flex min-h-screen max-w-[1500px] gap-4 p-3 md:p-4">
        <aside className="hidden w-64 shrink-0 flex-col rounded-[22px] border border-border/70 bg-card/90 p-4 shadow-sm backdrop-blur md:flex">
          <div className="mb-6 flex items-center gap-3 px-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-sm font-bold text-white">
              HL
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight">High Level</p>
              <p className="truncate text-[11px] text-muted-foreground">Platform control</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 space-y-3 border-t border-border/70 pt-4">
            <div className="px-1">
              <p className="truncate text-sm font-medium">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <Button
              variant="outline"
              className="w-full justify-start gap-2"
              onClick={() => {
                clearSession();
                window.location.href = '/login';
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="mb-3 flex items-center justify-between rounded-[18px] border border-border/70 bg-card/80 px-4 py-3 shadow-sm backdrop-blur md:hidden">
            <div>
              <p className="text-sm font-semibold">High Level Platform</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                clearSession();
                window.location.href = '/login';
              }}
            >
              Sign out
            </Button>
          </header>

          <nav className="mb-3 flex gap-1 overflow-x-auto rounded-[18px] border border-border/70 bg-card/80 p-1.5 shadow-sm backdrop-blur md:hidden">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium',
                    active ? 'bg-slate-900 text-white' : 'text-slate-600',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <main className="min-h-0 flex-1 rounded-[22px] border border-border/70 bg-card/85 p-5 shadow-sm backdrop-blur md:p-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
