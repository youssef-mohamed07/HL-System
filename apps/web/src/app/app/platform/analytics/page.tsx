'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button } from '@hl/ui';
import { ArrowRight, BarChart3, Building2, CreditCard, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { formatWhen, type PlatformOverview } from '@/lib/platform-types';
import { PageHeader } from '@/components/os/page-header';
import { MetricCard, StatsCard } from '@/components/os/stats-card';
import { SparkBars } from '@/components/os/charts';
import { DashboardSkeleton } from '@/components/os/loading-skeleton';

export default function PlatformAnalyticsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const overview = useQuery({
    queryKey: ['platform-overview', accessToken],
    enabled: Boolean(accessToken),
    queryFn: () => apiFetch<PlatformOverview>('/platform/overview', { accessToken: accessToken! }),
  });

  if (overview.isLoading) return <DashboardSkeleton />;

  const data = overview.data;
  const tenantBars = ['ACTIVE', 'TRIAL', 'SUSPENDED', 'CANCELLED'].map(
    (key) => data?.tenants.byStatus[key] ?? 0,
  );
  const subBars = ['ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELLED'].map(
    (key) => data?.subscriptions.byStatus[key] ?? 0,
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform"
        title="Analytics"
        description="Usage and health across companies, subscriptions, and users."
        actions={
          <Button asChild variant="outline">
            <Link href="/app/platform/companies">
              Manage companies
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          label="Companies"
          value={data?.tenants.total ?? '—'}
          delta={`${data?.tenants.byStatus.ACTIVE ?? 0} active`}
          icon={Building2}
        />
        <StatsCard
          label="Subscriptions"
          value={data?.subscriptions.total ?? '—'}
          delta={`${data?.subscriptions.byStatus.ACTIVE ?? 0} billed`}
          icon={CreditCard}
          delay={0.04}
        />
        <StatsCard
          label="Tenant users"
          value={data?.users.tenant ?? '—'}
          delta={`${data?.users.tenantActive ?? 0} active`}
          icon={Users}
          delay={0.08}
        />
        <StatsCard
          label="Active plans"
          value={data?.plans.active ?? '—'}
          icon={BarChart3}
          delay={0.12}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <MetricCard title="Companies by status" delay={0.05}>
          <SparkBars values={tenantBars} labels={['Act', 'Tri', 'Sus', 'Can']} />
          <div className="mt-4 flex flex-wrap gap-2">
            {Object.entries(data?.tenants.byStatus ?? {}).map(([status, count]) => (
              <Badge key={status} variant="outline">
                {status}: {count}
              </Badge>
            ))}
          </div>
        </MetricCard>

        <MetricCard title="Subscriptions by status" delay={0.08}>
          <SparkBars values={subBars} labels={['Act', 'Tri', 'Due', 'Can']} />
          <div className="mt-4 flex flex-wrap gap-2">
            {Object.entries(data?.subscriptions.byStatus ?? {}).map(([status, count]) => (
              <Badge key={status} variant="outline">
                {status.replaceAll('_', ' ')}: {count}
              </Badge>
            ))}
          </div>
        </MetricCard>

        <MetricCard
          title="Plan adoption"
          delay={0.11}
          action={
            <Link href="/app/platform/subscriptions" className="text-xs font-medium text-primary">
              Subscriptions
            </Link>
          }
        >
          <div className="space-y-2">
            {(data?.plans.items ?? []).map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 px-3 py-2.5"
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
            {!data?.plans.items?.length ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No plans yet.</p>
            ) : null}
          </div>
        </MetricCard>

        <MetricCard
          title="Recent companies"
          delay={0.14}
          action={
            <Link href="/app/platform/companies" className="text-xs font-medium text-primary">
              View all
            </Link>
          }
        >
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
            {!data?.recentTenants?.length ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No companies provisioned yet.
              </p>
            ) : null}
          </div>
        </MetricCard>
      </div>
    </div>
  );
}
