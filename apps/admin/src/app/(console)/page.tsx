'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import { Activity, ArrowRight, Building2, CreditCard, Plus, ScrollText, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { formatWhen, type HealthStatus, type PlatformOverview } from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

export default function DashboardPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  const overview = useQuery({
    queryKey: ['platform-overview', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformOverview>('/platform/overview', { accessToken: accessToken! }),
  });

  const health = useQuery({
    queryKey: ['platform-health'],
    queryFn: () => apiFetch<HealthStatus>('/health'),
    refetchInterval: 30_000,
  });

  const ov = overview.data;
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Platform control center
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">
            {part}
            {user?.firstName ? `, ${user.firstName}` : ''}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Full control over companies, billing, plans, users, and platform health.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/audit">
              <ScrollText className="h-4 w-4" />
              Audit
            </Link>
          </Button>
          <Button asChild>
            <Link href="/tenants">
              <Plus className="h-4 w-4" />
              New company
            </Link>
          </Button>
        </div>
      </header>

      {overview.isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {(overview.error as Error).message || 'Failed to load overview'}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Companies"
          value={overview.isLoading ? '…' : (ov?.tenants.total ?? 0)}
          delta={`${ov?.tenants.byStatus.ACTIVE ?? 0} active`}
          icon={Building2}
        />
        <StatCard
          label="Subscriptions"
          value={overview.isLoading ? '…' : (ov?.subscriptions.total ?? 0)}
          delta={`${ov?.subscriptions.byStatus.ACTIVE ?? 0} billed`}
          icon={CreditCard}
        />
        <StatCard
          label="Tenant users"
          value={overview.isLoading ? '…' : (ov?.users.tenant ?? 0)}
          delta={`${ov?.users.tenantActive ?? 0} active`}
          icon={Users}
        />
        <StatCard
          label="Operators"
          value={overview.isLoading ? '…' : (ov?.users.platform ?? 0)}
          delta={`${ov?.plans.active ?? 0} plans`}
        />
        <StatCard
          label="Health"
          value={health.data?.status === 'ok' ? 'OK' : (health.data?.status ?? '…')}
          delta={
            health.data
              ? Object.entries(health.data.checks)
                  .map(([k, v]) => `${k}:${v}`)
                  .join(' · ')
              : 'checking'
          }
          icon={Activity}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Control surface" className="xl:col-span-1">
          <div className="space-y-2">
            {[
              { href: '/tenants', label: 'Companies', desc: 'Create, suspend, replan' },
              {
                href: '/subscriptions',
                label: 'Subscriptions',
                desc: 'Extend, cancel, change plan',
              },
              { href: '/plans', label: 'Plans', desc: 'Limits and catalog' },
              { href: '/users', label: 'Users', desc: 'Activate / deactivate' },
              { href: '/audit', label: 'Audit log', desc: 'Every platform action' },
              { href: '/health', label: 'Health', desc: 'API · DB · Redis' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between rounded-xl border border-border/60 bg-slate-50 px-3 py-2.5 transition hover:bg-white"
              >
                <div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </Panel>

        <Panel
          title="Recent companies"
          className="xl:col-span-2"
          action={
            <Link href="/tenants" className="text-xs font-medium text-slate-700">
              Manage
            </Link>
          }
        >
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
            {(ov?.recentTenants ?? []).map((tenant) => (
              <Link
                key={tenant.id}
                href={`/tenants/${tenant.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{tenant.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {tenant.slug}
                    {tenant._count ? ` · ${tenant._count.users} users` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline">{tenant.plan?.name ?? 'No plan'}</Badge>
                  <Badge variant="secondary">{tenant.status}</Badge>
                </div>
              </Link>
            ))}
            {!overview.isLoading && !ov?.recentTenants?.length ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No companies yet.
              </p>
            ) : null}
          </div>
        </Panel>

        <Panel
          title="Latest audit events"
          className="xl:col-span-3"
          action={
            <Link href="/audit" className="text-xs font-medium text-slate-700">
              Full log
            </Link>
          }
        >
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
            {(ov?.recentAudit ?? []).map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{row.action}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.actorPlatform
                      ? `${row.actorPlatform.firstName} ${row.actorPlatform.lastName}`
                      : row.actorUser
                        ? `${row.actorUser.firstName} ${row.actorUser.lastName}`
                        : 'System'}
                    {row.tenant ? ` · ${row.tenant.name}` : ''}
                    {` · ${formatWhen(row.createdAt)}`}
                  </p>
                </div>
                {row.resource ? <Badge variant="outline">{row.resource}</Badge> : null}
              </div>
            ))}
            {!overview.isLoading && !ov?.recentAudit?.length ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No audited platform actions yet — changes will appear here.
              </p>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
