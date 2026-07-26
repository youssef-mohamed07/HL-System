'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import { ArrowRight, BarChart3, Building2, CreditCard, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { formatWhen, type PlatformOverview } from '@/lib/platform-types';
import { Panel, StatCard } from '@/components/stat-card';

export default function AnalyticsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const overview = useQuery({
    queryKey: ['platform-overview', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformOverview>('/platform/overview', { accessToken: accessToken! }),
  });

  const data = overview.data;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Platform
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Analytics</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Usage and health across companies, subscriptions, and users.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/tenants">
            Manage companies
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Companies"
          value={overview.isLoading ? '…' : (data?.tenants.total ?? 0)}
          delta={`${data?.tenants.byStatus.ACTIVE ?? 0} active`}
          icon={Building2}
        />
        <StatCard
          label="Subscriptions"
          value={overview.isLoading ? '…' : (data?.subscriptions.total ?? 0)}
          delta={`${data?.subscriptions.byStatus.ACTIVE ?? 0} billed`}
          icon={CreditCard}
        />
        <StatCard
          label="Tenant users"
          value={overview.isLoading ? '…' : (data?.users.tenant ?? 0)}
          delta={`${data?.users.tenantActive ?? 0} active`}
          icon={Users}
        />
        <StatCard
          label="Active plans"
          value={overview.isLoading ? '…' : (data?.plans.active ?? 0)}
          icon={BarChart3}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Companies by status">
          <div className="flex flex-wrap gap-2">
            {Object.entries(data?.tenants.byStatus ?? {}).map(([status, count]) => (
              <Badge key={status} variant="outline">
                {status}: {count}
              </Badge>
            ))}
            {!overview.isLoading && !Object.keys(data?.tenants.byStatus ?? {}).length ? (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            ) : null}
          </div>
        </Panel>

        <Panel title="Subscriptions by status">
          <div className="flex flex-wrap gap-2">
            {Object.entries(data?.subscriptions.byStatus ?? {}).map(([status, count]) => (
              <Badge key={status} variant="outline">
                {status.replaceAll('_', ' ')}: {count}
              </Badge>
            ))}
          </div>
        </Panel>

        <Panel title="Plan adoption">
          <div className="space-y-2">
            {(data?.plans.items ?? []).map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-slate-50/80 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{plan.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {plan.maxUsers} users · {plan.maxStorageGb} GB
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{plan._count?.tenants ?? 0}</p>
                  <p className="text-[11px] text-muted-foreground">companies</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Recent companies">
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
            {(data?.recentTenants ?? []).map((tenant) => (
              <div key={tenant.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{tenant.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {tenant.slug} · {formatWhen(tenant.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline">{tenant.plan?.name ?? 'No plan'}</Badge>
                  <Badge variant="secondary">{tenant.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
